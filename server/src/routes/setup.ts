import { Router, Request, Response } from 'express';
import multer, { FileFilterCallback } from 'multer';
import { parseResume } from '../resumeParser';
import { analyzeJD } from '../jdAnalyzer';
import { generateQuestions } from '../questionGenerator';
import { create } from '../sessionStore';
import { ClaudeError } from '../claudeClient';

// ─── Multer configuration ─────────────────────────────────────────────────────

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: (_req: Request, file: Express.Multer.File, cb: FileFilterCallback) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are accepted'));
    }
  },
});

// ─── Router ───────────────────────────────────────────────────────────────────

export const setupRouter = Router();

/**
 * POST /api/setup
 *
 * Accepts a multipart/form-data request with:
 *   - resume: PDF file (required, max 10 MB)
 *   - jobDescription: string (required)
 *
 * Returns: { sessionId: string, firstQuestion: Question }
 *
 * Error responses:
 *   400 — non-PDF file, file > 10 MB, or missing required fields
 *   422 — PDF text extraction yields empty content
 *   502 — Claude API error
 */
setupRouter.post(
  '/',
  (req: Request, res: Response, next) => {
    // Run multer; intercept its errors to return proper HTTP 400
    upload.single('resume')(req, res, (err) => {
      if (err) {
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
          res.status(400).json({ error: 'File exceeds the 10 MB size limit' });
          return;
        }
        // fileFilter rejection or other multer error
        res.status(400).json({ error: err.message ?? 'Invalid file upload' });
        return;
      }
      next();
    });
  },
  async (req: Request, res: Response): Promise<void> => {
    // Validate file presence
    if (!req.file) {
      res.status(400).json({ error: 'A PDF resume file is required' });
      return;
    }

    // Validate job description
    const jobDescription =
      typeof req.body?.jobDescription === 'string' ? req.body.jobDescription.trim() : '';
    if (!jobDescription) {
      res.status(400).json({ error: 'A job description is required' });
      return;
    }

    try {
      // Step 1: Parse resume
      const candidateProfile = await parseResume(req.file.buffer);

      // Step 2: Analyze job description
      const domainWeights = await analyzeJD(jobDescription, candidateProfile);

      // Step 3: Generate questions (10 questions — within the 8–12 range)
      const questions = await generateQuestions(candidateProfile, domainWeights, 10);

      // Step 4: Store session
      const session = create(candidateProfile, domainWeights, questions);

      // Step 5: Return sessionId and first question
      res.status(200).json({
        sessionId: session.id,
        firstQuestion: questions[0],
      });
    } catch (err) {
      // HTTP 422: empty PDF content
      if (
        err instanceof Error &&
        err.message.startsWith('Could not extract text from resume')
      ) {
        res.status(422).json({ error: err.message });
        return;
      }

      // HTTP 502: Claude API errors
      if (err instanceof ClaudeError) {
        res.status(502).json({ error: `AI service error: ${err.message}` });
        return;
      }

      // Unexpected errors — 500
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: `Internal server error: ${message}` });
    }
  },
);
