import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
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
});
