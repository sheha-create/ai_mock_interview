import { AnswerRecord, FinalReport } from './types';

/**
 * Computes the Overall Interview Readiness Score from a list of answer records.
 *
 * Formula (Requirement 7.1):
 *   readinessScore = (sum of finalScores / (count * 10)) * 100
 *
 * Result is clamped to [0, 100].
 *
 * Returns 0 for an empty answers array.
 */
export function computeReadinessScore(answers: AnswerRecord[]): number {
  if (answers.length === 0) return 0;

  const sum = answers.reduce((acc, a) => acc + a.scoreBreakdown.finalScore, 0);
  const raw = (sum / (answers.length * 10)) * 100;

  // Clamp to [0, 100]
  return Math.min(100, Math.max(0, raw));
}

/**
 * Assigns a category label based on the readiness score.
 *
 * Thresholds (Requirement 7.2):
 *   ≥ 75  → "Strong"
 *   50–74 → "Average"
 *   < 50  → "Needs Improvement"
 */
export function assignCategoryLabel(score: number): FinalReport['categoryLabel'] {
  if (score >= 75) return 'Strong';
  if (score >= 50) return 'Average';
  return 'Needs Improvement';
}

/**
 * Assigns a hiring verdict based on the readiness score.
 *
 * Thresholds (Requirement 7.6):
 *   ≥ 75  → "Ready"
 *   50–74 → "Borderline"
 *   < 50  → "Not Ready"
 */
export function assignHiringVerdict(score: number): FinalReport['hiringVerdict'] {
  if (score >= 75) return 'Ready';
  if (score >= 50) return 'Borderline';
  return 'Not Ready';
}
