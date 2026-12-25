import { getDb, updatePostContent } from '../db';
import { routeGeneration } from './generatePost';
import { readVoiceRules } from './voiceRules';
import { redact } from '../redaction/redact';
import { Post, Repo } from '../types';

function platformLimit(platform: Post['platform']): string {
  if (platform === 'x') {
    return 'X (Twitter) posts are capped at 280 characters. Keep every part of a thread under 280 characters.';
  }
  return 'Match the natural length of the existing post.';
}

/**
 * Normalizes one section of LLM output: strips `>` blockquote markers,
 * unwraps surrounding straight/curly quotes, and trims whitespace.
 */
function cleanSection(raw: string): string {
  let s = raw
    .split('\n')
    .map((line) => line.replace(/^\s*>\s?/, ''))
    .join('\n')
    .trim();
  const wrapped =
    (s.startsWith('"') && s.endsWith('"')) || (s.startsWith('\u201C') && s.endsWith('\u201D'));
  if (wrapped && s.length > 2) s = s.slice(1, -1).trim();
  return s;
}

/**
 * Rewrites an existing draft post to a new tone/direction using the LLM.
 * Preserves the post's facts and project — only tone, wording, and structure
 * change per the user's instruction. Persists the result back to SQLite.
 */
export async function rewritePost(postId: number, instruction: string): Promise<Post> {
  const db = getDb();
  try {
    const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(postId) as Post | undefined;
    if (!post) throw new Error(`Post #${postId} not found`);

    const repo = db.prepare('SELECT * FROM repos WHERE id = ?').get(post.repo_id) as Repo | undefined;
    if (!repo) throw new Error(`Repo for post #${postId} not found`);

    const voiceRules = readVoiceRules(repo.voice_profile ?? 'default');
    const isThread = !!post.thread_parts;
    const sourceText = isThread
      ? (JSON.parse(post.thread_parts!) as string[]).join('\n---\n')
      : post.content;

    const prompt = `You are a developer writing a build log post. Rewrite the EXISTING post below following the user's direction. Do not invent new facts — keep the same content, project, and meaning. Only change tone, wording, structure, or emphasis.

VOICE RULES:
${voiceRules}

PLATFORM: ${post.platform}
${platformLimit(post.platform)}

EXISTING POST:
${sourceText}

USER'S DIRECTION:
${instruction}

Rules:
- Apply the user's direction to the existing post while keeping it factually the same.
- Stay within the voice rules above.
- If the post is a thread, keep the same number of parts, each separated by a line containing only "---".
- Do not wrap sections in quotes or blockquote markers. Do not use markdown formatting, headers, or decorative characters.
- Return ONLY the rewritten post content — no preamble, no explanation.`;

    const rawOutput = await routeGeneration(prompt, repo.visibility);
    const { clean } = redact(rawOutput);

    const sections = clean
      .split(/^[-_]{3,}\s*$/gm)
      .map(cleanSection)
      .filter(Boolean);

    const parts = isThread ? sections : null;
    const singleContent = isThread ? undefined : sections.join('\n\n');

    return updatePostContent(db, postId, parts?.[0] ?? singleContent ?? clean, parts);
  } finally {
    db.close();
  }
}
