import { callClaude, ClaudeError } from './claudeClient';
import type { CandidateProfile, DomainWeights } from './types';

// ─── System prompt ────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are a job description analyzer. Given a job description and a candidate profile, identify the relevant interview question domains and their proportions, then return ONLY a valid JSON object — no markdown, no explanation, no code fences.

The JSON must conform exactly to this schema:
{
  "domains": Array<{ "name": string; "weight": number }>,
  "questionTypeProportions": {
    "technical": number,
    "conceptual": number,
    "behavioral": number,
    "scenarioBased": number
  },
  "roleTitle": string,
  "seniorityLevel": string
}

Rules:
- Return ONLY the JSON object, nothing else.
- "domains" must be a non-empty array of objects with "name" (string) and "weight" (number).
- All domain weights must be non-negative numbers.
- The domain weights must sum to exactly 1.0 (within ±0.01 tolerance).
- "questionTypeProportions" values must each be non-negative and sum to 1.0 (within ±0.01 tolerance).
- "roleTitle" and "seniorityLevel" must be non-empty strings.
- Derive domains from the skills and responsibilities in the job description, aligned with the candidate's profile.
- Typical domains include: DSA, System Design, Behavioral, Domain Knowledge, Frontend, Backend, DevOps, etc.`;

// ─── Analyzer ─────────────────────────────────────────────────────────────────

/**
 * Analyzes a job description against a candidate profile to produce domain
 * weights and question type proportions for the interview session.
 *
 * @param jdText  - Raw job description text.
 * @param profile - Parsed candidate profile from the resume.
 * @returns Structured domain weights and role metadata.
 * @throws {ClaudeError} When the Claude API call fails or returns invalid JSON.
 * @throws {Error} When domain weights are invalid (negative or don't sum to ~1.0).
 */
export async function analyzeJD(
  jdText: string,
  profile: CandidateProfile,
): Promise<DomainWeights> {
  const userMessage = buildUserMessage(jdText, profile);

  // Call Claude
  let rawResponse: string;
  try {
    rawResponse = await callClaude(SYSTEM_PROMPT, userMessage);
  } catch (err) {
    if (err instanceof ClaudeError) throw err;
    throw new ClaudeError(
      `JD analysis failed: ${err instanceof Error ? err.message : String(err)}`,
      err,
    );
  }

  const trimmed = (rawResponse ?? '').trim();
  if (!trimmed) {
    throw new ClaudeError('Claude returned empty content for JD analysis');
  }

  // Parse JSON
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new ClaudeError(
      `Claude returned unparseable JSON for JD analysis: ${trimmed.slice(0, 200)}`,
    );
  }

  return validateDomainWeights(parsed);
}

// ─── User message builder ─────────────────────────────────────────────────────

function buildUserMessage(jdText: string, profile: CandidateProfile): string {
  return `Job Description:
${jdText}

Candidate Profile:
- Skills: ${profile.skills.join(', ') || 'None listed'}
- Experience: ${profile.experienceYears} year(s)
- Roles: ${profile.roles.join(', ') || 'None listed'}
- Projects: ${profile.projects.join(', ') || 'None listed'}
- Education: ${profile.education.join(', ') || 'None listed'}`;
}

// ─── Validation ───────────────────────────────────────────────────────────────

const WEIGHT_SUM_TOLERANCE = 0.01;

function validateDomainWeights(raw: unknown): DomainWeights {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new ClaudeError('Claude response is not a JSON object');
  }

  const obj = raw as Record<string, unknown>;

  // Validate domains array
  if (!Array.isArray(obj['domains']) || obj['domains'].length === 0) {
    throw new ClaudeError(
      'DomainWeights field "domains" must be a non-empty array',
    );
  }

  const domains = obj['domains'].map((item: unknown, i: number) => {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      throw new ClaudeError(`domains[${i}] must be an object`);
    }
    const d = item as Record<string, unknown>;

    if (typeof d['name'] !== 'string' || d['name'].trim() === '') {
      throw new ClaudeError(`domains[${i}].name must be a non-empty string`);
    }
    if (typeof d['weight'] !== 'number' || !isFinite(d['weight']) || d['weight'] < 0) {
      throw new ClaudeError(
        `domains[${i}].weight must be a non-negative number, got ${JSON.stringify(d['weight'])}`,
      );
    }

    return { name: d['name'] as string, weight: d['weight'] as number };
  });

  // Validate domain weights sum to ~1.0
  const domainWeightSum = domains.reduce((sum, d) => sum + d.weight, 0);
  if (Math.abs(domainWeightSum - 1.0) > WEIGHT_SUM_TOLERANCE) {
    throw new Error(
      `Domain weights must sum to approximately 1.0 (±${WEIGHT_SUM_TOLERANCE}), got ${domainWeightSum.toFixed(4)}`,
    );
  }

  // Validate questionTypeProportions
  const qtp = obj['questionTypeProportions'];
  if (typeof qtp !== 'object' || qtp === null || Array.isArray(qtp)) {
    throw new ClaudeError(
      'DomainWeights field "questionTypeProportions" must be an object',
    );
  }

  const qtpObj = qtp as Record<string, unknown>;
  const technical = ensureNonNegativeNumber(qtpObj['technical'], 'questionTypeProportions.technical');
  const conceptual = ensureNonNegativeNumber(qtpObj['conceptual'], 'questionTypeProportions.conceptual');
  const behavioral = ensureNonNegativeNumber(qtpObj['behavioral'], 'questionTypeProportions.behavioral');
  const scenarioBased = ensureNonNegativeNumber(qtpObj['scenarioBased'], 'questionTypeProportions.scenarioBased');

  const qtpSum = technical + conceptual + behavioral + scenarioBased;
  if (Math.abs(qtpSum - 1.0) > WEIGHT_SUM_TOLERANCE) {
    throw new Error(
      `questionTypeProportions must sum to approximately 1.0 (±${WEIGHT_SUM_TOLERANCE}), got ${qtpSum.toFixed(4)}`,
    );
  }

  // Validate roleTitle and seniorityLevel
  if (typeof obj['roleTitle'] !== 'string' || obj['roleTitle'].trim() === '') {
    throw new ClaudeError('DomainWeights field "roleTitle" must be a non-empty string');
  }
  if (typeof obj['seniorityLevel'] !== 'string' || obj['seniorityLevel'].trim() === '') {
    throw new ClaudeError('DomainWeights field "seniorityLevel" must be a non-empty string');
  }

  return {
    domains,
    questionTypeProportions: { technical, conceptual, behavioral, scenarioBased },
    roleTitle: obj['roleTitle'] as string,
    seniorityLevel: obj['seniorityLevel'] as string,
  };
}

function ensureNonNegativeNumber(value: unknown, field: string): number {
  if (typeof value !== 'number' || !isFinite(value) || value < 0) {
    throw new ClaudeError(
      `DomainWeights field "${field}" must be a non-negative number, got ${JSON.stringify(value)}`,
    );
  }
  return value;
}
