import fetch from 'node-fetch';
import { groqModel } from './groq';

interface SnippetResult {
  file: string;
  language: string;
  snippet: string;
}

const LANG_OVERRIDES: Record<string, string> = {
  typescriptreact: 'tsx',
  javascriptreact: 'jsx',
  shellscript: 'bash',
  objectivec: 'c',
  'c++': 'cpp',
  'c#': 'csharp',
};

export async function extractSnippet(diff: string, commitMessage: string): Promise<SnippetResult | null> {
  const key = process.env.GROQ_API_KEY;
  if (!key) return null;

  const prompt = `Extract the most interesting code snippet from this git diff for a social media screenshot.

Rules:
- 5-15 lines of actual code logic
- Skip imports, types, boilerplate, config
- Pick the part a fellow builder would want to see

DIFF:
${diff.slice(0, 8000)}

COMMIT: ${commitMessage}

RESPOND WITH ONLY A JSON OBJECT. No text before or after. No markdown. No explanation.
Format: {"file":"filename.ts","language":"typescript","snippet":"code here"}`;

  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: groqModel(),
        messages: [
          { role: 'system', content: 'You respond ONLY with a JSON object. No other text.' },
          { role: 'user', content: prompt },
        ],
        temperature: 0.2,
      }),
    });

    if (!res.ok) return null;

    const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const text = data.choices?.[0]?.message?.content;
    if (!text) return null;

    const trimmed = text.trim();
    if (trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed) as SnippetResult;
        if (parsed.snippet && parsed.language) {
          parsed.language = LANG_OVERRIDES[parsed.language.toLowerCase()] || parsed.language;
          return parsed;
        }
      } catch { /* not valid JSON, try regex */ }
    }

    const jsonMatch = trimmed.match(/\{[^{}]*"snippet"[^{}]*\}/);
    if (!jsonMatch) return null;

    const parsed = JSON.parse(jsonMatch[0]) as SnippetResult;
    if (!parsed.snippet || !parsed.language) return null;

    parsed.language = LANG_OVERRIDES[parsed.language.toLowerCase()] || parsed.language;
    return parsed;
  } catch {
    return null;
  }
}
