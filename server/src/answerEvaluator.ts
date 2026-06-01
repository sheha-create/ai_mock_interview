import { Question, ScoreBreakdown } from './types';
import { callClaude, ClaudeError } from './claudeClient';

// ─── Prompt builders ─────────────────────────────────────────────────────────

function buildSystemPrompt(): string {
  return `You are an expert interview evaluator. Score the candidate's answer using the rubric below.

You MUST respond with a valid JSON object and nothing else — no markdown fences, no explanation.

SCORING RUBRIC:
- accuracy:       0–3  (0 = completely wrong, 1 = partially correct, 2 = mostly correct, 3 = fully correct)
- clarity:        0–2  (0 = incoherent, 1 = understandable but unclear, 2 = clear and well-structured)
- depth:          0–2  (0 = superficial, 1 = adequate detail, 2 = thorough and insightful)
- relevance:      0–2  (0 = off-topic, 1 = partially relevant, 2 = directly addresses the question)
- timeEfficiency: 0–1  (0 = answer is incomplete or padded, 1 = concise and complete)

The JSON object must have exactly these fields:
{
  "accuracy": <integer 0–3>,
  "clarity": <integer 0–2>,
  "depth": <integer 0–2>,
  "relevance": <integer 0–2>,
  "timeEfficiency": <integer 0–1>
}

Do NOT include rawTotal, finalScore, or any other fields — those are computed by the system.
Score strictly according to the rubric. Be consistent: the same answer to the same question must always receive the same scores.`;
}

function buildUserMessage(question: Question, answerText: string): string {
  return `Question (Domain: ${question.domain}, Difficulty: ${question.difficulty}, Type: ${question.type}):
${question.text}

Candidate's Answer:
${answerText || '(no answer provided)'}

Evaluate the answer using the rubric and respond with the JSON score object.`;
}

// ─── Raw score shape returned by Claude ──────────────────────────────────────

interface RawClaudeScore {
  accuracy: number;
  clarity: number;
  depth: number;
  relevance: number;
  timeEfficiency: number;
}

// ─── Validation helpers ───────────────────────────────────────────────────────

function clampInt(value: unknown, min: number, max: number): number {
  const n = typeof value === 'number' ? Math.round(value) : parseInt(String(value), 10);
  if (isNaN(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function parseClaudeScore(raw: string): RawClaudeScore {
  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch {
    // Strip markdown fences if present
    const stripped = raw
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```\s*$/i, '')
      .trim();
    try {
      parsed = JSON.parse(stripped);
    } catch {
      throw new ClaudeError(
        `AnswerEvaluator: Claude returned unparseable JSON: ${raw}`,
      );
    }
  }

  if (typeof parsed !== 'object' || parsed === null) {
    throw new ClaudeError(
      `AnswerEvaluator: Claude response is not a JSON object: ${raw}`,
    );
  }

  const obj = parsed as Record<string, unknown>;

  // Validate required fields are present
  const requiredFields = ['accuracy', 'clarity', 'depth', 'relevance', 'timeEfficiency'];
  for (const field of requiredFields) {
    if (!(field in obj)) {
      throw new ClaudeError(
        `AnswerEvaluator: Claude response missing required field "${field}": ${raw}`,
      );
    }
  }

  return {
    accuracy: clampInt(obj.accuracy, 0, 3),
    clarity: clampInt(obj.clarity, 0, 2),
    depth: clampInt(obj.depth, 0, 2),
    relevance: clampInt(obj.relevance, 0, 2),
    timeEfficiency: clampInt(obj.timeEfficiency, 0, 1),
  };
}

// ─── Main export ──────────────────────────────────────────────────────────────

/**
 * Evaluates a candidate's answer against the scoring rubric using Claude.
 *
 * - Calls Claude with a rubric-injected system prompt (Requirement 5.1, 5.4).
 * - Returns a ScoreBreakdown with individual component scores (Requirement 5.2).
 * - Applies a 20% penalty when submittedLate is true (Requirement 5.3).
 * - Rounds finalScore to two decimal places (Requirement 5.3).
 *
 * Requirements: 5.1, 5.2, 5.3, 5.4
 */
export async function evaluateAnswer(
  question: Question,
  answerText: string,
  submittedLate: boolean,
): Promise<ScoreBreakdown> {
  const systemPrompt = buildSystemPrompt();
  const userMessage = buildUserMessage(question, answerText);

  const rawResponse = await callClaude(systemPrompt, userMessage);
  const scores = parseClaudeScore(rawResponse);

  const rawTotal = scores.accuracy + scores.clarity + scores.depth + scores.relevance + scores.timeEfficiency;

  const penaltyApplied = submittedLate;
  const finalScore = penaltyApplied
    ? Math.round(rawTotal * 0.8 * 100) / 100
    : rawTotal;

  return {
    accuracy: scores.accuracy,
    clarity: scores.clarity,
    depth: scores.depth,
    relevance: scores.relevance,
    timeEfficiency: scores.timeEfficiency,
    rawTotal,
    penaltyApplied,
    finalScore,
  };
}
