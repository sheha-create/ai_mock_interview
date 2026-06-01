// ─── Typed error ─────────────────────────────────────────────────────────────

export class ClaudeError extends Error {
  constructor(
    message: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'ClaudeError';
  }
}

// ─── Groq config ─────────────────────────────────────────────────────────────

// llama-3.3-70b-versatile: 12k TPM free tier (higher than 8b-instant's 6k)
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MODEL = 'llama-3.3-70b-versatile';

// ─── JSON extraction helper ───────────────────────────────────────────────────

/**
 * Extracts the first valid JSON object or array from a string.
 * Models often wrap JSON in markdown fences or add preamble text.
 */
function extractJson(text: string): string {
  const fenceStripped = text
    .replace(/^```(?:json)?\s*/im, '')
    .replace(/\s*```\s*$/im, '')
    .trim();

  const objStart = fenceStripped.indexOf('{');
  const arrStart = fenceStripped.indexOf('[');

  let start = -1;
  if (objStart !== -1 && arrStart !== -1) {
    start = Math.min(objStart, arrStart);
  } else if (objStart !== -1) {
    start = objStart;
  } else if (arrStart !== -1) {
    start = arrStart;
  }

  if (start === -1) return fenceStripped;

  const openChar = fenceStripped[start];
  const closeChar = openChar === '{' ? '}' : ']';
  let depth = 0;
  let end = -1;

  for (let i = start; i < fenceStripped.length; i++) {
    if (fenceStripped[i] === openChar) depth++;
    else if (fenceStripped[i] === closeChar) {
      depth--;
      if (depth === 0) { end = i; break; }
    }
  }

  return end !== -1 ? fenceStripped.slice(start, end + 1) : fenceStripped.slice(start);
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

/** Parse the retry delay from a Groq 429 error message, e.g. "try again in 4.26s" */
function parseRetryDelay(body: string): number {
  const match = body.match(/try again in ([\d.]+)s/i);
  return match ? Math.ceil(parseFloat(match[1]) * 1000) + 500 : 6000;
}

// ─── Main caller ─────────────────────────────────────────────────────────────

/**
 * Sends a chat completion request to Groq and returns the text response.
 * Automatically retries once on 429 rate-limit errors after the suggested delay.
 */
export async function callClaude(
  systemPrompt: string,
  userMessage: string,
): Promise<string> {
  const MAX_RETRIES = 3;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const res = await fetch(GROQ_API_URL, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: MODEL,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userMessage },
          ],
          max_tokens: 1024,
          temperature: 0.2,
        }),
      });

      if (res.status === 429) {
        const errText = await res.text().catch(() => '');
        if (attempt < MAX_RETRIES) {
          const delay = parseRetryDelay(errText);
          console.warn(`Groq rate limit hit, retrying in ${delay}ms (attempt ${attempt + 1}/${MAX_RETRIES})...`);
          await sleep(delay);
          continue;
        }
        throw new ClaudeError(`Groq API returned 429: ${errText}`);
      }

      if (!res.ok) {
        const errText = await res.text().catch(() => res.statusText);
        throw new ClaudeError(`Groq API returned ${res.status}: ${errText}`);
      }

      const data = await res.json() as { choices?: Array<{ message?: { content?: string } }> };
      const raw = data.choices?.[0]?.message?.content?.trim();
      if (!raw) {
        throw new ClaudeError('Groq returned no text content');
      }

      return extractJson(raw);
    } catch (err) {
      if (err instanceof ClaudeError) throw err;
      throw new ClaudeError(
        `Groq API call failed: ${err instanceof Error ? err.message : String(err)}`,
        err,
      );
    }
  }

  throw new ClaudeError('Groq API failed after maximum retries');
}
