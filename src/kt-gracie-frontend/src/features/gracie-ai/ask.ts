import { classify } from './classify';
import {
	contradictsCourseFact,
	formatCourseReply,
	lookupCourseKnowledgeWithScore,
} from './courseKnowledge';
import { engineLoaded, generate } from './engine';
import { blendedMessages, textMessages } from './prompts';
import { guardReply, leadSentence, scriptedReply, templateReply } from './replies';
import { shapeReply, usableNudge } from './shape';
import type { GracieMode, GracieReply, LearnerFacts } from './types';

/**
 * Answers one learner turn.
 *
 * The order here is the whole design: classify first, answer from data or a
 * guard where possible, and only reach the model for the turns where wording
 * is the actual work. Anything the model returns is then shaped, and rejected
 * back to verified course data or scripted copy if it strayed.
 */
export async function askGracie(
	ask: string,
	facts: LearnerFacts,
	opts: { mode: GracieMode; onToken?: (soFar: string) => void } = { mode: 'robot' },
): Promise<GracieReply> {
	const route = classify(ask, facts);

	if (route.mode === 'guard') {
		return { text: guardReply(route.kind, facts), source: 'guard', route: `guard:${route.kind}` };
	}

	if (route.mode === 'template') {
		const text = templateReply(route.kind, facts);
		if (text) return { text, source: 'data', route: `template:${route.kind}` };
	}

	const courseMatch = route.mode === 'text' ? lookupCourseKnowledgeWithScore(ask) : null;
	const courseHit = courseMatch?.entry ?? null;

	// Direct high-confidence syllabus definitions (score >= 8) are answered
	// straight from verified UNODC course notes in <2ms in both modes (#5, #21, #22)
	// — faster and immune to 350M parametric hallucinations.
	if (courseMatch && courseMatch.score >= 8) {
		return {
			text: formatCourseReply(courseMatch.entry, facts),
			source: 'data',
			route: `course:${courseMatch.entry.id}`,
		};
	}

	const canGenerate = opts.mode === 'intelligence' && engineLoaded();
	if (!canGenerate) {
		if (courseHit) {
			return {
				text: formatCourseReply(courseHit, facts),
				source: 'data',
				route: `course:${courseHit.id}`,
			};
		}
		return {
			text:
				route.mode === 'text'
					? scriptedDeflection(facts, opts.mode === 'intelligence')
					: scriptedReply(facts),
			source: 'scripted',
			route: `${route.mode}:scripted`,
		};
	}

	if (route.mode === 'blended') {
		const lead = leadSentence(facts);
		const out = await generate(blendedMessages(facts), {
			maxTokens: 48,
			maxSentences: 1,
			onToken: (soFar) => opts.onToken?.(`${lead} ${soFar}`),
		});
		const nudge = usableNudge(out.text, facts.name);
		if (!nudge) {
			return { text: scriptedReply(facts), source: 'scripted', route: 'blended:rejected' };
		}
		return {
			text: `${lead} ${nudge}`,
			source: 'blended',
			route: 'blended:city',
			elapsedMs: out.elapsedMs,
			tokensPerSecond: out.tokensPerSecond ?? undefined,
		};
	}

	const allowedNums = (courseHit?.answer.match(/\d+/g) ?? []).map(Number);
	const out = await generate(textMessages(ask, facts, 3, courseHit ?? undefined), {
		maxTokens: 84,
		maxSentences: 3,
		onToken: opts.onToken,
	});
	const text = shapeReply(out.text, { name: facts.name, maxSentences: 3, allowedNums });
	if (!text || contradictsCourseFact(text, courseHit)) {
		if (courseHit) {
			return {
				text: formatCourseReply(courseHit, facts),
				source: 'data',
				route: `course:${courseHit.id}`,
			};
		}
		return {
			text: `${facts.name}, that goes beyond what I can verify on this device — check the module material for the exact UNODC guidance.`,
			source: 'scripted',
			route: 'text:rejected',
		};
	}
	return {
		text,
		source: 'model',
		route: courseHit ? `text:teach+${courseHit.id}` : 'text:teach',
		elapsedMs: out.elapsedMs,
		tokensPerSecond: out.tokensPerSecond ?? undefined,
	};
}

/**
 * What Gracie says to an open question she cannot generate an answer to. She
 * says plainly why rather than improvising — and the two reasons are different
 * enough that telling a learner in Intelligence mode they are "in Robot mode"
 * would simply be wrong.
 */
function scriptedDeflection(f: LearnerFacts, intelligenceOn: boolean): string {
	return intelligenceOn
		? `${f.name}, Intelligence mode's on-device model isn't loaded yet — tap Load above to download it, or ask me about a core course concept, your city, or your progress.`
		: `${f.name}, I can't talk that open question through in Robot mode. Ask about a core course concept, open the module material, or switch on Intelligence mode in Settings.`;
}
