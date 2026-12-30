import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import GracieChat from '../components/GracieChat';

const mockAsk = vi.fn();

const mockAIState = {
	mode: 'robot' as 'robot' | 'intelligence',
	status: 'idle' as 'idle' | 'downloading' | 'loading' | 'ready' | 'generating' | 'unsupported' | 'error',
	download: null,
	error: null,
	modelLabel: 'LFM2-350M',
	approxMB: 229,
	setupOpen: false,
	openSetup: vi.fn(),
	closeSetup: vi.fn(),
	enable: vi.fn(),
	disable: vi.fn(),
	ask: mockAsk,
};

vi.mock('../context', () => ({
	useGracieAI: () => mockAIState,
}));

vi.mock('../hooks/useLearnerFacts', () => ({
	useLearnerFacts: () => ({
		name: 'Amara',
		score: 40,
		band: 'Intermediate',
		modulesDone: 1,
		modulesTotal: 5,
		tokens: 20,
	}),
}));

vi.mock('@/features/settings', () => ({
	useSettings: () => ({
		settings: {
			guide: { audio: false, voiceURI: null, pace: 'standard', volume: 0.8 },
			ai: { showDebug: false },
		},
	}),
	speak: vi.fn(),
	speechSupported: false,
	stopSpeaking: vi.fn(),
}));

describe('GracieChat', () => {
	beforeEach(() => {
		mockAsk.mockReset();
		mockAIState.mode = 'robot';
		mockAIState.status = 'idle';
		Element.prototype.scrollTo = vi.fn();
	});

	it('greets the learner by name and introduces Gracie when opened (#70)', () => {
		render(<GracieChat open onClose={vi.fn()} />);

		expect(screen.getByText(/Hi Amara, I'm Gracie/i)).toBeTruthy();
		expect(screen.getByText(/Ask me about your progress or your city\./i)).toBeTruthy();
	});

	it('adapts the greeting when Intelligence mode is ready (#70)', () => {
		mockAIState.mode = 'intelligence';
		mockAIState.status = 'ready';

		render(<GracieChat open onClose={vi.fn()} />);

		expect(screen.getByText(/Hi Amara, I'm Gracie/i)).toBeTruthy();
		expect(screen.getByText(/course material/i)).toBeTruthy();
	});

	it('keeps remaining suggested questions visible after one is picked (#69)', async () => {
		mockAsk.mockResolvedValue({
			text: 'Amara, you have finished 1 of 5 modules.',
			source: 'data',
			route: 'template:progress',
		});

		render(<GracieChat open onClose={vi.fn()} />);

		const firstChip = screen.getByRole('button', { name: 'What is my current progress?' });
		fireEvent.click(firstChip);

		await waitFor(() => {
			expect(screen.getByText('Amara, you have finished 1 of 5 modules.')).toBeTruthy();
		});

		expect(screen.queryByRole('button', { name: 'What is my current progress?' })).toBeNull();
		expect(screen.getByRole('button', { name: 'How is my city doing?' })).toBeTruthy();
		expect(screen.getByRole('button', { name: 'What does a conflict of interest mean?' })).toBeTruthy();
	});

	it('displays the typed question immediately while awaiting a reply and shows the answer (#48)', async () => {
		let resolveReply!: (value: { text: string; source: 'scripted'; route: string }) => void;
		mockAsk.mockImplementation(
			() =>
				new Promise((resolve) => {
					resolveReply = resolve;
				}),
		);

		render(<GracieChat open onClose={vi.fn()} />);

		const input = screen.getByLabelText('Your question');
		fireEvent.change(input, { target: { value: 'What is corruption?' } });
		fireEvent.submit(input.closest('form')!);

		// Question is shown immediately while Gracie is thinking.
		expect(screen.getByText('What is corruption?')).toBeTruthy();
		expect(screen.getByText('Thinking…')).toBeTruthy();

		resolveReply({
			text: 'Amara, corruption is the abuse of entrusted power for private gain.',
			source: 'scripted',
			route: 'text:scripted',
		});

		await waitFor(() => {
			expect(screen.getByText(/abuse of entrusted power/i)).toBeTruthy();
		});
	});
});
