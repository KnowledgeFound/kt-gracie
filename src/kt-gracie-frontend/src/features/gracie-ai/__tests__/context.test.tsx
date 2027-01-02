import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { GracieAIProvider, useGracieAI } from '../context';
import { loadEngine, unloadEngine, type LoadProgress } from '../engine';
import type { LearnerFacts } from '../types';

const mockState = {
	brain: 'intelligence' as 'robot' | 'intelligence',
	preload: false,
	loaded: false,
	cached: false,
};

let progressCb: ((p: LoadProgress) => void) | undefined;
let resolveLoad: (() => void) | undefined;

const sampleFacts: LearnerFacts = {
	name: 'Amara',
	score: 40,
	band: 'Intermediate',
	modulesDone: 1,
	modulesTotal: 5,
	tokens: 20,
};

vi.mock('@/features/settings', () => ({
	useSettings: () => ({
		settings: {
			ai: {
				brain: mockState.brain,
				preload: mockState.preload,
				showDebug: false,
			},
		},
	}),
}));

vi.mock('../engine', () => ({
	MODEL: { label: 'LFM2-350M', repo: 'test/repo', file: 'test.gguf', approxMB: 229 },
	engineSupported: () => true,
	engineLoaded: () => mockState.loaded,
	hasCachedModel: () => mockState.cached,
	loadEngine: vi.fn((onProgress?: (p: LoadProgress) => void) => {
		progressCb = onProgress;
		return new Promise<void>((resolve) => {
			resolveLoad = () => {
				mockState.loaded = true;
				resolve();
			};
		});
	}),
	unloadEngine: vi.fn(async () => {
		mockState.loaded = false;
	}),
	generate: vi.fn(async () => ({
		text: 'A conflict of interest is when personal interests clash with a public duty.',
		elapsedMs: 120,
		tokensPerSecond: 40,
	})),
}));

function Harness() {
	const { setupOpen, status, openSetup, closeSetup, enable, ask } = useGracieAI();
	return (
		<div>
			<span data-testid="setup-open">{String(setupOpen)}</span>
			<span data-testid="status">{status}</span>
			<button type="button" onClick={openSetup}>Open setup</button>
			<button type="button" onClick={closeSetup}>Close setup</button>
			<button type="button" onClick={() => void enable()}>Start download</button>
			<button
				type="button"
				onClick={async () => {
					const reply = await ask('What is my current progress?', sampleFacts);
					const el = document.getElementById('reply-out');
					if (el) el.textContent = reply.text;
				}}
			>
				Ask progress
			</button>
			<button
				type="button"
				onClick={async () => {
					const reply = await ask('What is petty corruption?', sampleFacts);
					const el = document.getElementById('reply-out');
					if (el) el.textContent = reply.text;
				}}
			>
				Ask petty
			</button>
			<span id="reply-out" data-testid="reply-out" />
		</div>
	);
}

describe('GracieAIProvider', () => {
	beforeEach(() => {
		vi.mocked(loadEngine).mockClear();
		vi.mocked(unloadEngine).mockClear();
		mockState.brain = 'intelligence';
		mockState.preload = false;
		mockState.loaded = false;
		mockState.cached = false;
		progressCb = undefined;
		resolveLoad = undefined;
	});

	it('does not auto-open setup on mount or re-open it when download status changes (#47)', async () => {
		render(
			<GracieAIProvider>
				<Harness />
			</GracieAIProvider>,
		);

		// Persisted intelligence mode must not pop up the setup modal on page load.
		expect(screen.getByTestId('setup-open').textContent).toBe('false');

		// User opens setup explicitly, starts download, and dismisses to background.
		fireEvent.click(screen.getByRole('button', { name: 'Open setup' }));
		expect(screen.getByTestId('setup-open').textContent).toBe('true');

		fireEvent.click(screen.getByRole('button', { name: 'Start download' }));
		fireEvent.click(screen.getByRole('button', { name: 'Close setup' }));
		expect(screen.getByTestId('setup-open').textContent).toBe('false');

		// Status transition downloading -> loading must NOT re-open the setup modal.
		act(() => {
			progressCb?.({ loaded: 229_000_000, total: 229_000_000 });
		});
		expect(screen.getByTestId('status').textContent).toBe('loading');
		expect(screen.getByTestId('setup-open').textContent).toBe('false');

		act(() => {
			resolveLoad?.();
		});
		await waitFor(() => {
			expect(screen.getByTestId('status').textContent).toBe('ready');
		});
		expect(screen.getByTestId('setup-open').textContent).toBe('false');
	});

	it('answers template/guard typed questions immediately without waiting for model download (#48)', async () => {
		render(
			<GracieAIProvider>
				<Harness />
			</GracieAIProvider>,
		);

		fireEvent.click(screen.getByRole('button', { name: 'Ask progress' }));

		await waitFor(() => {
			expect(screen.getByTestId('reply-out').textContent).toContain('Amara, you have finished 1 of 5 modules');
		});
		expect(loadEngine).not.toHaveBeenCalled();
	});

	it('silently warms up from browser cache on reload without popping up setup modal (#47)', async () => {
		mockState.cached = true;
		render(
			<GracieAIProvider>
				<Harness />
			</GracieAIProvider>,
		);

		expect(screen.getByTestId('setup-open').textContent).toBe('false');
		expect(loadEngine).toHaveBeenCalledTimes(1);

		act(() => {
			resolveLoad?.();
		});
		await waitFor(() => {
			expect(screen.getByTestId('status').textContent).toBe('ready');
		});
		expect(screen.getByTestId('setup-open').textContent).toBe('false');
	});

	it('answers direct high-confidence course questions immediately even while cached model warmup is in flight', async () => {
		mockState.cached = true;
		render(
			<GracieAIProvider>
				<Harness />
			</GracieAIProvider>,
		);

		// Warmup started in background, still downloading (resolveLoad not called yet).
		expect(loadEngine).toHaveBeenCalledTimes(1);
		fireEvent.click(screen.getByRole('button', { name: 'Ask petty' }));

		await waitFor(() => {
			expect(screen.getByTestId('reply-out').textContent).toMatch(/everyday abuse of entrusted power/i);
		});
	});

	it('unloads the model immediately if the learner switches to Robot mode mid-download', async () => {
		const { rerender } = render(
			<GracieAIProvider>
				<Harness />
			</GracieAIProvider>,
		);

		fireEvent.click(screen.getByRole('button', { name: 'Start download' }));
		expect(screen.getByTestId('status').textContent).toBe('downloading');

		// Switch back to Robot mode while loadEngine is still in flight.
		mockState.brain = 'robot';
		rerender(
			<GracieAIProvider>
				<Harness />
			</GracieAIProvider>,
		);

		act(() => {
			resolveLoad?.();
		});
		await waitFor(() => {
			expect(screen.getByTestId('status').textContent).toBe('idle');
		});
		expect(unloadEngine).toHaveBeenCalled();
	});
});
