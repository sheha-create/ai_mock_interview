jest.mock('./claudeClient', () => ({
  callClaude: jest.fn(),
  ClaudeError: class ClaudeError extends Error {
    constructor(message: string, public readonly cause?: unknown) {
      super(message);
      this.name = 'ClaudeError';
    }
  },
}));

import { analyzeJD } from './jdAnalyzer';
import { ClaudeError } from './claudeClient';
import { callClaude } from './claudeClient';
import type { CandidateProfile } from './types';

const mockCallClaude = callClaude as jest.MockedFunction<typeof callClaude>;

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const SAMPLE_PROFILE: CandidateProfile = {
  skills: ['TypeScript', 'Node.js', 'React', 'PostgreSQL'],
  experienceYears: 4,
  roles: ['Software Engineer'],
  projects: ['E-commerce platform'],
  education: ['B.Sc. Computer Science'],
};

const SAMPLE_JD = `
We are looking for a Senior Software Engineer to join our team.
Responsibilities include designing scalable backend systems, writing clean TypeScript code,
and collaborating with cross-functional teams.
`;

const VALID_DOMAIN_WEIGHTS_JSON = JSON.stringify({
  domains: [
    { name: 'System Design', weight: 0.35 },
    { name: 'Backend', weight: 0.30 },
    { name: 'Behavioral', weight: 0.20 },
    { name: 'Domain Knowledge', weight: 0.15 },
  ],
  questionTypeProportions: {
    technical: 0.50,
    conceptual: 0.20,
    behavioral: 0.20,
    scenarioBased: 0.10,
  },
  roleTitle: 'Senior Software Engineer',
  seniorityLevel: 'Senior',
});

describe('analyzeJD', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ─── Happy path ────────────────────────────────────────────────────────────

  it('returns a valid DomainWeights when Claude response is well-formed', async () => {
    mockCallClaude.mockResolvedValue(VALID_DOMAIN_WEIGHTS_JSON);

    const result = await analyzeJD(SAMPLE_JD, SAMPLE_PROFILE);

    expect(result.domains).toHaveLength(4);
    expect(result.domains[0]).toEqual({ name: 'System Design', weight: 0.35 });
    expect(result.roleTitle).toBe('Senior Software Engineer');
    expect(result.seniorityLevel).toBe('Senior');
  });

  it('domain weights sum to approximately 1.0', async () => {
    mockCallClaude.mockResolvedValue(VALID_DOMAIN_WEIGHTS_JSON);

    const result = await analyzeJD(SAMPLE_JD, SAMPLE_PROFILE);

    const sum = result.domains.reduce((acc, d) => acc + d.weight, 0);
    expect(Math.abs(sum - 1.0)).toBeLessThanOrEqual(0.01);
  });

  it('questionTypeProportions sum to approximately 1.0', async () => {
    mockCallClaude.mockResolvedValue(VALID_DOMAIN_WEIGHTS_JSON);

    const result = await analyzeJD(SAMPLE_JD, SAMPLE_PROFILE);

    const { technical, conceptual, behavioral, scenarioBased } = result.questionTypeProportions;
    const sum = technical + conceptual + behavioral + scenarioBased;
    expect(Math.abs(sum - 1.0)).toBeLessThanOrEqual(0.01);
  });

  it('passes a user message containing the JD text and candidate profile to callClaude', async () => {
    mockCallClaude.mockResolvedValue(VALID_DOMAIN_WEIGHTS_JSON);

    await analyzeJD(SAMPLE_JD, SAMPLE_PROFILE);

    expect(mockCallClaude).toHaveBeenCalledWith(
      expect.any(String),
      expect.stringContaining('TypeScript'),
    );
    expect(mockCallClaude).toHaveBeenCalledWith(
      expect.any(String),
      expect.stringContaining('Senior Software Engineer'),
    );
  });

  it('accepts domain weights that sum to exactly 1.0 within tolerance (e.g. 0.999)', async () => {
    const nearlyOne = JSON.stringify({
      domains: [
        { name: 'Backend', weight: 0.500 },
        { name: 'Behavioral', weight: 0.499 },
      ],
      questionTypeProportions: { technical: 0.5, conceptual: 0.2, behavioral: 0.2, scenarioBased: 0.1 },
      roleTitle: 'Engineer',
      seniorityLevel: 'Mid',
    });
    mockCallClaude.mockResolvedValue(nearlyOne);

    const result = await analyzeJD(SAMPLE_JD, SAMPLE_PROFILE);
    expect(result.domains).toHaveLength(2);
  });

  // ─── Claude response errors ────────────────────────────────────────────────

  it('throws ClaudeError when Claude returns empty content', async () => {
    mockCallClaude.mockResolvedValue('');

    await expect(analyzeJD(SAMPLE_JD, SAMPLE_PROFILE)).rejects.toThrow(ClaudeError);
    await expect(analyzeJD(SAMPLE_JD, SAMPLE_PROFILE)).rejects.toThrow(
      'Claude returned empty content for JD analysis',
    );
  });

  it('throws ClaudeError when Claude returns invalid JSON', async () => {
    mockCallClaude.mockResolvedValue('not valid json {{{');

    await expect(analyzeJD(SAMPLE_JD, SAMPLE_PROFILE)).rejects.toThrow(ClaudeError);
    await expect(analyzeJD(SAMPLE_JD, SAMPLE_PROFILE)).rejects.toThrow(
      'Claude returned unparseable JSON for JD analysis',
    );
  });

  it('re-throws ClaudeError from callClaude directly', async () => {
    const claudeErr = new ClaudeError('API timeout');
    mockCallClaude.mockRejectedValue(claudeErr);

    await expect(analyzeJD(SAMPLE_JD, SAMPLE_PROFILE)).rejects.toThrow(claudeErr);
  });

  // ─── Domain weight validation ──────────────────────────────────────────────

  it('throws when domain weights sum to more than 1.0 + tolerance', async () => {
    const badWeights = JSON.stringify({
      domains: [
        { name: 'Backend', weight: 0.7 },
        { name: 'Behavioral', weight: 0.5 }, // sum = 1.2
      ],
      questionTypeProportions: { technical: 0.5, conceptual: 0.2, behavioral: 0.2, scenarioBased: 0.1 },
      roleTitle: 'Engineer',
      seniorityLevel: 'Mid',
    });
    mockCallClaude.mockResolvedValue(badWeights);

    await expect(analyzeJD(SAMPLE_JD, SAMPLE_PROFILE)).rejects.toThrow(
      /sum to approximately 1\.0/,
    );
  });

  it('throws when domain weights sum to less than 1.0 - tolerance', async () => {
    const badWeights = JSON.stringify({
      domains: [
        { name: 'Backend', weight: 0.3 },
        { name: 'Behavioral', weight: 0.3 }, // sum = 0.6
      ],
      questionTypeProportions: { technical: 0.5, conceptual: 0.2, behavioral: 0.2, scenarioBased: 0.1 },
      roleTitle: 'Engineer',
      seniorityLevel: 'Mid',
    });
    mockCallClaude.mockResolvedValue(badWeights);

    await expect(analyzeJD(SAMPLE_JD, SAMPLE_PROFILE)).rejects.toThrow(
      /sum to approximately 1\.0/,
    );
  });

  it('throws ClaudeError when a domain weight is negative', async () => {
    const badWeights = JSON.stringify({
      domains: [
        { name: 'Backend', weight: -0.1 },
        { name: 'Behavioral', weight: 1.1 },
      ],
      questionTypeProportions: { technical: 0.5, conceptual: 0.2, behavioral: 0.2, scenarioBased: 0.1 },
      roleTitle: 'Engineer',
      seniorityLevel: 'Mid',
    });
    mockCallClaude.mockResolvedValue(badWeights);

    await expect(analyzeJD(SAMPLE_JD, SAMPLE_PROFILE)).rejects.toThrow(ClaudeError);
    await expect(analyzeJD(SAMPLE_JD, SAMPLE_PROFILE)).rejects.toThrow(
      /non-negative number/,
    );
  });

  it('throws ClaudeError when domains array is empty', async () => {
    const badWeights = JSON.stringify({
      domains: [],
      questionTypeProportions: { technical: 0.5, conceptual: 0.2, behavioral: 0.2, scenarioBased: 0.1 },
      roleTitle: 'Engineer',
      seniorityLevel: 'Mid',
    });
    mockCallClaude.mockResolvedValue(badWeights);

    await expect(analyzeJD(SAMPLE_JD, SAMPLE_PROFILE)).rejects.toThrow(ClaudeError);
    await expect(analyzeJD(SAMPLE_JD, SAMPLE_PROFILE)).rejects.toThrow(
      /non-empty array/,
    );
  });

  it('throws ClaudeError when domains is not an array', async () => {
    const badWeights = JSON.stringify({
      domains: 'not-an-array',
      questionTypeProportions: { technical: 0.5, conceptual: 0.2, behavioral: 0.2, scenarioBased: 0.1 },
      roleTitle: 'Engineer',
      seniorityLevel: 'Mid',
    });
    mockCallClaude.mockResolvedValue(badWeights);

    await expect(analyzeJD(SAMPLE_JD, SAMPLE_PROFILE)).rejects.toThrow(ClaudeError);
  });

  // ─── Schema validation ─────────────────────────────────────────────────────

  it('throws ClaudeError when roleTitle is missing', async () => {
    const bad = JSON.stringify({
      domains: [{ name: 'Backend', weight: 1.0 }],
      questionTypeProportions: { technical: 0.5, conceptual: 0.2, behavioral: 0.2, scenarioBased: 0.1 },
      seniorityLevel: 'Mid',
    });
    mockCallClaude.mockResolvedValue(bad);

    await expect(analyzeJD(SAMPLE_JD, SAMPLE_PROFILE)).rejects.toThrow(ClaudeError);
    await expect(analyzeJD(SAMPLE_JD, SAMPLE_PROFILE)).rejects.toThrow(/roleTitle/);
  });

  it('throws ClaudeError when seniorityLevel is an empty string', async () => {
    const bad = JSON.stringify({
      domains: [{ name: 'Backend', weight: 1.0 }],
      questionTypeProportions: { technical: 0.5, conceptual: 0.2, behavioral: 0.2, scenarioBased: 0.1 },
      roleTitle: 'Engineer',
      seniorityLevel: '',
    });
    mockCallClaude.mockResolvedValue(bad);

    await expect(analyzeJD(SAMPLE_JD, SAMPLE_PROFILE)).rejects.toThrow(ClaudeError);
    await expect(analyzeJD(SAMPLE_JD, SAMPLE_PROFILE)).rejects.toThrow(/seniorityLevel/);
  });

  it('throws ClaudeError when Claude returns a JSON array instead of object', async () => {
    mockCallClaude.mockResolvedValue(JSON.stringify([1, 2, 3]));

    await expect(analyzeJD(SAMPLE_JD, SAMPLE_PROFILE)).rejects.toThrow(ClaudeError);
  });

  it('throws when questionTypeProportions do not sum to ~1.0', async () => {
    const bad = JSON.stringify({
      domains: [{ name: 'Backend', weight: 1.0 }],
      questionTypeProportions: { technical: 0.1, conceptual: 0.1, behavioral: 0.1, scenarioBased: 0.1 }, // sum = 0.4
      roleTitle: 'Engineer',
      seniorityLevel: 'Mid',
    });
    mockCallClaude.mockResolvedValue(bad);

    await expect(analyzeJD(SAMPLE_JD, SAMPLE_PROFILE)).rejects.toThrow(
      /sum to approximately 1\.0/,
    );
  });
});
