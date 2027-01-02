import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ModelSetupModal from '../components/ModelSetupModal';
import type { DownloadProgress, EngineStatus } from '../types';

const mockOpenChat = vi.fn();
const mockEnable = vi.fn();
const mockDisable = vi.fn();

const mockState: {
	status: EngineStatus;
	download: DownloadProgress | null;
	error: string | null;
	modelLabel: string;
	approxMB: number;
	enable: typeof mockEnable;
	disable: typeof mockDisable;
	openChat: typeof mockOpenChat;
} = {
	status: 'ready',
	download: null,
	error: null,
	modelLabel: 'LFM2-350M',
	approxMB: 229,
	enable: mockEnable,
	disable: mockDisable,
	openChat: mockOpenChat,
};

vi.mock('../context', () => ({
	useGracieAI: () => mockState,
}));

describe('ModelSetupModal', () => {
	beforeEach(() => {
		mockOpenChat.mockReset();
		mockEnable.mockReset();
		mockDisable.mockReset();
		mockState.status = 'ready';
		mockState.download = null;
		mockState.error = null;
	});

	it('closes setup and opens Ask Gracie chat when clicking Start asking (#72)', () => {
		const onClose = vi.fn();
		render(<ModelSetupModal open onClose={onClose} />);

		fireEvent.click(screen.getByRole('button', { name: 'Start asking' }));

		expect(onClose).toHaveBeenCalledTimes(1);
		expect(mockOpenChat).toHaveBeenCalledTimes(1);
	});

	it('shows downloaded bytes against approxMB when total size is missing (#71)', () => {
		mockState.status = 'downloading';
		mockState.download = { loaded: 64_000_000, total: 0, ratio: null };

		render(<ModelSetupModal open onClose={vi.fn()} />);

		expect(screen.getByText('64 MB of ~229 MB · 28%')).toBeTruthy();
		expect(screen.queryByText('Starting download…')).toBeNull();
	});

	it('shows Downloading status instead of stuck Starting download before first byte (#71)', () => {
		mockState.status = 'downloading';
		mockState.download = null;

		render(<ModelSetupModal open onClose={vi.fn()} />);

		expect(screen.getByText('Downloading… (~229 MB)')).toBeTruthy();
		expect(screen.queryByText('Starting download…')).toBeNull();
	});
});
