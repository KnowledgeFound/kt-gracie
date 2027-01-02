import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import GracieChatLauncher from '../components/GracieChatLauncher';

const mockCloseChat = vi.fn();
const mockToggleChat = vi.fn();

vi.mock('../context', () => ({
	useGracieAI: () => ({
		chatOpen: true,
		closeChat: mockCloseChat,
		toggleChat: mockToggleChat,
		mode: 'robot',
		status: 'idle',
		download: null,
		error: null,
		modelLabel: 'LFM2-350M',
		approxMB: 229,
		setupOpen: false,
		openSetup: vi.fn(),
		closeSetup: vi.fn(),
		openChat: vi.fn(),
		enable: vi.fn(),
		disable: vi.fn(),
		ask: vi.fn(),
	}),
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

function NavHelper() {
	const navigate = useNavigate();
	return (
		<button type="button" onClick={() => navigate('/settings')}>
			Go to Settings
		</button>
	);
}

describe('GracieChatLauncher', () => {
	beforeEach(() => {
		mockCloseChat.mockReset();
		mockToggleChat.mockReset();
		Element.prototype.scrollTo = vi.fn();
	});

	it('closes the chat panel when navigating to another page like Settings (#40)', () => {
		render(
			<MemoryRouter initialEntries={['/city']}>
				<Routes>
					<Route path="*" element={<NavHelper />} />
				</Routes>
				<GracieChatLauncher />
			</MemoryRouter>,
		);

		expect(mockCloseChat).not.toHaveBeenCalled();

		fireEvent.click(screen.getByRole('button', { name: 'Go to Settings' }));

		expect(mockCloseChat).toHaveBeenCalledTimes(1);
	});
});
