import pdfParse from 'pdf-parse';
import { callClaude, ClaudeError } from './claudeClient';
import type { CandidateProfile } from './types';

// ─── System prompt ────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are a resume parser. Extract structured information from the provided resume text and return ONLY a valid JSON object — no markdown, no explanation, no code fences.

The JSON must conform exactly to this schema:
{
  "skills": string[],          // technical and soft skills mentioned
  "experienceYears": number,   // total years of professional experience (0 if unclear)
  "roles": string[],           // job titles / roles held
  "projects": string[],        // project names or brief descriptions
  "education": string[]        // degrees, institutions, certifications
}

Rules:
- Return ONLY the JSON object, nothing else.
- All array fields must be present (use empty arrays if no data found).
- "experienceYears" must be a non-negative number.
- Do not invent information not present in the resume.`;

// ─── Parser ───────────────────────────────────────────────────────────────────

/**
 * Parses a PDF resume buffer and returns a structured CandidateProfile.
 *
 * @param pdfBuffer - Raw PDF file contents.
 * @returns Extracted candidate profile.
 * @throws {Error} When PDF text extraction yields empty content.
 * @throws {ClaudeError} When the Claude API call fails or returns unparseable JSON.
 */
export async function parseResume(pdfBuffer: Buffer): Promise<CandidateProfile> {
  // Step 1: Extract text from PDF
  let resumeText: string;
  try {
    const parsed = await pdfParse(pdfBuffer);
    resumeText = parsed.text.trim();
  } catch (err) {
    throw new Error(
      `Could not extract text from resume: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  if (!resumeText) {
    throw new Error('Could not extract text from resume');
  }

  // Step 2: Ask Claude to extract structured profile
  let rawResponse: string;
  try {
    rawResponse = await callClaude(SYSTEM_PROMPT, resumeText);
  } catch (err) {
    if (err instanceof ClaudeError) throw err;
    throw new ClaudeError(
      `Resume parsing failed: ${err instanceof Error ? err.message : String(err)}`,
      err,
    );
  }

  const trimmed = (rawResponse ?? '').trim();
  if (!trimmed) {
    throw new ClaudeError('Claude returned empty content for resume parsing');
  }

  // Step 3: Parse and validate JSON
  let profile: unknown;
  try {
    profile = JSON.parse(trimmed);
  } catch {
    throw new ClaudeError(
      `Claude returned unparseable JSON for resume: ${trimmed.slice(0, 200)}`,
    );
  }

  return validateCandidateProfile(profile);
}

// ─── Validation ───────────────────────────────────────────────────────────────

function validateCandidateProfile(raw: unknown): CandidateProfile {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new ClaudeError('Claude response is not a JSON object');
  }

  const obj = raw as Record<string, unknown>;

  const skills = ensureStringArray(obj['skills'], 'skills');
  const experienceYears = ensureNonNegativeNumber(obj['experienceYears'], 'experienceYears');
  const roles = ensureStringArray(obj['roles'], 'roles');
  const projects = ensureStringArray(obj['projects'], 'projects');
  const education = ensureStringArray(obj['education'], 'education');

  return { skills, experienceYears, roles, projects, education };
}

function ensureStringArray(value: unknown, field: string): string[] {
  if (!Array.isArray(value)) {
    throw new ClaudeError(`CandidateProfile field "${field}" must be an array, got ${typeof value}`);
  }
  return value.map((item, i) => {
    if (typeof item !== 'string') {
      throw new ClaudeError(
        `CandidateProfile field "${field}[${i}]" must be a string, got ${typeof item}`,
      );
    }
    return item;
  });
}

function ensureNonNegativeNumber(value: unknown, field: string): number {
  if (typeof value !== 'number' || !isFinite(value) || value < 0) {
    throw new ClaudeError(
      `CandidateProfile field "${field}" must be a non-negative number, got ${JSON.stringify(value)}`,
    );
  }
  return value;
}
