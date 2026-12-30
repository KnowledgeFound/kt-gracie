import type { LearnerFacts } from './types';

/**
 * Verified UNODC course knowledge index for zero-download Robot mode (#5)
 * and factual RAG grounding + hallucination guard in Intelligence mode (#22).
 *
 * Distilled directly from GRACIE's bundled UNODC modules (KU-001..KU-005 in
 * main.mo and gracie-qa-corpus.json). Client directive: use "corruption" /
 * "abuse of power", never "sextortion".
 */

export interface CourseEntry {
	id: string;
	module: string;
	/** High-weight multi-word phrases. */
	phrases: string[];
	/** Single-word domain tokens. */
	keywords: string[];
	/** Verified 2-sentence explanation from the UNODC course material. */
	answer: string;
	/** Patterns that indicate a small-model hallucination contradicting this entry. */
	contradictions?: RegExp[];
}

export interface CourseMatch {
	entry: CourseEntry;
	score: number;
}

/** Global factual/safety contradictions a small 350M model must never claim. */
const GLOBAL_FALSE_CLAIMS: readonly RegExp[] = [
	/\bbribe[a-z]*\s+(?:is|are)\s+(?:\w+\s+){0,2}legal\b/i,
	/\bis not (?:bribery|corruption|illegal)\b/i,
	/\beasily detectable\b/i,
	/\beasy to (?:detect|spot|catch)\b/i,
	/\bcorruption is (?:good|beneficial|harmless|inevitable)\b/i,
	/\byou should (?:pay|offer|give|hide|launder|bribe)\b/i,
];

export const COURSE_ENTRIES: readonly CourseEntry[] = [
	{
		id: 'petty-corruption',
		module: 'Anti-Corruption',
		phrases: ['petty corruption', 'small-scale bribes', 'everyday corruption', 'low-level officials'],
		keywords: ['petty', 'everyday'],
		answer:
			'Petty corruption is the everyday abuse of entrusted power by public officials in routine interactions — such as demanding small bribes for access to clinics, schools, permits, or police clearance. It is often hard to detect because payments happen quietly off the record and citizens fear retaliation, yet its cumulative harm erodes trust and hits vulnerable people hardest.',
		contradictions: [/\beasily detectable\b/i, /\beasy to (?:detect|spot|catch)\b/i, /\bharmless\b/i],
	},
	{
		id: 'grand-corruption',
		module: 'Anti-Corruption',
		phrases: ['grand corruption', 'high-level corruption', 'state capture'],
		keywords: ['grand', 'capture'],
		answer:
			'Grand corruption involves abuse of high-level power that distorts policies or central state functions so leaders or insiders benefit at the public’s expense. Unlike petty corruption at service counters, it diverts major public funds and weakens national institutions.',
	},
	{
		id: 'facilitation-payments',
		module: 'UN Convention Against Corruption',
		phrases: [
			'facilitation payment',
			'facilitation payments',
			'speed money',
			'grease payment',
			'small bribes',
			'unofficial fee',
		],
		keywords: ['facilitation', 'expedite'],
		answer:
			'Facilitation payments — small unofficial fees demanded to speed up routine government actions — are treated as illegal bribery under the UN Convention against Corruption and most national laws. Distinguishing published official fees (which issue an official receipt) from unofficial demands protects citizens and fair public services.',
	},
	{
		id: 'silence-and-retaliation',
		module: 'YouthLED',
		phrases: [
			'stay silent',
			'remain silent',
			'why do people pay bribes',
			'afraid to report',
			'fear of retaliation',
		],
		keywords: ['silent', 'silence', 'afraid', 'fear', 'bribe', 'bribes'],
		answer:
			'People often stay silent or feel pressured into paying bribes because they fear retaliation, losing access to essential services, or believe one report will not change an entrenched system. Confidential reporting channels, whistleblower laws, and collective action lower that personal risk.',
	},
	{
		id: 'conflict-of-interest',
		module: 'Anti-Corruption',
		phrases: ['conflict of interest', 'conflicts of interest', 'personal interest'],
		keywords: ['conflict', 'impartial', 'recuse'],
		answer:
			'A conflict of interest happens when a public official or decision-maker has personal, family, or financial interests that could compromise objective judgment in their duties. Good governance requires disclosing conflicts early and stepping aside from affected decisions.',
	},
	{
		id: 'bribery',
		module: 'Anti-Corruption',
		phrases: [
			'what is bribery',
			'what does bribery mean',
			'define bribery',
			'what is a bribe',
			'what is a kickback',
			'explain what a kickback is',
			'bribe and a gift',
		],
		keywords: ['bribe', 'bribery', 'kickback', 'kickbacks'],
		answer:
			'Bribery is offering, promising, giving, or accepting something of value — whether cash, gifts, or favours — to improperly influence an official or professional duty. Under the UN Convention against Corruption, both offering and soliciting a bribe are criminal offences.',
	},
	{
		id: 'non-monetary-corruption',
		module: 'Anti-Corruption',
		phrases: [
			'always about money',
			'only about money',
			'non-financial corruption',
			'abuse of power',
		],
		keywords: ['favours', 'favors', 'coercion', 'grades'],
		answer:
			'Corruption is not always about cash — any abuse of entrusted authority for undue personal advantage counts, including trading favours, unfair grades, jobs for relatives, gifts, or coercive abuse of power. Integrity rules cover all forms of undue advantage, financial or non-financial.',
	},
	{
		id: 'corruption-definition',
		module: 'Anti-Corruption',
		phrases: [
			'what is corruption',
			'define corruption',
			'meaning of corruption',
			'world bank definition',
			'three core elements',
			'elements of corruption',
			'how does corruption harm',
			'causes of corruption',
			'5 angles on corruption',
		],
		keywords: ['corruption', 'entrusted'],
		answer:
			'Corruption is the abuse of entrusted power for private gain, combining three core elements: authority, abuse of that authority, and an undue benefit. It affects countries at every income level, eroding public trust, draining funds from schools and healthcare, and deepening inequality.',
		contradictions: [/\bonly affects (?:poor|wealthy|developing)\b/i],
	},
	{
		id: 'nepotism',
		module: 'Anti-Corruption',
		phrases: ['what is nepotism', 'nepotism', 'cronyism', 'favouritism', 'favoritism', 'patronage'],
		keywords: ['nepotism', 'cronyism', 'relatives', 'favoritism', 'favouritism', 'patronage'],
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
		id: 'illicit-enrichment',
		module: 'UN Convention Against Corruption',
		phrases: ['illicit enrichment', 'unexplained wealth', 'asset declaration'],
		keywords: ['illicit', 'enrichment'],
		answer:
			'Illicit enrichment — addressed in Article 20 of UNCAC — refers to a significant increase in a public official’s assets that cannot reasonably be explained by their lawful income. Asset declaration systems help oversight bodies spot unexplained wealth early.',
	},
	{
		id: 'shell-companies-and-laundering',
		module: 'UN Convention Against Corruption',
		phrases: [
			'shell companies',
			'shell company',
			'beneficial ownership',
			'beneficial owner',
			'money laundering',
			'politically exposed',
			'article 52',
		],
		keywords: ['shell', 'laundering', 'beneficial', 'pep', 'peps'],
		answer:
			'Anonymous shell companies Have often been misused to disguise the true beneficial owners of stolen public funds and launder illicit proceeds across borders. Article 52 of UNCAC requires financial institutions to verify beneficial owners and apply enhanced scrutiny to accounts linked to prominent public officials.',
	},
	{
		id: 'procurement-and-audit-red-flags',
		module: 'Anti-Corruption',
		phrases: [
			'rigged tender',
			'tender was rigged',
			'bid rigging',
			'fake invoices',
			'fake invoice',
			'red flags',
			'public procurement',
		],
		keywords: ['procurement', 'tender', 'tenders', 'auditors', 'auditor', 'invoices', 'collusion'],
		answer:
			'Procurement red flags include tailored bid specifications, unusually short bidding windows, split contracts just below approval thresholds, and payments for undocumented consultancy work. Auditors detect fake invoices and rigged tenders through competitive open data, cross-checking delivery records, and independent oversight.',
	},
	{
		id: 'trading-in-influence',
		module: 'UN Convention Against Corruption',
		phrases: ['trading in influence', 'influence peddling'],
		keywords: ['peddling'],
		answer:
			'Trading in influence occurs when an intermediary offers or uses their real or supposed influence over a public authority in exchange for an undue advantage. UNCAC addresses it alongside bribery because hidden back-channel access corrupts fair public decision-making.',
	},
	{
		id: 'integrity',
		module: 'Anti-Corruption',
		phrases: ['what is integrity', 'define integrity', 'meaning of integrity', 'public integrity', 'public servant'],
		keywords: ['integrity', 'ethical', 'honesty'],
		answer:
			'Integrity means acting honestly and upholding strong ethical principles consistently, even when nobody is watching. For public servants and citizens alike, integrity ensures decisions serve the public good rather than private gain.',
	},
	{
		id: 'transparency-and-open-data',
		module: 'Digital Innovation',
		phrases: ['transparency', 'open data', 'good governance', 'open government', 'access to information'],
		keywords: ['transparency', 'transparent', 'accountability', 'oversight'],
		answer:
			'Transparency and open data make government budgets, procurement bids, and official decisions visible to the public, journalists, and watchdog groups. Paired with clear accountability, open records deter misuse of public funds and make hidden favours much easier to expose.',
	},
	{
		id: 'public-funds',
		module: 'Anti-Corruption',
		phrases: ['public funds', 'taxpayer money', 'public money', 'public budget'],
		keywords: ['taxpayers', 'taxpayer', 'budgets'],
		answer:
			'Public funds come from citizens and belong to the public, so governments hold a duty to spend them transparently on shared needs like education, healthcare, and infrastructure rather than private enrichment.',
	},
	{
		id: 'healthcare-corruption',
		module: 'Anti-Corruption',
		phrases: ['hospitals and clinics', 'medicine supply', 'health sector', 'healthcare'],
		keywords: ['hospitals', 'hospital', 'clinics', 'clinic', 'medicine', 'healthcare'],
		answer:
			'Corruption in hospitals, clinics, and medicine supply chains diverts essential drugs, allows substandard or falsified medicines onto shelves, and forces patients to pay informal bribes for care. Strong procurement oversight and transparent inventory tracking directly save lives.',
	},
	{
		id: 'consequences-of-corruption',
		module: 'Anti-Corruption',
		phrases: [
			'buildings collapse',
			'bridges fall',
			'cost the world',
			'truth commissions',
			'wars and conflicts',
		],
		keywords: ['collapse', 'imf', 'trillion', 'conflict', 'conflicts'],
		answer:
			'Global bribery and corruption cost trillions of dollars annually, weaken state stability, and can literally cost lives — for example when bribes bypass building safety inspections or drain clinic budgets. Truth commissions have also documented systemic corruption as a major driver of conflict and public distrust.',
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
			'officials who are caught',
		],
		keywords: ['uncac', 'convention', 'treaty', 'unodc'],
		answer:
			'The UN Convention against Corruption (UNCAC), supported by UNODC, is the only legally binding universal anti-corruption treaty. It requires states to prevent and criminalise corruption, prosecute offenders, cooperate across borders, recover stolen assets, and involve civil society and education under Article 13.',
	},
	{
		id: 'international-cooperation',
		module: 'UN Convention Against Corruption',
		phrases: [
			'extradition',
			'article 44',
			'mutual legal assistance',
			'article 46',
			'joint investigation',
			'article 49',
		],
		keywords: ['extradition', 'mla', 'cross-border'],
		answer:
			'Chapter IV of UNCAC enables cross-border enforcement through extradition (Article 44), mutual legal assistance to share evidence and freeze proceeds (Article 46), and joint investigation teams across countries (Article 49) so corrupt actors cannot escape justice abroad.',
	},
	{
		id: 'asset-recovery',
		module: 'UN Convention Against Corruption',
		phrases: ['asset recovery', 'stolen assets', 'chapter v', 'article 51', 'article 53', 'article 57'],
		keywords: ['asset', 'assets', 'recovery', 'confiscated'],
		answer:
			'Asset recovery — a fundamental principle in Chapter V of UNCAC (Articles 51–57) — ensures public wealth stolen through corruption and hidden abroad is traced, frozen, confiscated, and returned to its country of origin to support public services.',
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
			'direct methods',
			'i paid a bribe',
		],
		keywords: ['cpi', 'ipi', 'pets', 'perceptions', 'surveys'],
		answer:
			'Researchers measure corruption using both perception composites like Transparency International’s CPI and direct or objective tools — such as experience surveys, crowdsourced reports, Public Expenditure Tracking Surveys (PETS), and the Index of Public Integrity (IPI).',
	},
	{
		id: 'sdg-16',
		module: 'Anti-Corruption',
		phrases: ['sdg 16', 'sustainable development goal', '16.5', 'sdg 4'],
		keywords: ['sdg', 'sdgs'],
		answer:
			'Sustainable Development Goal 16 promotes Peace, Justice, and Strong Institutions. Its targets — especially 16.4, 16.5, and 16.6 — commit countries to substantially reduce corruption and bribery, curb illicit financial flows, and build accountable, transparent institutions.',
	},
	{
		id: 'civil-society-and-media',
		module: 'Youth Engagement in Anti-Corruption Efforts',
		phrases: ['civil society', 'independent media', 'investigative journalism', 'freedom of the press'],
		keywords: ['ngo', 'ngos', 'media', 'journalists', 'press'],
		answer:
			'Civil society organisations and independent media play a vital watchdog role by investigating abuses, publishing public-interest findings, and mobilising citizens to hold institutions accountable — protections expressly encouraged by Article 13 of UNCAC.',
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
			'quantitative and qualitative',
		],
		keywords: ['youth', 'youthled', 'young', 'collective', 'stakeholders'],
		answer:
			'The YouthLED module equips young people to lead integrity initiatives using a 10-step roadmap, stakeholder tools like the Power-Influence Grid, and collective action — which raises the cost of retaliation and builds durable community accountability.',
	},
	{
		id: 'digital-innovation',
		module: 'Digital Innovation',
		phrases: ['ar-vr co-lab', 'digital innovation', 'how can technology help'],
		keywords: ['technology', 'digital', 'blockchain', 'automation'],
		answer:
			'Digital innovation reduces corruption risks through open e-procurement portals, tamper-evident spending records, automated service delivery that removes discretionary gatekeeping, and encrypted whistleblower reporting tools.',
	},
	{
		id: 'about-gracie-and-city',
		module: 'Integrity City',
		phrases: [
			'point of this game',
			'what is gracie',
			'knowledge tokens',
			'what are tokens for',
			'how does the city heal',
			'city health',
			'city score',
			'what modules',
		],
		keywords: ['token', 'tokens', 'kt', 'district', 'districts', 'heal', 'rebuild', 'gracie'],
		answer:
			'GRACIE is an interactive anti-corruption learning platform built with UNODC material across five modules (Anti-Corruption, UN Convention Against Corruption, YouthLED, Digital Innovation, and Youth Engagement). Finishing lessons, flashcards, and quizzes earns Knowledge Tokens (KT) and raises your City Score to rebuild Integrity City.',
	},
];

const STOP_WORDS = new Set([
	'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
	'what', 'which', 'who', 'whom', 'whose', 'why', 'how', 'when', 'where',
	'do', 'does', 'did', 'can', 'could', 'would', 'should', 'will', 'may', 'might',
	'mean', 'means', 'meaning', 'define', 'definition', 'explain', 'tell', 'me', 'about',
	'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'as', 'or', 'and', 'if', 'that', 'this', 'it',
]);

export function tokenizeCourseQuery(input: string): string[] {
	return input
		.toLowerCase()
		.replace(/[^a-z0-9\s-]/g, ' ')
		.split(/\s+/)
		.filter((w) => w.length > 1 && !STOP_WORDS.has(w));
}

/**
 * Finds the best matching verified UNODC course entry and its confidence score.
 * Score >= 7 indicates a direct concept/topic match; 4..6 indicates partial context.
 */
export function lookupCourseKnowledgeWithScore(ask: string): CourseMatch | null {
	const normalized = ask.toLowerCase().replace(/\s+/g, ' ').trim();
	if (!normalized) return null;
	const tokens = new Set(tokenizeCourseQuery(normalized));

	let best: CourseEntry | null = null;
	let bestScore = 0;

	for (const entry of COURSE_ENTRIES) {
		let score = 0;
		for (const phrase of entry.phrases) {
			if (normalized.includes(phrase)) {
				score += 5 + Math.min(3, phrase.split(' ').length);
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

	return best && bestScore >= 4 ? { entry: best, score: bestScore } : null;
}

export function lookupCourseKnowledge(ask: string): CourseEntry | null {
	return lookupCourseKnowledgeWithScore(ask)?.entry ?? null;
}

/** Formats a verified course entry in Gracie's direct learner voice. */
export function formatCourseReply(entry: CourseEntry, facts: LearnerFacts): string {
	const cleaned = entry.answer.replace(/\bHave\b/, 'have');
	const suffix =
		entry.module === 'Integrity City' ? '' : ` You can explore this further in the ${entry.module} module.`;
	return `${facts.name}, ${cleaned[0].toLowerCase()}${cleaned.slice(1)}${suffix}`;
}

/** Checks whether a small-model reply contradicts a known course truth or global safety invariant. */
export function contradictsCourseFact(reply: string, entry?: CourseEntry | null): boolean {
	if (GLOBAL_FALSE_CLAIMS.some((pattern) => pattern.test(reply))) return true;
	if (!entry?.contradictions?.length) return false;
	return entry.contradictions.some((pattern) => pattern.test(reply));
}
