import { Difficulty } from './types';

/**
 * Time limits (in seconds) for each difficulty level.
 * Requirements: 3.1, 3.2, 3.3
 */
export const TIME_LIMITS: Record<Difficulty, number> = {
  easy: 90,
  medium: 120,
  hard: 150,
};

/**
 * Transitions difficulty based on the final score of the last answered question.
 *
 * Rules (Requirements 4.1, 4.2, 4.3, 4.5):
 *   - finalScore >= 7  → increase by one level (easy→medium, medium→hard, hard→hard)
 *   - finalScore < 5   → decrease by one level (hard→medium, medium→easy, easy→easy)
 *   - finalScore 5–6   → hold current difficulty
 *
 * Difficulty is always clamped to the valid set: easy | medium | hard.
 */
export function nextDifficulty(current: Difficulty, finalScore: number): Difficulty {
  if (finalScore >= 7) {
    // Increase difficulty, clamped at hard
    if (current === 'easy') return 'medium';
    if (current === 'medium') return 'hard';
    return 'hard'; // already at hard
  }

  if (finalScore < 5) {
    // Decrease difficulty, clamped at easy
    if (current === 'hard') return 'medium';
    if (current === 'medium') return 'easy';
    return 'easy'; // already at easy
  }

  // Score 5–6: hold
  return current;
}
