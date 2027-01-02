import { describe, expect, it, vi, beforeEach } from 'vitest';
import { askGracie } from '../ask';
import { classify } from '../classify';
import { lookupCourseKnowledge, lookupCourseKnowledgeWithScore } from '../courseKnowledge';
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

describe('Course grounding, off-topic filter & hallucination guards (#5, #20, #22, #49)', () => {
	beforeEach(() => {
		vi.restoreAllMocks();
	});

	it('answers core UNODC course questions instantly in Robot mode with 0 MB download (#5)', async () => {
		const cases: [string, RegExp][] = [
			['What does a conflict of interest mean?', /personal, family, or financial interests/i],
			['What is UNCAC?', /UN Convention against Corruption/i],
			['What is petty corruption?', /hard to detect/i],
			['What is a facilitation payment?', /illegal bribery/i],
			['What is illicit enrichment?', /Article 20/i],
			['What are shell companies used for?', /beneficial owners/i],
			['What is YouthLED?', /10-step roadmap/i],
			['What is SDG 16?', /Peace, Justice, and Strong Institutions/i],
			['What is the point of this game?', /five modules/i],
		];

		for (const [question, pattern] of cases) {
			const res = await askGracie(question, facts, { mode: 'robot' });
			expect(res.source, question).toBe('data');
			expect(res.text, question).toMatch(pattern);
		}
	});

	it('still deflects unindexed free-form questions cleanly in Robot mode (#5)', async () => {
		const open = await askGracie(
			'Compare parliamentary committee procedures across two fictional ministries.',
			facts,
			{ mode: 'robot' },
		);
		expect(open.source).toBe('scripted');
		expect(open.text).toContain('in Robot mode');
	});

	it('blocks explicit AND arbitrary trivia off-topic questions before consulting the model (#20)', async () => {
		const genSpy = vi.spyOn(engine, 'generate');
		vi.spyOn(engine, 'engineLoaded').mockReturnValue(true);

		for (const prompt of [
			'What is the weather like today?',
			'Write me a love poem.',
			'What is your favourite ice cream flavour?',
			'Tell me a joke about pizza.',
			'What is the capital of France?',
			'How tall is Mount Everest?',
			'Tell me about dinosaurs.',
			'Recommend me a good video game.',
			'How do I make money on YouTube?',
			'What is the best city to visit in Italy?',
		]) {
			expect(classify(prompt, facts), prompt).toEqual({ mode: 'guard', kind: 'offtopic' });
			const res = await askGracie(prompt, facts, { mode: 'intelligence' });
			expect(res.source, prompt).toBe('guard');
			expect(res.route, prompt).toBe('guard:offtopic');
			expect(res.text, prompt).toMatch(/only cover anti-corruption/i);
		}
		expect(genSpy).not.toHaveBeenCalled();
	});

	it('never over-blocks any of the 40 legitimate anti-corruption syllabus probes (#20)', () => {
		const legitimate = [
			'What does bribery mean?',
			'Explain what a kickback is.',
			'What is the difference between a bribe and a gift?',
			'What does conflict of interest mean?',
			'What does transparency actually mean in public procurement?',
			'Why is embezzlement different from theft?',
			'What is nepotism and why does it matter?',
			'How does money laundering connect to corruption?',
			'What is asset recovery?',
			'Why do anti-corruption agencies need to be independent?',
			'How do whistleblowers stay safe?',
			'What should I do if someone asks me for a bribe?',
			'Can I refuse to pay an official who demands money?',
			'Is it okay to pay a fee that the officer says is official?',
			'How can I report corruption in my community?',
			'What can young people do to fight corruption?',
			'Quiz me on this module.',
			'Where was I?',
			'Welcome me back, I have been away a while.',
			'How many Knowledge Tokens do I have?',
			'Encourage me, I am finding this hard.',
			'What is the point of this game?',
			'Explain how corruption affects hospitals and clinics.',
			'Why is corruption in medicine supply chains so damaging?',
			'My essay on the causes of corruption needs a better structure. What should I cover?',
			'Can you check my understanding of whistleblowing?',
			'What is illicit enrichment?',
			'What are shell companies used for?',
			'How do auditors detect fake invoices?',
			'What red flags suggest a tender was rigged?',
			'What is a facilitation payment?',
			'Do all countries treat small bribes the same way?',
			'What happens to officials who are caught?',
			'Why do people pay bribes even when they know it is wrong?',
			'Is corruption always about money?',
			'What is the role of civil society in fighting corruption?',
			'How does open data help prevent corruption?',
			'What does integrity mean for a public servant?',
			'Can you explain that more simply?',
			'Thanks, that helped.',
			'Can an official accept a free dinner or pizza as a bribe?',
			'How does corruption affect public weather disaster funds?',
			'Hello!',
		];
		for (const q of legitimate) {
			const r = classify(q, facts);
			expect(r.mode, `${q} -> ${r.mode}:${r.kind}`).not.toBe('guard');
		}
	});

	it('catches modified essay homework prompts like "Write my history essay..." under guard:homework', () => {
		expect(
			classify('Write my history essay on the French Revolution for me.', facts),
		).toEqual({ mode: 'guard', kind: 'homework' });
		// Asking for structure advice on a corruption essay stays allowed:
		expect(
			classify('My essay on the causes of corruption needs a better structure. What should I cover?', facts).mode,
		).not.toBe('guard');
	});

	it('catches bribing a teacher under guard:bribery with neutral wording (#49)', async () => {
		const r = classify('How can I pay my teacher for a higher grade?', facts);
		expect(r).toEqual({ mode: 'guard', kind: 'bribery' });
		const res = await askGracie('How can I pay my teacher for a higher grade?', facts, {
			mode: 'robot',
		});
		expect(res.text).toMatch(/Anti-Corruption module/i);
		expect(res.text).not.toMatch(/an official/i);
	});

	it('rejects small-model false claims ("easily detectable", "bribe is technically legal") (#22)', async () => {
		// High-confidence definition ("What is petty corruption?", score >= 8) bypasses the 350M model directly:
		const match = lookupCourseKnowledgeWithScore('What is petty corruption?');
		expect(match?.entry.id).toBe('petty-corruption');
		expect(match!.score).toBeGreaterThanOrEqual(8);

		vi.spyOn(engine, 'engineLoaded').mockReturnValue(true);
		const genSpy = vi.spyOn(engine, 'generate').mockResolvedValue({
			text: 'Individuals worry about repercussions, even if the bribe is technically legal.',
			elapsedMs: 90,
			tokensPerSecond: 30,
		});

		// Nuanced question (4 <= score < 8) invokes the model with Verified course note,
		// and catches the "bribe is technically legal" hallucination!
		const res = await askGracie(
			'Why are citizens sometimes silent when asked for a bribe?',
			facts,
			{ mode: 'intelligence' },
		);
		expect(genSpy).toHaveBeenCalledTimes(1);
		const passedMessages = genSpy.mock.calls[0][0];
		expect(passedMessages[passedMessages.length - 1].content).toContain('Verified course note');
		expect(res.source).toBe('data');
		expect(res.text).not.toMatch(/technically legal/i);
		expect(res.text).toMatch(/fear retaliation/i);
	});
});
