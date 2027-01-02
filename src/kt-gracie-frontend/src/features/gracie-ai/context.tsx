import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
	type ReactNode,
} from 'react';
import { useSettings } from '@/features/settings';
import { askGracie } from './ask';
import { classify } from './classify';
import { MODEL, engineLoaded, engineSupported, loadEngine, unloadEngine } from './engine';
import type { DownloadProgress, EngineStatus, GracieMode, GracieReply, LearnerFacts } from './types';

interface GracieAIContextValue {
	/** Which brain is selected in Settings. */
	mode: GracieMode;
	status: EngineStatus;
	/** Byte counts while downloading, else null. */
	download: DownloadProgress | null;
	error: string | null;
	modelLabel: string;
	approxMB: number;
	/** Pull the model down and initialise it. Safe to call twice. */
	enable: () => Promise<void>;
	/** Drop the model from memory and go back to Robot mode. */
	disable: () => Promise<void>;
	/** Whether the setup dialog is showing. Rendered by the app shell, opened
	 *  from Settings or from the chat, so there is only ever one of them. */
	setupOpen: boolean;
	openSetup: () => void;
	closeSetup: () => void;
	/** Whether the Ask Gracie chat drawer is open. Shared so the setup dialog
	 *  and navigation guards can open or close it cleanly. */
	chatOpen: boolean;
	openChat: () => void;
	closeChat: () => void;
	toggleChat: () => void;
	/** Answer one turn. Falls back to scripted copy whenever the model is not up. */
	ask: (
		question: string,
		facts: LearnerFacts,
		onToken?: (soFar: string) => void,
	) => Promise<GracieReply>;
}

const GracieAIContext = createContext<GracieAIContextValue | null>(null);

/**
 * Owns the on-device model's lifecycle for the whole app.
 *
 * Deliberately opt-in: nothing is downloaded until the learner turns
 * Intelligence mode on, because the weights are a ~229MB pull and a large part
 * of the intended audience is on metered data.
 */
export function GracieAIProvider({ children }: { children: ReactNode }) {
	const { settings } = useSettings();
	const mode = settings.ai.brain;

	const [status, setStatus] = useState<EngineStatus>(() =>
		engineSupported() ? 'idle' : 'unsupported',
	);
	const [download, setDownload] = useState<DownloadProgress | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [setupOpen, setSetupOpen] = useState(false);
	const [chatOpen, setChatOpen] = useState(false);
	const openChat = useCallback(() => setChatOpen(true), []);
	const closeChat = useCallback(() => setChatOpen(false), []);
	const toggleChat = useCallback(() => setChatOpen((v) => !v), []);
	// Guards against a second enable() while one is already in flight and keeps
	// enable() identity stable across status updates so effects do not re-fire.
	const enabling = useRef(false);
	const statusRef = useRef(status);
	statusRef.current = status;

	const enable = useCallback(async () => {
		if (!engineSupported()) {
			setStatus('unsupported');
			return;
		}
		if (enabling.current || engineLoaded() || statusRef.current === 'ready') return;
		enabling.current = true;
		setError(null);
		setStatus('downloading');
		try {
			await loadEngine(({ loaded, total }) => {
				const ratio = total ? loaded / total : null;
				setDownload({ loaded, total, ratio });
				// Weights are in; the runtime still has to bring them up.
				if (ratio !== null && ratio >= 1) setStatus('loading');
			});
			setDownload(null);
			setStatus('ready');
		} catch (err) {
			setError(err instanceof Error ? err.message : String(err));
			setStatus('error');
		} finally {
			enabling.current = false;
		}
	}, []);

	const disable = useCallback(async () => {
		await unloadEngine();
		setDownload(null);
		setStatus(engineSupported() ? 'idle' : 'unsupported');
	}, []);

	// Follow the setting: switching to Robot frees the memory. Preload loads
	// silently in the background when opted in. Never auto-open the setup modal
	// here — AiPanel opens it explicitly when toggling to Intelligence mode, so
	// dismissing the dialog or navigating/reloading will not make it pop back up.
	useEffect(() => {
		if (mode === 'robot') {
			setSetupOpen(false);
			void disable();
			return;
		}
		if (settings.ai.preload && !engineLoaded()) {
			void enable();
		}
	}, [mode, settings.ai.preload, enable, disable]);

	const ask = useCallback(
		async (question: string, facts: LearnerFacts, onToken?: (soFar: string) => void) => {
			// Guard and template routes never consult the model — answer immediately
			// instead of blocking on a ~229MB download/load.
			const route = classify(question, facts);
			const needsModel = route.mode === 'blended' || route.mode === 'text';

			// Settings promises the model is "fetched the first time you ask her
			// something", so honour that here for model turns rather than quietly
			// answering from scripted copy. Failures fall through — askGracie degrades on its own.
			if (needsModel && mode === 'intelligence' && !engineLoaded() && engineSupported()) {
				onToken?.('Loading Gracie’s brain on this device…');
				await enable().catch(() => {});
			}
			const generating = needsModel && mode === 'intelligence' && engineLoaded();
			if (generating) setStatus('generating');
			try {
				return await askGracie(question, facts, { mode, onToken });
			} finally {
				if (generating) setStatus('ready');
			}
		},
		[mode, enable],
	);

	const value = useMemo<GracieAIContextValue>(
		() => ({
			mode,
			status,
			download,
			error,
			modelLabel: MODEL.label,
			approxMB: MODEL.approxMB,
			setupOpen,
			openSetup: () => setSetupOpen(true),
			closeSetup: () => setSetupOpen(false),
			chatOpen,
			openChat,
			closeChat,
			toggleChat,
			enable,
			disable,
			ask,
		}),
		[mode, status, download, error, setupOpen, chatOpen, openChat, closeChat, toggleChat, enable, disable, ask],
	);

	return <GracieAIContext.Provider value={value}>{children}</GracieAIContext.Provider>;
}

export function useGracieAI(): GracieAIContextValue {
	const ctx = useContext(GracieAIContext);
	if (!ctx) throw new Error('useGracieAI must be used inside <GracieAIProvider>');
	return ctx;
}
