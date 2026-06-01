// Mock pdf-parse BEFORE any imports that trigger its side-effectful initialization.
// pdf-parse reads a test PDF file at module load time; the factory prevents that.
jest.mock('pdf-parse', () => jest.fn());
jest.mock('./claudeClient', () => ({
  callClaude: jest.fn(),
  ClaudeError: class ClaudeError extends Error {
    constructor(message: string, public readonly cause?: unknown) {
      super(message);
      this.name = 'ClaudeError';
    }
  },
}));

import { parseResume } from './resumeParser';
import { ClaudeError } from './claudeClient';
import pdfParse from 'pdf-parse';
import { callClaude } from './claudeClient';

const mockPdfParse = pdfParse as jest.MockedFunction<typeof pdfParse>;
const mockCallClaude = callClaude as jest.MockedFunction<typeof callClaude>;

const VALID_PROFILE_JSON = JSON.stringify({
  skills: ['TypeScript', 'Node.js', 'React'],
  experienceYears: 5,
  roles: ['Software Engineer', 'Tech Lead'],
  projects: ['E-commerce platform', 'Internal dashboard'],
  education: ['B.Sc. Computer Science, MIT'],
});

const DUMMY_BUFFER = Buffer.from('dummy pdf content');

describe('parseResume', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Default: PDF extraction succeeds with non-empty text
    mockPdfParse.mockResolvedValue({ text: 'Resume text content' } as any);
  });

  // ─── Happy path ────────────────────────────────────────────────────────────

  it('returns a valid CandidateProfile when PDF and Claude response are well-formed', async () => {
    mockPdfParse.mockResolvedValue({ text: 'Resume text content' } as any);
    mockCallClaude.mockResolvedValue(VALID_PROFILE_JSON);

    const profile = await parseResume(DUMMY_BUFFER);

    expect(profile.skills).toEqual(['TypeScript', 'Node.js', 'React']);
    expect(profile.experienceYears).toBe(5);
    expect(profile.roles).toEqual(['Software Engineer', 'Tech Lead']);
    expect(profile.projects).toEqual(['E-commerce platform', 'Internal dashboard']);
    expect(profile.education).toEqual(['B.Sc. Computer Science, MIT']);
  });

  it('passes the extracted PDF text as the user message to callClaude', async () => {
    mockPdfParse.mockResolvedValue({ text: '  My resume text  ' } as any);
    mockCallClaude.mockResolvedValue(VALID_PROFILE_JSON);

    await parseResume(DUMMY_BUFFER);

    expect(mockCallClaude).toHaveBeenCalledWith(
      expect.any(String),
      'My resume text', // trimmed
    );
  });

  it('handles a profile with empty arrays gracefully', async () => {
    mockPdfParse.mockResolvedValue({ text: 'Minimal resume' } as any);
    mockCallClaude.mockResolvedValue(
      JSON.stringify({
        skills: [],
        experienceYears: 0,
        roles: [],
        projects: [],
        education: [],
      }),
    );

    const profile = await parseResume(DUMMY_BUFFER);

    expect(profile.skills).toEqual([]);
    expect(profile.experienceYears).toBe(0);
  });

  // ─── Empty PDF content ─────────────────────────────────────────────────────

  it('throws "Could not extract text from resume" when PDF text is empty', async () => {
    mockPdfParse.mockResolvedValue({ text: '' } as any);

    await expect(parseResume(DUMMY_BUFFER)).rejects.toThrow(
      'Could not extract text from resume',
    );
  });

  it('throws "Could not extract text from resume" when PDF text is only whitespace', async () => {
    mockPdfParse.mockResolvedValue({ text: '   \n\t  ' } as any);

    await expect(parseResume(DUMMY_BUFFER)).rejects.toThrow(
      'Could not extract text from resume',
    );
  });

  it('throws when pdf-parse itself throws', async () => {
    mockPdfParse.mockRejectedValue(new Error('Corrupt PDF'));

    await expect(parseResume(DUMMY_BUFFER)).rejects.toThrow(
      'Could not extract text from resume',
    );
  });

  // ─── Claude response errors ────────────────────────────────────────────────

  it('throws ClaudeError when Claude returns empty content', async () => {
    mockPdfParse.mockResolvedValue({ text: 'Resume text' } as any);
    mockCallClaude.mockResolvedValue('');

    await expect(parseResume(DUMMY_BUFFER)).rejects.toThrow(ClaudeError);
    await expect(parseResume(DUMMY_BUFFER)).rejects.toThrow(
      'Claude returned empty content for resume parsing',
    );
  });

  it('throws ClaudeError when Claude returns invalid JSON', async () => {
    mockPdfParse.mockResolvedValue({ text: 'Resume text' } as any);
    mockCallClaude.mockResolvedValue('not valid json {{{');

    await expect(parseResume(DUMMY_BUFFER)).rejects.toThrow(ClaudeError);
    await expect(parseResume(DUMMY_BUFFER)).rejects.toThrow(
      'Claude returned unparseable JSON for resume',
    );
  });

  it('re-throws ClaudeError from callClaude directly', async () => {
    mockPdfParse.mockResolvedValue({ text: 'Resume text' } as any);
    const claudeErr = new ClaudeError('API timeout');
    mockCallClaude.mockRejectedValue(claudeErr);

    await expect(parseResume(DUMMY_BUFFER)).rejects.toThrow(claudeErr);
  });

  // ─── Schema validation ─────────────────────────────────────────────────────

  it('throws ClaudeError when "skills" field is missing', async () => {
    mockPdfParse.mockResolvedValue({ text: 'Resume text' } as any);
    mockCallClaude.mockResolvedValue(
      JSON.stringify({ experienceYears: 3, roles: [], projects: [], education: [] }),
    );

    await expect(parseResume(DUMMY_BUFFER)).rejects.toThrow(ClaudeError);
  });

  it('throws ClaudeError when "experienceYears" is negative', async () => {
    mockPdfParse.mockResolvedValue({ text: 'Resume text' } as any);
    mockCallClaude.mockResolvedValue(
      JSON.stringify({
        skills: [],
        experienceYears: -1,
        roles: [],
        projects: [],
        education: [],
      }),
    );

    await expect(parseResume(DUMMY_BUFFER)).rejects.toThrow(ClaudeError);
  });

  it('throws ClaudeError when "experienceYears" is not a number', async () => {
    mockPdfParse.mockResolvedValue({ text: 'Resume text' } as any);
    mockCallClaude.mockResolvedValue(
      JSON.stringify({
        skills: [],
        experienceYears: '5 years',
        roles: [],
        projects: [],
        education: [],
      }),
    );

    await expect(parseResume(DUMMY_BUFFER)).rejects.toThrow(ClaudeError);
  });

  it('throws ClaudeError when Claude returns a JSON array instead of object', async () => {
    mockPdfParse.mockResolvedValue({ text: 'Resume text' } as any);
    mockCallClaude.mockResolvedValue(JSON.stringify([1, 2, 3]));

    await expect(parseResume(DUMMY_BUFFER)).rejects.toThrow(ClaudeError);
  });

  it('throws ClaudeError when a skills entry is not a string', async () => {
    mockPdfParse.mockResolvedValue({ text: 'Resume text' } as any);
    mockCallClaude.mockResolvedValue(
      JSON.stringify({
        skills: ['TypeScript', 42],
        experienceYears: 2,
        roles: [],
        projects: [],
        education: [],
      }),
    );

    await expect(parseResume(DUMMY_BUFFER)).rejects.toThrow(ClaudeError);
  });
});
