import fs from 'fs';
import path from 'path';
import os from 'os';
import sharp from 'sharp';
import { getDb, setPostMedia } from '../db';
import { Post } from '../types';

const MEDIA_DIR = path.join(os.homedir(), '.devlog', 'screenshots');

const PLATFORM_LABEL: Record<Post['platform'], string> = {
  x: 'X',
  linkedin: 'LinkedIn',
  facebook: 'Facebook',
  instagram: 'Instagram',
};

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function firstSentence(text: string): string {
  const match = text.match(/^[^.!?\n]*[.!?]?/);
  return (match?.[0] ?? text).trim();
}

function splitHeadline(content: string): { headline: string; body: string } {
  const flat = content.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
  const head = firstSentence(flat);
  const headline = head.length > 200 ? `${head.slice(0, 200).trim()}…` : head;
  const body = flat.slice(headline.length).replace(/^[.\s…]+/, '').trim();
  return { headline, body };
}

function renderLines(
  lines: string[],
  x: number,
  y: number,
  size: number,
  fill: string,
  weight: number,
  lineHeight: number,
  maxLines: number
): { svg: string; endY: number } {
  const visible = lines.slice(0, maxLines);
  const truncated = visible.length < lines.length;
  let svg = '';
  let yy = y;
  visible.forEach((line, i) => {
    const text =
      truncated && i === visible.length - 1 ? `${line.replace(/[\s.,;:!?]+$/, '')}…` : line;
    svg += `<text x="${x}" y="${yy}" fill="${fill}" font-size="${size}" font-weight="${weight}" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">${escapeXml(text)}</text>\n`;
    yy += lineHeight;
  });
  return { svg, endY: yy };
}

function buildCardSvg(opts: {
  headline: string;
  body: string;
  repoName: string;
  platform: Post['platform'];
}): string {
  const W = 1200;
  const H = 630;
  const { headline, body, repoName, platform } = opts;

  const headlineLines = wrapText(headline, 34);
  const bodyLines = wrapText(body, 70);

  const headlineBlock = renderLines(headlineLines, 100, 250, 58, '#f5f3ee', 700, 74, 5);
  const bodyBlock = renderLines(bodyLines, 100, headlineBlock.endY + 36, 30, 'rgba(245,243,238,0.72)', 400, 44, 3);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#0a0a1a"/>
    <stop offset="40%" stop-color="#12102a"/>
    <stop offset="70%" stop-color="#1a1040"/>
    <stop offset="100%" stop-color="#0d0d24"/>
  </linearGradient>
</defs>
<rect width="${W}" height="${H}" fill="url(#bg)" rx="24"/>
<rect x="16" y="16" width="${W - 32}" height="${H - 32}" rx="16" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="1"/>
<rect x="60" y="46" width="150" height="38" rx="19" fill="rgba(201,162,75,0.16)" stroke="rgba(201,162,75,0.5)" stroke-width="1"/>
<text x="135" y="71" fill="#c9a24b" font-size="17" font-weight="700" letter-spacing="2" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">DEVLOG</text>
<text x="${W - 100}" y="71" fill="rgba(245,243,238,0.55)" font-size="20" font-weight="500" text-anchor="end" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">${escapeXml(repoName)}</text>
<line x1="60" y1="${H - 104}" x2="${W - 60}" y2="${H - 104}" stroke="rgba(255,255,255,0.05)" stroke-width="1"/>
${headlineBlock.svg}
${bodyBlock.svg}
<text x="60" y="${H - 52}" fill="rgba(245,243,238,0.5)" font-size="18" font-weight="500" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">Build in public — ${PLATFORM_LABEL[platform]}</text>
<text x="${W - 60}" y="${H - 52}" fill="rgba(201,162,75,0.9)" font-size="18" font-weight="600" text-anchor="end" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">devlog</text>
</svg>`;
}

/**
 * Generates a simple text-card image from a post's headline (first sentence)
 * plus a short excerpt, and attaches it as the post's media.
 */
export async function generateCardImage(postId: number): Promise<Post | null> {
  const db = getDb();
  try {
    const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(postId) as Post | undefined;
    if (!post) throw new Error(`Post #${postId} not found`);

    const repo = db.prepare('SELECT display_name FROM repos WHERE id = ?').get(post.repo_id) as
      | { display_name: string }
      | undefined;

    const { headline, body } = splitHeadline(post.content);
    const svg = buildCardSvg({
      headline,
      body,
      repoName: repo?.display_name ?? 'devlog',
      platform: post.platform,
    });

    if (!fs.existsSync(MEDIA_DIR)) fs.mkdirSync(MEDIA_DIR, { recursive: true });
    const outputPath = path.join(MEDIA_DIR, `${post.id}-card.png`);

    if (post.media_path && post.media_path !== outputPath) {
      try {
        if (fs.existsSync(post.media_path)) fs.unlinkSync(post.media_path);
      } catch {}
    }

    await sharp(Buffer.from(svg, 'utf8')).png().toFile(outputPath);
    if (!fs.existsSync(outputPath)) return null;

    setPostMedia(db, post.id, outputPath);
    return db.prepare('SELECT * FROM posts WHERE id = ?').get(post.id) as Post;
  } finally {
    db.close();
  }
}
