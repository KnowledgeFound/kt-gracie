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
import { lookupCourseKnowledgeWithScore } from './courseKnowledge';
import {
	MODEL,
	engineLoaded,
	engineSupported,
	hasCachedModel,
	loadEngine,
	unloadEngine,
} from './engine';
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
	/** True once the model weights have been downloaded and cached on this device. */
	cached: boolean;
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
	const [cached, setCached] = useState<boolean>(() => hasCachedModel());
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
	const modeRef = useRef(mode);
	modeRef.current = mode;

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
			setCached(true);
			// If the learner switched back to Robot mode while the download was
			// in flight, release the weights immediately instead of staying loaded.
			if (modeRef.current === 'robot') {
				await unloadEngine();
				setStatus(engineSupported() ? 'idle' : 'unsupported');
				return;
			}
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

	// Follow the setting: switching to Robot frees the memory. When Intelligence
	// mode is active and the learner either opted into preload OR already has the
	// model cached on disk, warm it silently in the background with no pop-up.
	useEffect(() => {
		if (mode === 'robot') {
			setSetupOpen(false);
			void disable();
			return;
		}
		if ((settings.ai.preload || hasCachedModel()) && !engineLoaded()) {
			void enable();
		}
	}, [mode, settings.ai.preload, enable, disable]);

	const ask = useCallback(
		async (question: string, facts: LearnerFacts, onToken?: (soFar: string) => void) => {
			// Guard, template, and direct high-confidence course lookups never
			// consult the model — answer immediately instead of blocking on load.
			const route = classify(question, facts);
			const instantCourse =
				route.mode === 'text' && (lookupCourseKnowledgeWithScore(question)?.score ?? 0) >= 8;
			const needsModel = (route.mode === 'blended' || route.mode === 'text') && !instantCourse;

			// Only block on loading inside ask() when the weights are already cached
			// on disk (or a user-approved load is already in flight). Never start an
			// unconsented ~229MB download that hangs the chat for minutes (#48).
			if (
				needsModel &&
				mode === 'intelligence' &&
				!engineLoaded() &&
				engineSupported() &&
				(hasCachedModel() || enabling.current)
			) {
				onToken?.('Loading Gracie’s brain from device cache…');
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
			cached,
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
		[mode, status, download, error, cached, setupOpen, chatOpen, openChat, closeChat, toggleChat, enable, disable, ask],
	);

	return <GracieAIContext.Provider value={value}>{children}</GracieAIContext.Provider>;
}

export function useGracieAI(): GracieAIContextValue {
	const ctx = useContext(GracieAIContext);
	if (!ctx) throw new Error('useGracieAI must be used inside <GracieAIProvider>');
	return ctx;
}
