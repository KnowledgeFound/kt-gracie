import { describe, expect, it } from 'vitest';
import { findEarlyStopCut, optimalThreads } from '../engine';

describe('engine resource helpers (#21)', () => {
	it('caps worker threads between 1 and 4 to avoid WASM mutex contention', () => {
		expect(optimalThreads(1)).toBe(1);
		expect(optimalThreads(2)).toBe(1);
		expect(optimalThreads(4)).toBe(3);
		expect(optimalThreads(8)).toBe(4);
		expect(optimalThreads(16)).toBe(4);
	});

	it('cuts immediately when a context-replay stop marker appears', () => {
		const raw = 'Bribery is an abuse of entrusted power.\nLearner: What next?';
		const cut = findEarlyStopCut(raw, 3);
		expect(cut).not.toBeNull();
		expect(raw.slice(0, cut!)).toBe('Bribery is an abuse of entrusted power.');
	});

	it('cuts as soon as maxSentences complete without breaking decimals like 1.5', () => {
		const raw =
			'Bribery costs $1.5 trillion a year. It weakens public trust. Open the module for more. Extra fourth sentence that should abort.';
		const cut = findEarlyStopCut(raw, 3);
		expect(cut).not.toBeNull();
		expect(raw.slice(0, cut!)).toBe(
			'Bribery costs $1.5 trillion a year. It weakens public trust. Open the module for more.',
		);
	});

	it('returns null while fewer than maxSentences are complete', () => {
		expect(findEarlyStopCut('Bribery weakens public trust. It harms everyone', 3)).toBeNull();
	});
});
