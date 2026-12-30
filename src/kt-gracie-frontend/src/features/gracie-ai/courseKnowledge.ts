import type { LearnerFacts } from './types';

/**
 * Verified UNODC course knowledge index for zero-download Robot mode (#5)
 * and factual RAG grounding in Intelligence mode (#22).
 *
 * Distilled directly from GRACIE's bundled UNODC modules (KU-001..KU-005 in
 * main.mo and gracie-qa-corpus.json). Client directive: use "corruption" /
 * "abuse of power", never "sextortion".
 */

export interface CourseEntry {
	id: string;
	module: string;
	/** High-weight multi-word phrases (3 points each). */
	phrases: string[];
	/** Single-word stems/tokens (1 point each). */
	keywords: string[];
	/** Verified 2-sentence explanation from the UNODC course material. */
	answer: string;
	/** Patterns that indicate a small-model hallucination contradicting this entry. */
	contradictions?: RegExp[];
}

export const COURSE_ENTRIES: readonly CourseEntry[] = [
	{
		id: 'petty-corruption',
		module: 'Anti-Corruption',
		phrases: ['petty corruption', 'small-scale bribes', 'everyday corruption', 'low-level officials'],
		keywords: ['petty', 'everyday', 'small', 'grand'],
		answer:
			'Petty corruption is the everyday abuse of entrusted power by public officials in routine interactions — such as demanding small bribes for access to clinics, schools, permits, or police clearance. It is often hard to detect because payments happen quietly off the record and citizens fear retaliation, yet its cumulative harm erodes trust and hits vulnerable people hardest.',
		contradictions: [
			/\beasily detectable\b/i,
			/\beasy to (?:detect|spot|catch)\b/i,
			/\bharmless\b/i,
			/\blegal\b/i,
		],
	},
	{
		id: 'grand-corruption',
		module: 'Anti-Corruption',
		phrases: ['grand corruption', 'high-level corruption', 'state capture'],
		keywords: ['grand', 'senior', 'high-level'],
		answer:
			'Grand corruption involves abuse of high-level power that distorts policies or central state functions so leaders or insiders benefit at the public’s expense. Unlike petty corruption at service counters, it diverts major public funds and weakens national institutions.',
		contradictions: [/\bharmless\b/i, /\blegal\b/i],
	},
	{
		id: 'conflict-of-interest',
		module: 'Anti-Corruption',
		phrases: ['conflict of interest', 'conflicts of interest', 'personal interest'],
		keywords: ['conflict', 'interest', 'interests', 'impartial', 'disclose', 'recuse'],
		answer:
			'A conflict of interest happens when a public official or decision-maker has personal, family, or financial interests that could compromise objective judgment in their duties. Good governance requires disclosing conflicts early and stepping aside from affected decisions.',
	},
	{
		id: 'bribery',
		module: 'Anti-Corruption',
		phrases: ['what is bribery', 'what does bribery mean', 'define bribery', 'kickback', 'what is a bribe'],
		keywords: ['bribe', 'bribery', 'kickback', 'kickbacks'],
		answer:
			'Bribery is offering, promising, giving, or accepting something of value to improperly influence an official or professional decision. Under the UN Convention against Corruption, both offering and soliciting a bribe are serious offences that divert resources from fair public services.',
		contradictions: [/\bis legal\b/i, /\bharmless\b/i, /\bis not corruption\b/i],
	},
	{
		id: 'corruption-definition',
		module: 'Anti-Corruption',
		phrases: [
			'what is corruption',
			'define corruption',
			'meaning of corruption',
			'three core elements',
			'elements of corruption',
			'how does corruption harm',
		],
		keywords: ['corruption', 'entrusted', 'authority', 'abuse'],
		answer:
			'Corruption is the abuse of entrusted power for private gain, combining three core elements: authority, abuse of that authority, and an undue benefit. It affects countries at every income level, eroding public trust, draining funds from schools and healthcare, and deepening inequality.',
		contradictions: [/\bonly affects (?:poor|wealthy|developing)\b/i, /\bharmless\b/i],
	},
	{
		id: 'nepotism',
		module: 'Anti-Corruption',
		phrases: ['what is nepotism', 'nepotism', 'cronyism', 'favoritism'],
		keywords: ['nepotism', 'cronyism', 'relatives', 'favoritism', 'favouritism'],
		answer:
			'Nepotism is a form of corruption where an official or employer uses their authority to favour relatives in hiring, contracts, or promotions regardless of merit. Cronyism is the parallel practice involving close friends or associates, and both undermine fair competition.',
	},
	{
		id: 'embezzlement',
		module: 'Anti-Corruption',
		phrases: ['what is embezzlement', 'embezzlement', 'misappropriation'],
		keywords: ['embezzlement', 'embezzle', 'misappropriate', 'misappropriation'],
		answer:
			'Embezzlement is when someone entrusted with public or organisational funds or property steals or diverts them for private use. Because public funds belong to citizens, UNCAC requires states to criminalise embezzlement in both the public and private sectors.',
	},
	{
		id: 'trading-in-influence',
		module: 'UN Convention Against Corruption',
		phrases: ['trading in influence', 'influence peddling'],
		keywords: ['trading', 'peddling'],
		answer:
			'Trading in influence occurs when an intermediary offers or uses their real or supposed influence over a public authority in exchange for an undue advantage. UNCAC addresses it alongside bribery because hidden back-channel access corrupts fair public decision-making.',
	},
	{
		id: 'integrity',
		module: 'Anti-Corruption',
		phrases: ['what is integrity', 'define integrity', 'meaning of integrity', 'public integrity'],
		keywords: ['integrity', 'ethical', 'honesty', 'principles'],
		answer:
			'Integrity means acting honestly and upholding strong ethical principles consistently, even when nobody is watching. In public life, integrity ensures decisions serve the public good rather than private interests.',
	},
	{
		id: 'transparency',
		module: 'Anti-Corruption',
		phrases: ['transparency', 'public procurement', 'good governance', 'open government'],
		keywords: ['transparency', 'transparent', 'procurement', 'accountability', 'oversight'],
		answer:
			'Transparency means government decisions, budgets, bids, and the reasons behind them are open to public scrutiny. Paired with clear accountability and independent oversight, it makes hidden favours and rigged contracts much harder to conceal.',
	},
	{
		id: 'whistleblowing',
		module: 'Anti-Corruption',
		phrases: ['whistleblower', 'whistleblowers', 'whistleblowing', 'report corruption'],
		keywords: ['whistleblower', 'whistleblowers', 'whistleblowing', 'retaliation', 'reporting'],
		answer:
			'Whistleblowers expose wrongdoing from inside an organisation or public body, often risking career retaliation or legal pressure. Effective anti-corruption frameworks provide confidential reporting channels and legal protection against retaliation.',
	},
	{
		id: 'uncac',
		module: 'UN Convention Against Corruption',
		phrases: [
			'uncac',
			'convention against corruption',
			'un convention',
			'article 13',
			'extradition',
			'mutual legal assistance',
		],
		keywords: ['uncac', 'convention', 'treaty', 'extradition', 'unodc'],
		answer:
			'The UN Convention against Corruption (UNCAC), supported by UNODC, is the only legally binding universal anti-corruption treaty. It covers prevention, criminalisation, international cooperation (such as extradition and mutual legal assistance), asset recovery, and civil society participation under Article 13.',
	},
	{
		id: 'asset-recovery',
		module: 'UN Convention Against Corruption',
		phrases: ['asset recovery', 'stolen assets', 'chapter v', 'article 51', 'article 52', 'article 57'],
		keywords: ['asset', 'assets', 'recovery', 'confiscated', 'pep', 'peps'],
		answer:
			'Asset recovery — a fundamental principle in Chapter V of UNCAC — ensures public wealth stolen through corruption and hidden abroad is traced, frozen, and returned to its country of origin so it can fund national development and public services.',
	},
	{
		id: 'measuring-corruption',
		module: 'Anti-Corruption',
		phrases: [
			'corruption perceptions index',
			'index of public integrity',
			'measuring corruption',
			'measure corruption',
			'expenditure tracking',
		],
		keywords: ['cpi', 'ipi', 'pets', 'measure', 'measuring', 'perceptions', 'surveys'],
		answer:
			'Researchers measure corruption using both perception composites like Transparency International’s CPI and objective or direct methods — such as experience surveys, Public Expenditure Tracking Surveys (PETS), and the Index of Public Integrity (IPI), which tracks judicial independence, budget transparency, and press freedom.',
	},
	{
		id: 'sdg-16',
		module: 'Anti-Corruption',
		phrases: ['sdg 16', 'sustainable development goal', '16.5'],
		keywords: ['sdg', 'sdgs', '16'],
		answer:
			'Sustainable Development Goal 16 promotes Peace, Justice, and Strong Institutions. Its targets — especially 16.4, 16.5, and 16.6 — commit countries to substantially reduce corruption and bribery, curb illicit financial flows, and build accountable, transparent institutions.',
	},
	{
		id: 'youthled-and-action',
		module: 'YouthLED',
		phrases: [
			'youthled',
			'youth engagement',
			'young people',
			'collective action',
			'power-influence grid',
			'10-step',
		],
		keywords: ['youth', 'youthled', 'young', 'collective', 'media', 'journalists', 'technology'],
		answer:
			'Young people, independent media, and civil society strengthen integrity through education, collective action, civic monitoring, and digital transparency tools. Operating collectively raises the cost of retaliation and helps communities hold institutions accountable, as covered in the YouthLED module.',
	},
	{
		id: 'knowledge-tokens-and-city',
		module: 'Integrity City',
		phrases: ['knowledge tokens', 'what are tokens for', 'how does the city heal', 'city health', 'city score'],
		keywords: ['token', 'tokens', 'kt', 'district', 'districts', 'heal', 'rebuild'],
		answer:
			'In GRACIE, completing lessons, flashcards, and quizzes earns Knowledge Tokens (KT) and raises your City Score to rebuild Integrity City from corruption toward a healthy, thriving community.',
	},
];

const STOP_WORDS = new Set([
	'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
	'what', 'which', 'who', 'whom', 'whose', 'why', 'how', 'when', 'where',
	'do', 'does', 'did', 'can', 'could', 'would', 'should', 'will', 'may', 'might',
	'mean', 'means', 'meaning', 'define', 'definition', 'explain', 'tell', 'me', 'about',
	'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'as', 'or', 'and', 'if', 'that', 'this', 'it',
]);

function tokenize(input: string): string[] {
	return input
		.toLowerCase()
		.replace(/[^a-z0-9\s-]/g, ' ')
		.split(/\s+/)
		.filter((w) => w.length > 1 && !STOP_WORDS.has(w));
}

/**
 * Finds the best matching verified UNODC course entry for a learner's question.
 * Returns null when the question is too specific/open or unrelated to indexed topics.
 */
export function lookupCourseKnowledge(ask: string): CourseEntry | null {
	const normalized = ask.toLowerCase().replace(/\s+/g, ' ').trim();
	if (!normalized) return null;
	const tokens = new Set(tokenize(normalized));

	let best: CourseEntry | null = null;
	let bestScore = 0;

	for (const entry of COURSE_ENTRIES) {
		let score = 0;
		for (const phrase of entry.phrases) {
			if (normalized.includes(phrase)) {
				// Longer exact phrases win ties cleanly (e.g. "petty corruption" > "what is corruption").
				score += 4 + Math.min(3, phrase.split(' ').length);
			}
		}
		for (const kw of entry.keywords) {
			if (tokens.has(kw)) score += 2;
		}
		if (score > bestScore) {
			bestScore = score;
			best = entry;
		}
	}

	return bestScore >= 4 ? best : null;
}

/** Formats a verified course entry in Gracie's direct learner voice. */
export function formatCourseReply(entry: CourseEntry, facts: LearnerFacts): string {
	const suffix =
		entry.module === 'Integrity City' ? '' : ` You can explore this further in the ${entry.module} module.`;
	return `${facts.name}, ${entry.answer[0].toLowerCase()}${entry.answer.slice(1)}${suffix}`;
}

/** Checks whether a small-model reply contradicts a known course truth. */
export function contradictsCourseFact(reply: string, entry: CourseEntry): boolean {
	if (!entry.contradictions?.length) return false;
	return entry.contradictions.some((pattern) => pattern.test(reply));
}
