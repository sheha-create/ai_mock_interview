import { SessionEntry, FinalReport } from './types';
import { callClaude, ClaudeError } from './claudeClient';
import {
  computeReadinessScore,
  assignCategoryLabel,
  assignHiringVerdict,
} from './scoring';

// ─── Types for Claude's partial response ─────────────────────────────────────

/**
 * The subset of FinalReport that Claude is responsible for generating.
 * readinessScore, categoryLabel, and hiringVerdict are computed locally.
 */
interface ClaudeReportPayload {
  skillBreakdown: Array<{ domain: string; averageScore: number }>;
  strengths: Array<{ area: string; example: string }>;
  weaknesses: Array<{ area: string; example: string }>;
  improvementSuggestions: Array<{ area: string; suggestion: string }>;
}

// ─── System prompt builder ────────────────────────────────────────────────────

function buildSystemPrompt(): string {
  return `You are an expert technical interviewer producing a structured performance report.

You will receive a complete interview session log as JSON. Your task is to analyse the session and return a JSON object with the following fields:

{
  "skillBreakdown": [
    { "domain": "<domain name>", "averageScore": <number 0–10> }
  ],
  "strengths": [
    { "area": "<skill or topic>", "example": "<specific quote or paraphrase from the candidate's answer>" }
  ],
  "weaknesses": [
    { "area": "<skill or topic>", "example": "<specific quote or paraphrase from the candidate's answer>" }
  ],
  "improvementSuggestions": [
    { "area": "<skill or topic>", "suggestion": "<concrete, actionable advice>" }
  ]
}

Rules:
- "skillBreakdown" must contain one entry per unique domain present in the session, with the average finalScore across all questions in that domain (0–10 scale).
- "strengths" must contain exactly the top 3 strongest areas (or fewer if fewer than 3 domains were covered). Each entry must cite a specific example from the session answers.
- "weaknesses" must contain exactly the top 3 weakest areas (or fewer if fewer than 3 domains were covered). Each entry must cite a specific example from the session answers.
- "improvementSuggestions" must contain one actionable suggestion for each weakness listed, in the same order.
- Do NOT include readinessScore, categoryLabel, or hiringVerdict — those are computed separately.
- Return ONLY the JSON object. Do not include markdown fences, commentary, or any text outside the JSON.`;
}

// ─── Session log serialiser ───────────────────────────────────────────────────

function buildSessionLogMessage(session: SessionEntry): string {
  const questionMap = new Map(session.questions.map((q) => [q.id, q]));

  const entries = session.answers.map((answer, index) => {
    const question = questionMap.get(answer.questionId);
    return {
      questionNumber: index + 1,
      questionId: answer.questionId,
      domain: question?.domain ?? 'Unknown',
      difficulty: question?.difficulty ?? 'unknown',
      type: question?.type ?? 'unknown',
      questionText: question?.text ?? '(question text unavailable)',
      answerText: answer.answerText,
      submittedLate: answer.submittedLate,
      scoreBreakdown: {
        accuracy: answer.scoreBreakdown.accuracy,
        clarity: answer.scoreBreakdown.clarity,
        depth: answer.scoreBreakdown.depth,
        relevance: answer.scoreBreakdown.relevance,
        timeEfficiency: answer.scoreBreakdown.timeEfficiency,
        rawTotal: answer.scoreBreakdown.rawTotal,
        penaltyApplied: answer.scoreBreakdown.penaltyApplied,
        finalScore: answer.scoreBreakdown.finalScore,
      },
    };
  });

  const sessionSummary = {
    sessionId: session.id,
    roleTitle: session.domainWeights.roleTitle,
    seniorityLevel: session.domainWeights.seniorityLevel,
    totalQuestionsAnswered: session.answers.length,
    sessionStatus: session.status,
    candidateProfile: {
      skills: session.candidateProfile.skills,
      experienceYears: session.candidateProfile.experienceYears,
      roles: session.candidateProfile.roles,
    },
    sessionLog: entries,
  };

  return JSON.stringify(sessionSummary, null, 2);
}

// ─── JSON parser with validation ─────────────────────────────────────────────

function parseClaudeReport(raw: string): ClaudeReportPayload {
  let parsed: unknown;

  // Strip markdown code fences if Claude includes them despite instructions
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```\s*$/, '')
    .trim();

  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    throw new ClaudeError(
      `Report_Generator: Claude returned invalid JSON: ${err instanceof Error ? err.message : String(err)}`,
      err,
    );
  }

  if (typeof parsed !== 'object' || parsed === null) {
    throw new ClaudeError('Report_Generator: Claude response is not a JSON object');
  }

  const obj = parsed as Record<string, unknown>;

  if (!Array.isArray(obj.skillBreakdown)) {
    throw new ClaudeError('Report_Generator: missing or invalid "skillBreakdown" array');
  }
  if (!Array.isArray(obj.strengths)) {
    throw new ClaudeError('Report_Generator: missing or invalid "strengths" array');
  }
  if (!Array.isArray(obj.weaknesses)) {
    throw new ClaudeError('Report_Generator: missing or invalid "weaknesses" array');
  }
  if (!Array.isArray(obj.improvementSuggestions)) {
    throw new ClaudeError('Report_Generator: missing or invalid "improvementSuggestions" array');
  }

  return {
    skillBreakdown: obj.skillBreakdown as ClaudeReportPayload['skillBreakdown'],
    strengths: obj.strengths as ClaudeReportPayload['strengths'],
    weaknesses: obj.weaknesses as ClaudeReportPayload['weaknesses'],
    improvementSuggestions: obj.improvementSuggestions as ClaudeReportPayload['improvementSuggestions'],
  };
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Generates a structured FinalReport for a completed or early-terminated session.
 *
 * - Calls Claude with the full session log to obtain qualitative analysis
 *   (skillBreakdown, strengths, weaknesses, improvementSuggestions).
 * - Computes readinessScore, categoryLabel, and hiringVerdict locally from
 *   the stored per-question finalScores — Claude is NOT trusted for these values.
 * - Sets earlyTermination based on session.status.
 *
 * Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7
 *
 * @throws {ClaudeError} if the Claude API call fails or returns unparseable JSON.
 */
export async function generateReport(session: SessionEntry): Promise<FinalReport> {
  // ── 1. Compute deterministic values locally ──────────────────────────────
  const readinessScore = computeReadinessScore(session.answers);
  const categoryLabel = assignCategoryLabel(readinessScore);
  const hiringVerdict = assignHiringVerdict(readinessScore);
  const earlyTermination = session.status === 'terminated_early';

  // ── 2. Ask Claude for qualitative analysis ───────────────────────────────
  const systemPrompt = buildSystemPrompt();
  const userMessage = buildSessionLogMessage(session);

  const rawResponse = await callClaude(systemPrompt, userMessage);

  // ── 3. Parse and validate Claude's response ──────────────────────────────
  const claudePayload = parseClaudeReport(rawResponse);

  // ── 4. Assemble the final report ─────────────────────────────────────────
  const report: FinalReport = {
    readinessScore,
    categoryLabel,
    skillBreakdown: claudePayload.skillBreakdown,
    strengths: claudePayload.strengths,
    weaknesses: claudePayload.weaknesses,
    improvementSuggestions: claudePayload.improvementSuggestions,
    hiringVerdict,
    earlyTermination,
  };

  return report;
}
