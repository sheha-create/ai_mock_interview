# AI-Powered Mock Interview Platform

Practice realistic, adaptive interviews tailored to your resume and a target job description. The system parses your resume, aligns it with the job description, conducts a timed adaptive interview, evaluates your answers with a structured AI rubric, and produces a detailed final report with a hiring readiness verdict.

---

## Demo

> 📹 **Demo video:** _placeholder — link will be added after recording_

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS |
| Backend | Node.js, Express, TypeScript |
| AI | Anthropic Claude (`claude-sonnet-4-20250514`) |
| Session storage | In-memory `Map` (no database) |

---

## Prerequisites

- Node.js 18 or later
- npm 9 or later
- An Anthropic API key

---

## Setup

### 1. Clone the repository

```bash
git clone <repo-url>
cd ai-mock-interview-platform
```

### 2. Install dependencies

```bash
npm install
```

This installs dependencies for both `server/` and `client/` workspaces.

### 3. Configure environment variables

```bash
cp .env.example .env
```

Open `.env` and set your Anthropic API key:

```
GROQ_API_KEY=
```

### 4. Run in development mode

Start the backend (port 3000):

```bash
npm run dev:server
```

Start the frontend (port 5173) in a separate terminal:

```bash
npm run dev:client
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

### 5. Build for production

```bash
npm run build
npm run start
```

The Express server will serve the compiled React app from `client/dist`.

---

## Project Structure

```
ai-mock-interview-platform/
├── client/                  # React + Vite frontend
│   ├── src/
│   │   ├── components/      # Reusable UI components
│   │   ├── pages/           # Page-level views
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── index.html
│   ├── tailwind.config.js
│   └── vite.config.ts
├── server/                  # Express backend
│   ├── src/
│   │   ├── routes/          # Express route handlers
│   │   ├── types.ts         # Shared TypeScript interfaces
│   │   ├── sessionStore.ts  # In-memory session store
│   │   ├── claudeClient.ts  # Anthropic SDK wrapper
│   │   ├── resumeParser.ts
│   │   ├── jdAnalyzer.ts
│   │   ├── questionGenerator.ts
│   │   ├── answerEvaluator.ts
│   │   ├── difficultyStateMachine.ts
│   │   ├── scoring.ts
│   │   ├── interviewEngine.ts
│   │   ├── reportGenerator.ts
│   │   └── index.ts
│   ├── package.json
│   └── tsconfig.json
├── .env.example
├── package.json             # Root workspace config
└── README.md
```

---

## Running Tests

```bash
# Run all server tests
npm run test --workspace=server
```

Tests use **Jest** for unit tests and **fast-check** for property-based tests.

---

## Environment Variables

| Variable | Description |
|---|---|
| `GROQ_API_KEY| YOUR_KEY_REQUIRED|
| `PORT` | Server port (default: `3000`) |




DEMO VIDE LINK:
      https://screenrec.com/share/YFiyaZpoEd