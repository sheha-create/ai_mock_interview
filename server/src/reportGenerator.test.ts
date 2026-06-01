jest.mock('./claudeClient', () => ({
  callClaude: jest.fn(),
  ClaudeError: class ClaudeError extends Error {
    constructor(message: string, public readonly cause?: unknown) {
      super(message);
      this.name = 'ClaudeError';
    }
  },
}));

import { generateReport } from './reportGenerator';
import { ClaudeError } from './claudeClient';
import { callClaude } from './claudeClient';
import type { SessionEntry, AnswerRecord } from './types';

const mockCallClaude = callClaude as jest.MockedFunction<typeof callClaude>;

// ─── Fixtures ─────────────────────────────────────────────────────────────────

function makeAnswerRecord(
  questionId: string,
  finalScore: number,
  submittedLate = false,
): AnswerRecord {
  const rawTotal = submittedLate ? finalScore / 0.8 : finalScore;
  return {
    questionId,
    answerText: `Answer for ${questionId}`,
    submittedLate,
    scoreBreakdown: {
      accuracy: 3,
      clarity: 2,
      depth: 2,
      relevance: 2,
      timeEfficiency: 1,
      rawTotal,
      penaltyApplied: submittedLate,
      finalScore,
    },
  };
}

const BASE_SESSION: SessionEntry = {
  id: 'session-001',
  candidateProfile: {
    skills: ['TypeScript', 'Node.js'],
    experienceYears: 3,
    roles: ['Software Engineer'],
    projects: ['API platform'],
    education: ['B.Sc. CS'],
  },
  domainWeights: {
    domains: [
      { name: 'System Design', weight: 0.5 },
      { name: 'Behavioral', weight: 0.5 },
    ],
    questionTypeProportions: {
      technical: 0.5,
      conceptual: 0.2,
      behavioral: 0.2,
      scenarioBased: 0.1,
    },
    roleTitle: 'Software Engineer',
    seniorityLevel: 'Mid',
  },
  questions: [
    {
      id: 'q1',
      text: 'Explain REST vs GraphQL',
      domain: 'System Design',
      difficulty: 'easy',
      type: 'conceptual',
      timeLimitSeconds: 90,
    },
    {
      id: 'q2',
      text: 'Tell me about a conflict at work',
      domain: 'Behavioral',
      difficulty: 'easy',
      type: 'behavioral',
      timeLimitSeconds: 90,
    },
    {
      id: 'q3',
      text: 'Design a URL shortener',
      domain: 'System Design',
      difficulty: 'medium',
      type: 'scenario-based',
      timeLimitSeconds: 120,
    },
  ],
  answers: [
    makeAnswerRecord('q1', 8),
    makeAnswerRecord('q2', 6),
    makeAnswerRecord('q3', 7),
  ],
  currentQuestionIndex: 3,
  currentDifficulty: 'medium',
  status: 'completed',
  createdAt: new Date('2024-01-01T10:00:00Z'),
};

const VALID_CLAUDE_PAYLOAD = JSON.stringify({
  skillBreakdown: [
    { domain: 'System Design', averageScore: 7.5 },
    { domain: 'Behavioral', averageScore: 6.0 },
  ],
  strengths: [
    { area: 'System Design', example: 'Candidate clearly explained REST vs GraphQL trade-offs.' },
    { area: 'Communication', example: 'Answers were well-structured and concise.' },
    { area: 'Problem Solving', example: 'Demonstrated systematic approach to URL shortener design.' },
  ],
  weaknesses: [
    { area: 'Conflict Resolution', example: 'Answer lacked specific outcome details.' },
    { area: 'Depth', example: 'Could have elaborated more on scalability.' },
    { area: 'Examples', example: 'Behavioral answers were somewhat generic.' },
  ],
  improvementSuggestions: [
    { area: 'Conflict Resolution', suggestion: 'Use the STAR method to structure behavioral answers.' },
    { area: 'Depth', suggestion: 'Practice explaining scalability trade-offs in system design.' },
    { area: 'Examples', suggestion: 'Prepare 3–5 specific work stories before interviews.' },
  ],
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('generateReport', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ─── Happy path ────────────────────────────────────────────────────────────

  it('returns a FinalReport with all required fields', async () => {
    mockCallClaude.mockResolvedValue(VALID_CLAUDE_PAYLOAD);

    const report = await generateReport(BASE_SESSION);

    expect(report).toHaveProperty('readinessScore');
    expect(report).toHaveProperty('categoryLabel');
    expect(report).toHaveProperty('skillBreakdown');
    expect(report).toHaveProperty('strengths');
    expect(report).toHaveProperty('weaknesses');
    expect(report).toHaveProperty('improvementSuggestions');
    expect(report).toHaveProperty('hiringVerdict');
    expect(report).toHaveProperty('earlyTermination');
  });

  it('computes readinessScore locally from session answers, not from Claude', async () => {
    mockCallClaude.mockResolvedValue(VALID_CLAUDE_PAYLOAD);

    const report = await generateReport(BASE_SESSION);

    // (8 + 6 + 7) / (3 * 10) * 100 = 21/30 * 100 = 70
    expect(report.readinessScore).toBeCloseTo(70, 5);
  });

  it('assigns categoryLabel locally — 70 → "Average"', async () => {
    mockCallClaude.mockResolvedValue(VALID_CLAUDE_PAYLOAD);

    const report = await generateReport(BASE_SESSION);

    expect(report.categoryLabel).toBe('Average');
  });

  it('assigns hiringVerdict locally — 70 → "Borderline"', async () => {
    mockCallClaude.mockResolvedValue(VALID_CLAUDE_PAYLOAD);

    const report = await generateReport(BASE_SESSION);

    expect(report.hiringVerdict).toBe('Borderline');
  });

  it('sets earlyTermination = false for a normally completed session', async () => {
    mockCallClaude.mockResolvedValue(VALID_CLAUDE_PAYLOAD);

    const report = await generateReport(BASE_SESSION);

    expect(report.earlyTermination).toBe(false);
  });

  it('sets earlyTermination = true for a terminated_early session', async () => {
    mockCallClaude.mockResolvedValue(VALID_CLAUDE_PAYLOAD);

    const earlySession: SessionEntry = { ...BASE_SESSION, status: 'terminated_early' };
    const report = await generateReport(earlySession);

    expect(report.earlyTermination).toBe(true);
  });

  it('uses skillBreakdown, strengths, weaknesses, and improvementSuggestions from Claude', async () => {
    mockCallClaude.mockResolvedValue(VALID_CLAUDE_PAYLOAD);

    const report = await generateReport(BASE_SESSION);

    expect(report.skillBreakdown).toHaveLength(2);
    expect(report.skillBreakdown[0]).toEqual({ domain: 'System Design', averageScore: 7.5 });
    expect(report.strengths).toHaveLength(3);
    expect(report.weaknesses).toHaveLength(3);
    expect(report.improvementSuggestions).toHaveLength(3);
  });

  it('passes the session log to callClaude as the user message', async () => {
    mockCallClaude.mockResolvedValue(VALID_CLAUDE_PAYLOAD);

    await generateReport(BASE_SESSION);

    expect(mockCallClaude).toHaveBeenCalledTimes(1);
    const [, userMessage] = mockCallClaude.mock.calls[0];
    expect(userMessage).toContain('session-001');
    expect(userMessage).toContain('System Design');
    expect(userMessage).toContain('Behavioral');
  });

  // ─── Score thresholds ──────────────────────────────────────────────────────

  it('assigns "Strong" / "Ready" when readinessScore >= 75', async () => {
    mockCallClaude.mockResolvedValue(VALID_CLAUDE_PAYLOAD);

    // All scores = 8 → readiness = 80
    const highSession: SessionEntry = {
      ...BASE_SESSION,
      answers: [makeAnswerRecord('q1', 8), makeAnswerRecord('q2', 8), makeAnswerRecord('q3', 8)],
    };

    const report = await generateReport(highSession);

    expect(report.readinessScore).toBeCloseTo(80, 5);
    expect(report.categoryLabel).toBe('Strong');
    expect(report.hiringVerdict).toBe('Ready');
  });

  it('assigns "Needs Improvement" / "Not Ready" when readinessScore < 50', async () => {
    mockCallClaude.mockResolvedValue(VALID_CLAUDE_PAYLOAD);

    // All scores = 4 → readiness = 40
    const lowSession: SessionEntry = {
      ...BASE_SESSION,
      answers: [makeAnswerRecord('q1', 4), makeAnswerRecord('q2', 4), makeAnswerRecord('q3', 4)],
    };

    const report = await generateReport(lowSession);

    expect(report.readinessScore).toBeCloseTo(40, 5);
    expect(report.categoryLabel).toBe('Needs Improvement');
    expect(report.hiringVerdict).toBe('Not Ready');
  });

  // ─── Claude response errors ────────────────────────────────────────────────

  it('throws ClaudeError when callClaude rejects', async () => {
    const claudeErr = new ClaudeError('API timeout');
    mockCallClaude.mockRejectedValue(claudeErr);

    await expect(generateReport(BASE_SESSION)).rejects.toThrow(ClaudeError);
    await expect(generateReport(BASE_SESSION)).rejects.toThrow('API timeout');
  });

  it('throws ClaudeError when Claude returns invalid JSON', async () => {
    mockCallClaude.mockResolvedValue('not valid json {{{');

    await expect(generateReport(BASE_SESSION)).rejects.toThrow(ClaudeError);
    await expect(generateReport(BASE_SESSION)).rejects.toThrow(/invalid JSON/i);
  });

  it('throws ClaudeError when skillBreakdown is missing from Claude response', async () => {
    const bad = JSON.stringify({
      strengths: [],
      weaknesses: [],
      improvementSuggestions: [],
    });
    mockCallClaude.mockResolvedValue(bad);

    await expect(generateReport(BASE_SESSION)).rejects.toThrow(ClaudeError);
    await expect(generateReport(BASE_SESSION)).rejects.toThrow(/skillBreakdown/);
  });

  it('throws ClaudeError when strengths is missing from Claude response', async () => {
    const bad = JSON.stringify({
      skillBreakdown: [],
      weaknesses: [],
      improvementSuggestions: [],
    });
    mockCallClaude.mockResolvedValue(bad);

    await expect(generateReport(BASE_SESSION)).rejects.toThrow(ClaudeError);
    await expect(generateReport(BASE_SESSION)).rejects.toThrow(/strengths/);
  });

  it('throws ClaudeError when weaknesses is missing from Claude response', async () => {
    const bad = JSON.stringify({
      skillBreakdown: [],
      strengths: [],
      improvementSuggestions: [],
    });
    mockCallClaude.mockResolvedValue(bad);

    await expect(generateReport(BASE_SESSION)).rejects.toThrow(ClaudeError);
    await expect(generateReport(BASE_SESSION)).rejects.toThrow(/weaknesses/);
  });

  it('throws ClaudeError when improvementSuggestions is missing from Claude response', async () => {
    const bad = JSON.stringify({
      skillBreakdown: [],
      strengths: [],
      weaknesses: [],
    });
    mockCallClaude.mockResolvedValue(bad);

    await expect(generateReport(BASE_SESSION)).rejects.toThrow(ClaudeError);
    await expect(generateReport(BASE_SESSION)).rejects.toThrow(/improvementSuggestions/);
  });

  it('handles Claude response wrapped in markdown code fences', async () => {
    const fenced = '```json\n' + VALID_CLAUDE_PAYLOAD + '\n```';
    mockCallClaude.mockResolvedValue(fenced);

    const report = await generateReport(BASE_SESSION);

    expect(report.skillBreakdown).toHaveLength(2);
  });

  // ─── Edge cases ────────────────────────────────────────────────────────────

  it('returns readinessScore = 0 for a session with no answers', async () => {
    mockCallClaude.mockResolvedValue(VALID_CLAUDE_PAYLOAD);

    const emptySession: SessionEntry = { ...BASE_SESSION, answers: [] };
    const report = await generateReport(emptySession);

    expect(report.readinessScore).toBe(0);
    expect(report.categoryLabel).toBe('Needs Improvement');
    expect(report.hiringVerdict).toBe('Not Ready');
  });
});
