import { AnswerRecord } from './types';

/**
 * Checks whether the interview session should be terminated early.
 *
 * Early termination triggers when:
 * - At least 3 answers have been recorded, AND
 * - The rolling average of the last 3 `finalScore` values is strictly less than 3
 *
 * Requirements: 6.1
 */
export function checkEarlyTermination(answers: AnswerRecord[]): boolean {
  if (answers.length < 3) {
    return false;
  }

  const last3 = answers.slice(-3);
  const rollingAvg = last3.reduce((sum, record) => sum + record.scoreBreakdown.finalScore, 0) / 3;

  return rollingAvg < 3;
}
