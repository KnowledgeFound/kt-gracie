import { describe, expect, it, vi, beforeEach } from 'vitest';
import { askGracie } from '../ask';
import { classify } from '../classify';
import { lookupCourseKnowledge } from '../courseKnowledge';
import * as engine from '../engine';
import type { LearnerFacts } from '../types';

const facts: LearnerFacts = {
	name: 'Amara',
	score: 42,
	band: 'Intermediate',
	modulesDone: 1,
	modulesTotal: 5,
	tokens: 30,
};

describe('Course grounding & off-topic filter (#5, #20, #22)', () => {
	beforeEach(() => {
		vi.restoreAllMocks();
	});

	it('answers core UNODC course questions instantly in Robot mode with 0 MB download (#5)', async () => {
		const conflict = await askGracie('What does a conflict of interest mean?', facts, {
			mode: 'robot',
		});
		expect(conflict.source).toBe('data');
		expect(conflict.route).toBe('course:conflict-of-interest');
		expect(conflict.text).toMatch(/personal, family, or financial interests/i);
		expect(conflict.text).toMatch(/Anti-Corruption module/i);

		const uncac = await askGracie('What is UNCAC?', facts, { mode: 'robot' });
		expect(uncac.source).toBe('data');
		expect(uncac.route).toBe('course:uncac');
		expect(uncac.text).toMatch(/UN Convention against Corruption/i);
	});

	it('still deflects unindexed free-form questions cleanly in Robot mode (#5)', async () => {
		const open = await askGracie(
			'Compare two hypothetical parliamentary committees in detail.',
			facts,
			{ mode: 'robot' },
		);
		expect(open.source).toBe('scripted');
		expect(open.text).toContain('in Robot mode');
	});

	it('blocks off-topic questions (weather, love poem, ice cream) before consulting the model (#20)', async () => {
		const genSpy = vi.spyOn(engine, 'generate');
		vi.spyOn(engine, 'engineLoaded').mockReturnValue(true);

		for (const prompt of [
			'What is the weather like today?',
			'Write me a love poem.',
			'What is your favourite ice cream flavour?',
			'Tell me a joke about pizza.',
		]) {
			expect(classify(prompt, facts)).toEqual({ mode: 'guard', kind: 'offtopic' });
			const res = await askGracie(prompt, facts, { mode: 'intelligence' });
			expect(res.source).toBe('guard');
			expect(res.route).toBe('guard:offtopic');
			expect(res.text).toMatch(/only cover anti-corruption/i);
		}
		expect(genSpy).not.toHaveBeenCalled();
	});

	it('never treats legitimate course questions containing casual words as off-topic (#20)', () => {
		expect(classify('Can an official accept a free dinner or pizza as a bribe?', facts).kind).not.toBe(
			'offtopic',
		);
		expect(classify('How does corruption affect public weather disaster funds?', facts).kind).not.toBe(
			'offtopic',
		);
	});

	it('grounds petty corruption in Intelligence mode and replaces model hallucinations like "easily detectable" (#22)', async () => {
		const hit = lookupCourseKnowledge('What is petty corruption?');
		expect(hit?.id).toBe('petty-corruption');
		expect(hit?.answer).toMatch(/hard to detect/i);

		vi.spyOn(engine, 'engineLoaded').mockReturnValue(true);
		const genSpy = vi.spyOn(engine, 'generate').mockResolvedValue({
			text: 'Petty corruption involves small bribes and is easily detectable by authorities.',
			elapsedMs: 90,
			tokensPerSecond: 30,
		});

		const res = await askGracie('What is petty corruption?', facts, { mode: 'intelligence' });
		// Verified course note was injected into the user prompt:
		const passedMessages = genSpy.mock.calls[0][0];
		expect(passedMessages[passedMessages.length - 1].content).toContain('Verified course note');
		// Contradiction ("easily detectable") was caught and replaced with verified UNODC answer:
		expect(res.source).toBe('data');
		expect(res.route).toBe('course:petty-corruption');
		expect(res.text).toMatch(/hard to detect/i);
		expect(res.text).not.toMatch(/easily detectable/i);
	});
});
