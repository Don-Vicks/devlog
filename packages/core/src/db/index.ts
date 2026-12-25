import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { Account, Platform, Post, PostStatus, Repo, Visibility, VoiceExample } from '../types';

const DB_DIR = path.join(os.homedir(), '.devlog');
const DB_PATH = path.join(DB_DIR, 'devlog.sqlite');

export function getDb(): Database.Database {
  if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
  const nativeBinding = process.env.DEVLOG_SQLITE_BINDING;
  const db = new Database(DB_PATH, nativeBinding ? { nativeBinding } : {});
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  db.exec(schema);
  return db;
}

export interface UpsertRepoArgs {
  repoPath: string;
  displayName: string;
  visibility: Visibility;
  projectTag: string | null;
  voiceProfile: string;
  platforms: Platform[];
}

export function upsertRepo(db: Database.Database, args: UpsertRepoArgs): Repo {
  const stmt = db.prepare(`
    INSERT INTO repos (path, display_name, visibility, project_tag, voice_profile, platforms)
    VALUES (@repoPath, @displayName, @visibility, @projectTag, @voiceProfile, @platforms)
    ON CONFLICT(path) DO UPDATE SET
      display_name=excluded.display_name,
      visibility=excluded.visibility,
      project_tag=excluded.project_tag,
      voice_profile=excluded.voice_profile,
      platforms=excluded.platforms
  `);
  stmt.run({
    repoPath: args.repoPath,
    displayName: args.displayName,
    visibility: args.visibility,
    projectTag: args.projectTag,
    voiceProfile: args.voiceProfile || 'default',
    platforms: JSON.stringify(args.platforms?.length ? args.platforms : ['x']),
  });
  return db.prepare('SELECT * FROM repos WHERE path = ?').get(args.repoPath) as Repo;
}

export function listRepos(db: Database.Database): Repo[] {
  return db.prepare('SELECT * FROM repos ORDER BY created_at DESC').all() as Repo[];
}

export interface CreatePostArgs {
  repoId: number;
  sourceCommit: string | null;
  platform: Platform;
  content: string;
  threadParts?: string[] | null;
  mediaPath?: string | null;
}

export function createPost(db: Database.Database, args: CreatePostArgs): Post {
  const stmt = db.prepare(`
    INSERT INTO posts (repo_id, source_commit, platform, content, thread_parts, media_path)
    VALUES (@repoId, @sourceCommit, @platform, @content, @threadParts, @mediaPath)
  `);
  const info = stmt.run({
    repoId: args.repoId,
    sourceCommit: args.sourceCommit,
    platform: args.platform,
    content: args.content,
    threadParts: args.threadParts ? JSON.stringify(args.threadParts) : null,
    mediaPath: args.mediaPath ?? null,
  });
  return db.prepare('SELECT * FROM posts WHERE id = ?').get(info.lastInsertRowid) as Post;
}

export function listPending(db: Database.Database): PostWithRepo[] {
  return db
    .prepare(
      `
      SELECT posts.*, repos.display_name AS repo_display_name
      FROM posts
      JOIN repos ON repos.id = posts.repo_id
      WHERE posts.status = 'pending'
      ORDER BY posts.created_at DESC, posts.id DESC
    `
    )
    .all() as PostWithRepo[];
}

/**
 * Finds the first post matching a repo + source marker (e.g. 'daily:2026-08-08').
 * Used to skip regenerating summaries that already exist.
 */
export function findPostBySource(db: Database.Database, repoId: number, source: string): Post | undefined {
  return db
    .prepare('SELECT * FROM posts WHERE repo_id = ? AND source_commit = ? ORDER BY created_at DESC LIMIT 1')
    .get(repoId, source) as Post | undefined;
}

export interface PostWithRepo extends Post {
  repo_display_name: string;
}

export function listAllPosts(db: Database.Database, limit = 200): PostWithRepo[] {
  return db
    .prepare(
      `
      SELECT posts.*, repos.display_name AS repo_display_name
      FROM posts
      JOIN repos ON repos.id = posts.repo_id
      ORDER BY posts.created_at DESC
      LIMIT ?
    `
    )
    .all(limit) as PostWithRepo[];
}

export function updatePostContent(
  db: Database.Database,
  id: number,
  content: string,
  threadParts?: string[] | null
): Post {
  db.prepare('UPDATE posts SET content = ?, thread_parts = ?, edited_content = NULL WHERE id = ?').run(
    content,
    threadParts && threadParts.length ? JSON.stringify(threadParts) : null,
    id
  );
  return db.prepare('SELECT * FROM posts WHERE id = ?').get(id) as Post;
}

export function clearPostMedia(db: Database.Database, id: number): Post {
  db.prepare('UPDATE posts SET media_path = NULL WHERE id = ?').run(id);
  return db.prepare('SELECT * FROM posts WHERE id = ?').get(id) as Post;
}

export function setPostMedia(db: Database.Database, id: number, mediaPath: string): Post {
  db.prepare('UPDATE posts SET media_path = ? WHERE id = ?').run(mediaPath, id);
  return db.prepare('SELECT * FROM posts WHERE id = ?').get(id) as Post;
}

/** True while a draft that could still be published points at this file. */
export function isMediaInUse(db: Database.Database, mediaPath: string): boolean {
  return Boolean(
    db
      .prepare(`SELECT 1 FROM posts WHERE media_path = ? AND status IN ('pending', 'approved', 'failed') LIMIT 1`)
      .get(mediaPath)
  );
}

export function setPostStatus(
  db: Database.Database,
  id: number,
  status: PostStatus,
  editedContent: string | null = null
): Post {
  db.prepare(
    `
    UPDATE posts SET status = ?, edited_content = COALESCE(?, edited_content),
    posted_at = CASE WHEN ? = 'posted' THEN datetime('now') ELSE posted_at END
    WHERE id = ?
  `
  ).run(status, editedContent, status, id);

  if (editedContent) {
    const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(id) as Post | undefined;
    if (post && editedContent !== post.content) {
      db.prepare(
        `INSERT INTO voice_examples (post_id, original_content, edited_content) VALUES (?, ?, ?)`
      ).run(id, post.content, editedContent);
    }
  }
  return db.prepare('SELECT * FROM posts WHERE id = ?').get(id) as Post;
}

/**
 * Public drafts go to a cloud model, so they only learn from public repos.
 * Private and client drafts stay on this machine and can learn from everything.
 */
export function recentVoiceExamples(db: Database.Database, visibility: Visibility, limit = 5): VoiceExample[] {
  const publicOnly = visibility === 'public' ? `WHERE repos.visibility = 'public'` : '';
  return db
    .prepare(
      `
      SELECT voice_examples.*
      FROM voice_examples
      JOIN posts ON posts.id = voice_examples.post_id
      JOIN repos ON repos.id = posts.repo_id
      ${publicOnly}
      ORDER BY voice_examples.created_at DESC, voice_examples.id DESC
      LIMIT ?
    `
    )
    .all(limit) as VoiceExample[];
}

export interface UpsertAccountArgs {
  platform: Platform;
  handle: string;
  tokenRef: string;
  refreshTokenRef: string | null;
  expiryAt: string | null;
  status?: Account['status'];
}

export function upsertAccount(db: Database.Database, args: UpsertAccountArgs): Account {
  db.prepare(
    `
    INSERT INTO accounts (platform, handle, status, token_ref, refresh_token_ref, expiry_at)
    VALUES (@platform, @handle, @status, @tokenRef, @refreshTokenRef, @expiryAt)
    ON CONFLICT(platform, handle) DO UPDATE SET
      status=excluded.status,
      token_ref=excluded.token_ref,
      refresh_token_ref=excluded.refresh_token_ref,
      expiry_at=excluded.expiry_at
  `
  ).run({
    platform: args.platform,
    handle: args.handle,
    status: args.status ?? 'connected',
    tokenRef: args.tokenRef,
    refreshTokenRef: args.refreshTokenRef,
    expiryAt: args.expiryAt,
  });
  return db.prepare('SELECT * FROM accounts WHERE platform = ? AND handle = ?').get(args.platform, args.handle) as Account;
}

export function listAccounts(db: Database.Database): Account[] {
  return db.prepare('SELECT * FROM accounts ORDER BY created_at DESC').all() as Account[];
}

export function getAccount(db: Database.Database, platform: Platform): Account | undefined {
  return db.prepare('SELECT * FROM accounts WHERE platform = ? ORDER BY created_at DESC LIMIT 1').get(platform) as
    | Account
    | undefined;
}

export function deleteAccount(db: Database.Database, platform: Platform, handle: string): void {
  db.prepare('DELETE FROM accounts WHERE platform = ? AND handle = ?').run(platform, handle);
}
