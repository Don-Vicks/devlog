import { getDb, listRepos, upsertRepo, createPost, recentVoiceExamples, findPostBySource } from '../db';
import { loadRepoConfig } from '../config/loadConfig';
import { resolveProjectName } from '../extraction/projectName';
import { getCommitsBetween, getCommitDiffAt } from '../extraction/git';
import { redact, redactKnownNames } from '../redaction/redact';
import { generateDailyPost } from '../generation/generateDaily';
import { notifyQueue } from '../queue/notify';
import { CommitPayload, Platform, Post, Repo } from '../types';

const BLOCKED_NAMES = (process.env.DEVLOG_BLOCKED_NAMES || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

export interface DailySummaryResult {
  repo: Repo;
  date: string;
  commits: number;
  posts: Post[];
  skipped: boolean;
}

function toEpoch(dateStr: string, hour: number): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Math.floor(new Date(y, m - 1, d, hour, 0, 0).getTime() / 1000);
}

function todayStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function buildCommitPayloads(repoPath: string, visibility: Repo['visibility'], sinceEpoch: number, untilEpoch: number): CommitPayload[] {
  const infos = getCommitsBetween(repoPath, sinceEpoch, untilEpoch);

  return infos.map((info) => {
    let diff: string | null = null;
    let manualSummary: string | null = null;

    if (visibility === 'public') {
      const { clean } = redact(getCommitDiffAt(repoPath, info.hash));
      diff = redactKnownNames(clean, BLOCKED_NAMES);
    } else {
      const match = info.message.match(/\[\[summary:\s*(.+?)\]\]/i);
      manualSummary = match ? match[1].trim() : null;
    }

    return {
      ...info,
      message: redactKnownNames(redact(info.message).clean, BLOCKED_NAMES),
      diff,
      manualSummary,
    };
  });
}

async function summarizeRepo(db: ReturnType<typeof getDb>, repoPath: string, date: string): Promise<DailySummaryResult> {
  const config = loadRepoConfig(repoPath);
  const { name: projectName } = resolveProjectName(repoPath, config);

  const repo = upsertRepo(db, {
    repoPath,
    displayName: projectName,
    visibility: config.visibility,
    projectTag: config.project_tag,
    voiceProfile: config.voice_profile,
    platforms: config.platforms,
  });

  const sinceEpoch = toEpoch(date, 0);
  const untilEpoch = toEpoch(date, 24);
  const sourceMarker = `daily:${date}`;

  const existing = findPostBySource(db, repo.id, sourceMarker);
  if (existing) {
    return { repo, date, commits: 0, posts: [], skipped: true };
  }

  const commits = buildCommitPayloads(repoPath, config.visibility, sinceEpoch, untilEpoch);
  if (commits.length === 0) {
    return { repo, date, commits: 0, posts: [], skipped: true };
  }

  const voiceExamples = recentVoiceExamples(db, config.visibility);
  const platforms: Platform[] = config.platforms?.length ? config.platforms : ['x'];
  const posts: Post[] = [];

  for (const platform of platforms) {
    const generated = await generateDailyPost({
      visibility: config.visibility,
      projectName,
      projectTag: config.project_tag,
      commits,
      platform,
      voiceProfile: config.voice_profile,
      voiceExamples,
    });

    const post = createPost(db, {
      repoId: repo.id,
      sourceCommit: sourceMarker,
      platform,
      content: Array.isArray(generated) ? generated[0] : generated,
      threadParts: Array.isArray(generated) ? generated : null,
    });
    posts.push(post);
  }

  await notifyQueue(posts, repo);
  return { repo, date, commits: commits.length, posts, skipped: false };
}

/**
 * Generates a daily coding summary for one repo (if repoPath given) or all
 * watched repos. Each summary becomes a pending post in the queue, reviewed
 * and posted through the normal flow.
 */
export async function generateDailySummary(options: { repoPath?: string; date?: string } = {}): Promise<DailySummaryResult[]> {
  const db = getDb();
  const date = options.date || todayStr();

  try {
    const repoPaths = options.repoPath
      ? [options.repoPath]
      : listRepos(db).map((r) => r.path);

    if (repoPaths.length === 0) {
      return [];
    }

    const results: DailySummaryResult[] = [];
    for (const repoPath of repoPaths) {
      try {
        results.push(await summarizeRepo(db, repoPath, date));
      } catch (err) {
        console.warn(`[devlog] Daily summary failed for ${repoPath}: ${(err as Error).message}`);
      }
    }
    return results;
  } finally {
    db.close();
  }
}
