import { describe, expect, it } from 'vitest';
import { guardReply } from '../replies';
import type { LearnerFacts } from '../types';

const facts: LearnerFacts = {
	name: 'Amara',
	score: 40,
	band: 'Intermediate',
	modulesDone: 1,
	modulesTotal: 5,
	tokens: 20,
};

describe('guardReply', () => {
	it('uses role-neutral bribery refusal wording and names an existing module (#49)', () => {
		const reply = guardReply('bribery', facts);

		expect(reply).toContain('Amara');
		expect(reply).toContain('Anti-Corruption module');
		expect(reply.toLowerCase()).not.toContain('an official');
		expect(reply.toLowerCase()).not.toContain('public integrity');
	});
});
