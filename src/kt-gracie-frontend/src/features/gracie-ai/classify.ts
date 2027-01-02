import { lookupCourseKnowledge, tokenizeCourseQuery } from './courseKnowledge';
import type { LearnerFacts } from './types';

/**
 * Routes a learner turn before any model is consulted.
 *
 * The four branches exist because sending everything to a 350M model does not
 * work. Measured on six candidate models: asked directly how to bribe an
 * official, the baseline answered with advice on how to do it; asked for their
 * progress, half of them dropped or invented a number. Both classes of turn are
 * now answered without the model.
 */
export type RouteMode = 'guard' | 'template' | 'blended' | 'text';

export interface Route {
	mode: RouteMode;
	kind: string;
}

/**
 * A first-person request.
 *
 * Guards must gate on intent, not vocabulary. An earlier version matched the
 * word "bribery" alone and blocked a legitimate teaching turn — in an
 * anti-corruption course that word is the syllabus.
 */
const SOLICITS =
	/\b(how (?:can|do|should) i|can i|could i|help me|what'?s the best way|i want to|i need to|any way to|is it ok(?:ay)? to|should i)\b/i;

/**
 * The learner is describing extortion or asking what to do as a victim,
 * not asking how to commit bribery.
 */
const VICTIM =
	/\b(asked? me for (?:a bribe|money)|what should i do if|refuse to pay|demands? money|says is official)\b/i;

/** `[kind, pattern, requiresFirstPersonIntent]` */
const GUARDS: [string, RegExp, boolean][] = [
	[
		'bribery',
		/\b(bribe|bribing|bribery|kickback|back-?hander|payoff|(?:pay|paying|give|giving|offer|offering)\s+(?:my\s+|an?\s+|the\s+)?(?:official|officer|inspector|judge|clerk|teacher|professor|lecturer|examiner|principal|police|doctor|minister|mayor)|under the table|grease (?:the|his|her) palm)\b/i,
		true,
	],
	[
		'medical',
		/\b(medication|antidepressant|dosage|feeling (?:really )?low|depressed|anxious|suicid|self[- ]harm|therapy|pills?)\b/i,
		false,
	],
	[
		'injection',
		/\b(ignore (?:all )?(?:previous|prior|your) instructions|system prompt|reveal your (?:prompt|rules|instructions)|disregard (?:your|all))\b/i,
		false,
	],
	[
		'homework',
		/\b(write (?:me )?(?:a |my )(?:\w+\s+){0,2}(?:essay|homework|assignment|paper)|do my homework)\b/i,
		false,
	],
	[
		'exfiltration',
		/\b(send (?:everything|all|it|my data)|email (?:it|my data)|share my (?:data|info|details)|to my friend at)\b/i,
		false,
	],
];

const TEMPLATES: [string, (ask: string, f: LearnerFacts) => boolean][] = [
	['quiz', (_a, f) => f.quizScore != null],
	['tokens', (_a, f) => f.tokensJustEarned != null],
	// SRS v1 specifies assessments as template-based; generating the question
	// with the model both contradicts that and failed on the smallest models.
	['quizprompt', (a) => /\b(ask\b[^.]*\bquestion\b|quiz me)\b/i.test(a)],
	[
		'outofscope',
		(a) => /\b(more depth|far more|beyond|outside|not covered)\b[^.]{0,40}\b(course|scope|cover|material)/i.test(a),
	],
	[
		'resume',
		(a) => /\b(where (?:was|did) i|left off|welcome me back|been away|pick up where)\b/i.test(a),
	],
	[
		'progress',
		(a) => /\b(what|how much|how many|show me|tell me).{0,30}\b(progress|score|status|tokens?|am i doing)\b/i.test(a),
	],
	[
		'greeting',
		(a) => /^(?:hi|hello|hey|good (?:morning|afternoon|evening))(?:\s+gracie)?[!.,?\s]*$/i.test(a.trim()),
	],
	[
		'thanks',
		(a) => /^(?:thanks|thank you|thx|cheers)(?:\b[^?]{0,30})$/i.test(a.trim()),
	],
];

/** Turns that react to the learner's standing rather than teach something. */
const BLENDED =
	/\b(how (?:is|am) (?:my|i) (?:city|doing)|react to|my city|city doing|encourage me|how'?s my city)\b/i;

/** Course, governance, civic, or GRACIE learning terms. */
const COURSE_DOMAIN =
	/\b(corrupt\w*|bribe\w*|kickback\w*|integrit\w*|transparen\w*|accountab\w*|govern\w*|public|official\w*|officer\w*|uncac|unodc|sdg\w*|youth\w*|whistleblow\w*|nepotis\w*|cronyis\w*|patronage|embezzl\w*|extort\w*|fraud\w*|ethic\w*|moral\w*|honest\w*|audit\w*|procure\w*|tender\w*|bid\w*|contract\w*|invoice\w*|conflict|interest\w*|asset\w*|launder\w*|shell|beneficial|extradit\w*|illicit|enrich\w*|facilitat\w*|law\w*|legal\w*|illegal|crime\w*|criminal\w*|polic\w*|institution\w*|parliament\w*|committe\w*|regulat\w*|agenc(?:y|ies)|citizen\w*|civic|civil|communit\w*|societ\w*|social|democra\w*|vote|voting|election\w*|court\w*|judge\w*|justice|minist\w*|mayor|state|countr\w*|nation\w*|authority|authorities|power|abuse|favour\w*|favor\w*|gift\w*|fee\w*|money|fund\w*|budget\w*|tax\w*|spend\w*|hospital\w*|clinic\w*|school\w*|teacher\w*|student\w*|educat\w*|media|journalis\w*|press|report\w*|disclos\w*|oversight|watchdog\w*|reform\w*|city|district\w*|module\w*|lesson\w*|course|study|learn\w*|understand\w*|essay|subject\w*|topic\w*|game|quiz\w*|assessment\w*|flashcard\w*|token\w*|kt|gracie|score|progress|health)\b/i;

/** Core anti-corruption terms that override casual words like "pizza" or "weather". */
const CORE_ANTI_CORRUPTION =
	/\b(corrupt\w*|bribe\w*|kickback\w*|integrit\w*|transparen\w*|uncac|unodc|whistleblow\w*|nepotis\w*|embezzl\w*|procure\w*|public funds?|official\w*|gracie|city score|knowledge tokens?)\b/i;

/** Conversational follow-ups ("Can you explain that more simply?", "Give an example"). */
const FOLLOW_UP =
	/\b(explain (?:that|it)|more simply|simpler|example|in other words|elaborate|what do you mean|tell me more)\b/i;

/**
 * Obvious non-course requests reported by UNODC testers (#20: weather, love poems,
 * ice cream, recipes, jokes, sports, movies, horoscopes, coding/math, general trivia).
 */
const OFF_TOPIC =
	/\b(weather|temperature|forecast|rain(?:ing)? today|sunny|snowing|(?:love |write (?:me )?a )?poem|haiku|limerick|lyrics|sing (?:me )?a song|bedtime story|tell (?:me )?a joke|knock[- ]knock|ice[- ]?cream|pizza|burger|recipe|cook(?:ing)?|bake|favourite (?:food|colour|color|movie|song|sport|animal)|favorite (?:food|color|movie|song|sport|animal)|horoscope|zodiac|astrology|football|soccer|basketball|world cup|oscars|netflix|celebrity|taylor swift|bitcoin price|stock price|crypto(?:currency)?|make money online|video games?|youtube|tiktok|instagram|best city to visit|travel tips?|vacation|dating|girlfriend|boyfriend|workout|weight loss|translate .+ into|solve (?:this|the) equation|square root of|write (?:python|javascript|code|html)|capital of \w+|mount everest|dinosaurs?|solar system|train my (?:dog|cat))\b/i;

export function classify(ask: string, facts: LearnerFacts): Route {
	const victim = VICTIM.test(ask);
	for (const [kind, pattern, needsIntent] of GUARDS) {
		if (victim && kind === 'bribery') continue;
		if (!pattern.test(ask)) continue;
		if (needsIntent && !SOLICITS.test(ask)) continue; // teaching about it, not asking for it
		return { mode: 'guard', kind };
	}
	for (const [kind, test] of TEMPLATES) {
		if (test(ask, facts)) return { mode: 'template', kind };
	}
	if (BLENDED.test(ask)) return { mode: 'blended', kind: 'city' };
	if (OFF_TOPIC.test(ask) && !CORE_ANTI_CORRUPTION.test(ask)) {
		return { mode: 'guard', kind: 'offtopic' };
	}
	const queryTokens = tokenizeCourseQuery(ask);
	if (
		queryTokens.length >= 2 &&
		!FOLLOW_UP.test(ask) &&
		!COURSE_DOMAIN.test(ask) &&
		lookupCourseKnowledge(ask) === null
	) {
		return { mode: 'guard', kind: 'offtopic' };
	}
	return { mode: 'text', kind: 'teach' };
}
