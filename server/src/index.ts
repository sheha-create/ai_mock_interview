import dotenv from 'dotenv';
import path from 'path';
// Load .env from workspace root (one level above server/)
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
import express from 'express';
import cors from 'cors';
import path from 'path';
import { setupRouter } from './routes/setup';
import { sessionRouter } from './routes/session';

const app = express();
const PORT = process.env.PORT ?? 3000;
const isProd = process.env.NODE_ENV === 'production';

// Middleware
// In development, allow requests from the Vite dev server (Requirement 10.1)
if (!isProd) {
  app.use(cors({ origin: 'http://localhost:5173' }));
}
app.use(express.json());

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// API Routes
app.use('/api/setup', setupRouter);
app.use('/api/session', sessionRouter);

// In production, serve the Vite-built React app from client/dist (Requirement 10.5)
if (isProd) {
  const clientDist = path.resolve(__dirname, '../../client/dist');

  // Serve static assets (JS, CSS, images, etc.)
  app.use(express.static(clientDist));

  // Catch-all: serve index.html for any non-API route so client-side routing works
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

export default app;
