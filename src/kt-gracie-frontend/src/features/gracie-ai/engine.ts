import type { Wllama } from '@wllama/wllama';
import { STOP, type ChatMessage } from './prompts';

/**
 * The on-device model, wrapped as a lazily-created singleton.
 *
 * LFM2-350M was picked over the alternatives on measurements taken in
 * `gracie-llm-lab`: fastest decode on the pure-WASM path that budget Android
 * devices are stuck on (75 tok/s, roughly three times Granite at the same
 * size), quickest to first token, and Apache 2.0. Pin the LFM2 generation —
 * LFM2.5 moved to a proprietary licence.
 */
export const MODEL = {
	label: 'LFM2-350M',
	repo: 'LiquidAI/LFM2-350M-GGUF',
	file: 'LFM2-350M-Q4_K_M.gguf',
	/** Approximate download, shown before the learner opts in. */
	approxMB: 229,
} as const;

export const MODEL_CACHE_STORAGE_KEY = 'gracie_ai_cached_model';

/** Whether this model has already been downloaded and cached in browser storage. */
export function hasCachedModel(): boolean {
	try {
		return typeof localStorage !== 'undefined' && localStorage.getItem(MODEL_CACHE_STORAGE_KEY) === MODEL.file;
	} catch {
		return false;
	}
}

function setCachedModelFlag(cached: boolean): void {
	try {
		if (typeof localStorage === 'undefined') return;
		if (cached) localStorage.setItem(MODEL_CACHE_STORAGE_KEY, MODEL.file);
		else localStorage.removeItem(MODEL_CACHE_STORAGE_KEY);
	} catch {
		// Ignore storage quota / privacy mode errors.
	}
}

export interface LoadProgress {
	loaded: number;
	total: number;
}

export interface GenerateResult {
	text: string;
	elapsedMs: number;
	tokensPerSecond: number | null;
}

let instance: Wllama | null = null;
let loading: Promise<void> | null = null;

/** Whether this browser could host the model at all. */
export function engineSupported(): boolean {
	return typeof WebAssembly === 'object' && typeof Worker === 'function';
}

/**
 * WebGPU inside wllama only runs at native speed when JSPI (`WebAssembly.Suspending`)
 * is available. Without JSPI (e.g. Safari/Firefox), wllama falls back to Asyncify
 * stack unwinding on every GPU sync point, which severely degrades decode speed —
 * pure WASM SIMD CPU (`n_gpu_layers: 0`) is dramatically faster there.
 */
export function hasNativeJSPI(): boolean {
	return typeof WebAssembly === 'object' && 'Suspending' in WebAssembly;
}

/**
 * Cap worker pthreads at 4 performance cores to avoid E-core stragglers and
 * WASM mutex contention on 8–16 thread laptops while giving 4-core machines 3 threads.
 */
export function optimalThreads(hwConcurrency?: number): number {
	const cores =
		hwConcurrency ??
		(typeof navigator !== 'undefined' && navigator.hardwareConcurrency
			? navigator.hardwareConcurrency
			: 4);
	return Math.max(1, Math.min(4, cores - 1));
}

/**
 * Returns the character index to truncate & abort streaming early as soon as
 * the model emits a context-replay stop marker or starts sentence `maxSentences + 1`.
 */
export function findEarlyStopCut(text: string, maxSentences?: number): number | null {
	for (const stop of STOP) {
		const idx = text.indexOf(stop);
		if (idx !== -1) return idx;
	}
	if (maxSentences && maxSentences > 0) {
		// Match sentence-ending punctuation followed by whitespace and the start
		// of the next sentence, skipping decimal numbers like 1.5.
		const boundary = /(?<!\d)[.!?](?=\s+[A-Z"'\u201C\u2018]|\s*\n)/g;
		let count = 0;
		let match: RegExpExecArray | null;
		while ((match = boundary.exec(text)) !== null) {
			count += 1;
			if (count >= maxSentences) {
				return match.index + 1;
			}
		}
	}
	return null;
}

export function engineLoaded(): boolean {
	return instance !== null && loading === null;
}

/**
 * Downloads (first run) and initialises the model. Safe to call repeatedly —
 * concurrent callers share the one in-flight load.
 */
export function loadEngine(onProgress?: (p: LoadProgress) => void): Promise<void> {
	if (instance && !loading) return Promise.resolve();
	if (loading) return loading;

	loading = (async () => {
		// Imported here rather than at module scope so Robot mode — the default —
		// never pays for the runtime it will not use. Splitting this out keeps
		// roughly 400KB of JavaScript out of the initial bundle.
		const [{ Wllama }, { default: wasmUrl }] = await Promise.all([
			import('@wllama/wllama'),
			import('@wllama/wllama/esm/wasm/wllama.wasm?url'),
		]);
		const wllama = new Wllama(
			{ default: wasmUrl },
			{ parallelDownloads: 3, allowOffline: true },
		);
		const useWebGPU = hasNativeJSPI() && wllama.isSupportWebGPU();
		await wllama.loadModelFromHF(
			{ repo: MODEL.repo, file: MODEL.file },
			{
				// Gracie's single-turn prompt + 3-sentence reply fits well under 512 tokens;
				// shrinking from 2048 with n_parallel=1 and q8_0 KV cuts KV RAM >8x.
				n_ctx: 512,
				n_parallel: 1,
				cache_type_k: 'q8_0',
				cache_type_v: 'q8_0',
				n_threads: optimalThreads(),
				n_gpu_layers: useWebGPU ? 99 : 0,
				useCache: true,
				progressCallback: ({ loaded, total }) => onProgress?.({ loaded, total }),
			},
		);
		instance = wllama;
		setCachedModelFlag(true);
	})();

	try {
		return loading;
	} finally {
		loading.finally(() => {
			loading = null;
		});
	}
}

/** Frees the model and its memory. */
export async function unloadEngine(): Promise<void> {
	const current = instance;
	instance = null;
	await current?.exit().catch(() => {});
}

/**
 * Runs one completion with KV prefix caching (`cache_prompt: true`) and
 * early stream cancellation as soon as a stop sequence or sentence cap is hit.
 */
export async function generate(
	messages: ChatMessage[],
	opts: { maxTokens?: number; maxSentences?: number; onToken?: (soFar: string) => void } = {},
): Promise<GenerateResult> {
	if (!instance) throw new Error('Gracie’s model is not loaded yet.');
	const { maxTokens = 80, maxSentences, onToken } = opts;

	const started = performance.now();
	const controller = new AbortController();
	let stoppedEarly = false;
	let firstTokenAt: number | null = null;
	let tokens = 0;
	let text = '';

	try {
		await instance.createChatCompletion({
			messages,
			max_tokens: maxTokens,
			temperature: 0.3,
			top_k: 40,
			min_p: 0.15,
			penalty_repeat: 1.05,
			cache_prompt: true,
			abortSignal: controller.signal,
			stream: true,
			onData: (chunk) => {
				if (stoppedEarly) return;
				const delta = chunk?.choices?.[0]?.delta as
					| { content?: string; reasoning_content?: string }
					| undefined;
				const piece = delta?.content || delta?.reasoning_content || '';
				if (!piece) return;
				if (firstTokenAt === null) firstTokenAt = performance.now();
				tokens += 1;
				text += piece;

				const cut = findEarlyStopCut(text, maxSentences);
				if (cut !== null) {
					text = text.slice(0, cut);
					stoppedEarly = true;
					onToken?.(text);
					controller.abort();
					return;
				}
				onToken?.(text);
			},
		});
	} catch (err) {
		if (!stoppedEarly) throw err;
	}

	const elapsedMs = performance.now() - started;
	const decodeMs = firstTokenAt === null ? 0 : performance.now() - firstTokenAt;
	return {
		text: text.trim(),
		elapsedMs,
		tokensPerSecond: tokens > 1 && decodeMs > 0 ? ((tokens - 1) / decodeMs) * 1000 : null,
	};
}
