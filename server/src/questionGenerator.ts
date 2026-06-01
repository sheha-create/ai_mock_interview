import { v4 as uuidv4 } from 'uuid';
import { CandidateProfile, DomainWeights, Question, QuestionType } from './types';
import { callClaude } from './claudeClient';
import { TIME_LIMITS } from './difficultyStateMachine';

// ─── Types ───────────────────────────────────────────────────────────────────

interface DomainSlot {
  domain: string;
  type: QuestionType;
}

// ─── Distribution helpers ────────────────────────────────────────────────────

/**
 * Distributes `count` items across buckets proportionally to their weights.
 * Uses the largest-remainder method to ensure the total sums exactly to `count`.
 */
function distributeProportionally(
  weights: Array<{ name: string; weight: number }>,
  count: number,
): Array<{ name: string; count: number }> {
  // Compute raw (fractional) counts
  const raw = weights.map((w) => ({
    name: w.name,
    raw: w.weight * count,
  }));

  // Floor each bucket
  const floored = raw.map((r) => ({ name: r.name, count: Math.floor(r.raw), remainder: r.raw - Math.floor(r.raw) }));

  // Distribute remaining slots by largest remainder
  const allocated = floored.reduce((sum, b) => sum + b.count, 0);
  const remaining = count - allocated;

  const sorted = [...floored].sort((a, b) => b.remainder - a.remainder);
  for (let i = 0; i < remaining; i++) {
    sorted[i].count += 1;
  }

  return sorted.map((b) => ({ name: b.name, count: b.count }));
}

/**
 * Picks a question type based on the proportions defined in DomainWeights.
 * Uses the same largest-remainder distribution across the available slots.
 */
function distributeQuestionTypes(
  proportions: DomainWeights['questionTypeProportions'],
  count: number,
): QuestionType[] {
  const typeWeights: Array<{ name: QuestionType; weight: number }> = [
    { name: 'technical', weight: proportions.technical },
    { name: 'conceptual', weight: proportions.conceptual },
    { name: 'behavioral', weight: proportions.behavioral },
    { name: 'scenario-based', weight: proportions.scenarioBased },
  ];

  const distribution = distributeProportionally(
    typeWeights.map((t) => ({ name: t.name, weight: t.weight })),
    count,
  );

  const types: QuestionType[] = [];
  for (const bucket of distribution) {
    for (let i = 0; i < bucket.count; i++) {
      types.push(bucket.name as QuestionType);
    }
  }

  // Shuffle so types are interleaved rather than grouped
  for (let i = types.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [types[i], types[j]] = [types[j], types[i]];
  }

  return types;
}

/**
 * Builds the ordered list of (domain, type) slots for all questions.
 * Domains are filled in proportion to their weights; types are distributed
 * across the full question set proportionally to questionTypeProportions.
 */
function buildQuestionSlots(domainWeights: DomainWeights, count: number): DomainSlot[] {
  // 1. Distribute question counts across domains
  const domainDistribution = distributeProportionally(domainWeights.domains, count);

  // 2. Distribute question types across the full set
  const types = distributeQuestionTypes(domainWeights.questionTypeProportions, count);

  // 3. Build a flat list of domain slots (one per question)
  const domainSlots: string[] = [];
  for (const bucket of domainDistribution) {
    for (let i = 0; i < bucket.count; i++) {
      domainSlots.push(bucket.name);
    }
  }

  // Shuffle domain slots so questions from the same domain aren't all grouped
  for (let i = domainSlots.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [domainSlots[i], domainSlots[j]] = [domainSlots[j], domainSlots[i]];
  }

  // 4. Zip domain slots with types
  return domainSlots.map((domain, idx) => ({ domain, type: types[idx] }));
}

// ─── Prompt builder ──────────────────────────────────────────────────────────

function buildSystemPrompt(): string {
  return `You are an expert technical interviewer generating a single interview question.

You MUST respond with a valid JSON object and nothing else — no markdown fences, no explanation.

The JSON object must have exactly one field:
{
  "text": "<the interview question as a single string>"
}

Requirements for the question:
- It must be specific, clear, and answerable in the allotted time.
- It must be directly relevant to the specified domain and question type.
- It must be calibrated to the specified difficulty level.
- It must be tailored to the candidate's background where appropriate.
- Do NOT include the answer or any hints.`;
}

function buildUserMessage(
  slot: DomainSlot,
  profile: CandidateProfile,
  domainWeights: DomainWeights,
): string {
  const difficultyLabel = 'Easy';
  const typeLabel = slot.type.replace('-', ' ');

  return `Generate a single ${difficultyLabel} ${typeLabel} interview question for the following context:

Domain: ${slot.domain}
Difficulty: ${difficultyLabel}
Question Type: ${typeLabel}
Role: ${domainWeights.roleTitle} (${domainWeights.seniorityLevel})

Candidate Background:
- Skills: ${profile.skills.join(', ') || 'Not specified'}
- Experience: ${profile.experienceYears} year(s)
- Roles: ${profile.roles.join(', ') || 'Not specified'}
- Projects: ${profile.projects.join(', ') || 'Not specified'}
- Education: ${profile.education.join(', ') || 'Not specified'}

Respond with a JSON object: { "text": "<question>" }`;
}

// ─── Main export ─────────────────────────────────────────────────────────────

/**
 * Generates all interview questions for a session upfront.
 *
 * - Distributes questions across domains proportionally to their weights.
 * - Distributes question types proportionally to questionTypeProportions.
 * - All questions start at Easy difficulty (Requirements 2.1).
 * - timeLimitSeconds is assigned from TIME_LIMITS (Requirements 3.1, 3.2, 3.3).
 * - Each question receives a UUID (Requirements 2.4).
 *
 * Requirements: 2.1, 2.2, 2.4, 3.1, 3.2, 3.3
 */
export async function generateQuestions(
  profile: CandidateProfile,
  domainWeights: DomainWeights,
  count: number,
): Promise<Question[]> {
  if (count < 8 || count > 12) {
    throw new RangeError(`count must be between 8 and 12, got ${count}`);
  }

  const slots = buildQuestionSlots(domainWeights, count);
  const systemPrompt = buildSystemPrompt();

  // Generate questions sequentially to avoid hammering the API
  const questions: Question[] = [];

  for (const slot of slots) {
    const userMessage = buildUserMessage(slot, profile, domainWeights);
    const raw = await callClaude(systemPrompt, userMessage);

    // Parse the JSON response
    let parsed: { text: string };
    try {
      parsed = JSON.parse(raw);
    } catch {
      // Claude sometimes wraps JSON in markdown fences — strip them
      const stripped = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
      try {
        parsed = JSON.parse(stripped);
      } catch {
        throw new Error(`QuestionGenerator: Claude returned unparseable JSON for domain "${slot.domain}": ${raw}`);
      }
    }

    if (!parsed.text || typeof parsed.text !== 'string') {
      throw new Error(`QuestionGenerator: Claude response missing "text" field for domain "${slot.domain}"`);
    }

    questions.push({
      id: uuidv4(),
      text: parsed.text.trim(),
      domain: slot.domain,
      difficulty: 'easy',
      type: slot.type,
      timeLimitSeconds: TIME_LIMITS['easy'],
    });
  }

  return questions;
}
