import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { GracieAIProvider, useGracieAI } from '../context';
import type { LoadProgress } from '../engine';

const mockState = {
	brain: 'intelligence' as 'robot' | 'intelligence',
	preload: false,
	loaded: false,
};

let progressCb: ((p: LoadProgress) => void) | undefined;
let resolveLoad: (() => void) | undefined;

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
}));

function Harness() {
	const { setupOpen, status, openSetup, closeSetup, enable } = useGracieAI();
	return (
		<div>
			<span data-testid="setup-open">{String(setupOpen)}</span>
			<span data-testid="status">{status}</span>
			<button type="button" onClick={openSetup}>Open setup</button>
			<button type="button" onClick={closeSetup}>Close setup</button>
			<button type="button" onClick={() => void enable()}>Start download</button>
		</div>
	);
}

describe('GracieAIProvider', () => {
	beforeEach(() => {
		mockState.brain = 'intelligence';
		mockState.preload = false;
		mockState.loaded = false;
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
});
