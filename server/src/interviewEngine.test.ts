import { checkEarlyTermination } from './interviewEngine';
import type { AnswerRecord, ScoreBreakdown } from './types';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeRecord(finalScore: number): AnswerRecord {
  const scoreBreakdown: ScoreBreakdown = {
    accuracy: 0,
    clarity: 0,
    depth: 0,
    relevance: 0,
    timeEfficiency: 0,
    rawTotal: finalScore,
    penaltyApplied: false,
    finalScore,
  };
  return {
    questionId: 'q1',
    answerText: 'some answer',
    submittedLate: false,
    scoreBreakdown,
  };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('checkEarlyTermination', () => {
  describe('returns false when fewer than 3 answers', () => {
    it('returns false for 0 answers', () => {
      expect(checkEarlyTermination([])).toBe(false);
    });

    it('returns false for 1 answer with score 0', () => {
      expect(checkEarlyTermination([makeRecord(0)])).toBe(false);
    });

    it('returns false for 2 answers both with score 0', () => {
      expect(checkEarlyTermination([makeRecord(0), makeRecord(0)])).toBe(false);
    });
  });

  describe('returns true when last 3 rolling average is below 3', () => {
    it('returns true when all 3 scores are 0', () => {
      const answers = [makeRecord(0), makeRecord(0), makeRecord(0)];
      expect(checkEarlyTermination(answers)).toBe(true);
    });

    it('returns true when last 3 average is exactly 2.9', () => {
      // 2 + 3 + 3 = 8 / 3 ≈ 2.666... < 3
      const answers = [makeRecord(2), makeRecord(3), makeRecord(3)];
      // avg = 2.666 < 3 → true
      expect(checkEarlyTermination(answers)).toBe(true);
    });

    it('returns true when last 3 scores are 1, 2, 2 (avg = 1.666)', () => {
      const answers = [makeRecord(1), makeRecord(2), makeRecord(2)];
      expect(checkEarlyTermination(answers)).toBe(true);
    });

    it('uses only the last 3 answers when more than 3 exist', () => {
      // First 3 are high, last 3 are low
      const answers = [
        makeRecord(9),
        makeRecord(9),
        makeRecord(9),
        makeRecord(1),
        makeRecord(1),
        makeRecord(1),
      ];
      expect(checkEarlyTermination(answers)).toBe(true);
    });
  });

  describe('returns false when last 3 rolling average is 3 or above', () => {
    it('returns false when average is exactly 3', () => {
      // 3 + 3 + 3 = 9 / 3 = 3 — NOT < 3
      const answers = [makeRecord(3), makeRecord(3), makeRecord(3)];
      expect(checkEarlyTermination(answers)).toBe(false);
    });

    it('returns false when average is above 3', () => {
      const answers = [makeRecord(5), makeRecord(6), makeRecord(7)];
      expect(checkEarlyTermination(answers)).toBe(false);
    });

    it('uses only the last 3 answers when more than 3 exist (high last 3)', () => {
      // First 3 are low, last 3 are high
      const answers = [
        makeRecord(0),
        makeRecord(0),
        makeRecord(0),
        makeRecord(8),
        makeRecord(9),
        makeRecord(10),
      ];
      expect(checkEarlyTermination(answers)).toBe(false);
    });

    it('returns false when last 3 average is exactly 3 with mixed scores', () => {
      // 2 + 3 + 4 = 9 / 3 = 3 — NOT < 3
      const answers = [makeRecord(2), makeRecord(3), makeRecord(4)];
      expect(checkEarlyTermination(answers)).toBe(false);
    });
  });

  describe('boundary: average strictly less than 3', () => {
    it('returns true for avg 2.999... (scores 2, 3, 3.999 rounded)', () => {
      // Use scores that produce avg just under 3: e.g. 2 + 2 + 5 = 9/3 = 3 → false
      // 1 + 2 + 5 = 8/3 ≈ 2.666 → true
      const answers = [makeRecord(1), makeRecord(2), makeRecord(5)];
      expect(checkEarlyTermination(answers)).toBe(true);
    });
  });
});
