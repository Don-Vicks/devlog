import { getDb, setPostStatus, listRepos, getAccount, isMediaInUse } from '../db';
import { Platform, Post } from '../types';
import { getXAccessToken, postToX } from './postToX';
import { postToLinkedIn } from './postToLinkedIn';
import { uploadMediaX, uploadMediaLinkedIn } from './uploadMedia';
import keytar from 'keytar';
import { cleanupScreenshot } from '../generation/renderSnippet';
import fetch from 'node-fetch';

const SERVICE = 'devlog';

async function getToken(platform: Platform): Promise<string | null> {
  const db = getDb();
  const account = getAccount(db, platform);
  db.close();
  return account ? keytar.getPassword(SERVICE, account.token_ref) : null;
}

/**
 * get the LinkedIn person ID (sub from userinfo) so we can upload media
 * without duplicating this call everywhere.
 */
async function getLinkedInPersonId(token: string): Promise<string | null> {
  try {
    const res = await fetch('https://api.linkedin.com/v2/userinfo', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { sub?: string };
    return data.sub || null;
  } catch {
    return null;
  }
}

function withEdits(post: Post): Post {
  if (!post.edited_content) return post;
  if (!post.thread_parts) return { ...post, content: post.edited_content };

  // The dashboard only edits the first part of a thread.
  const [, ...rest] = JSON.parse(post.thread_parts) as string[];
  return {
    ...post,
    content: post.edited_content,
    thread_parts: JSON.stringify([post.edited_content, ...rest]),
  };
}

async function publishToX(post: Post): Promise<boolean> {
  let mediaIds: string[] | undefined;
  if (post.media_path) {
    mediaIds = [await uploadMediaX(await getXAccessToken(), post.media_path)];
  }
  await postToX(post, mediaIds);
  return Boolean(mediaIds);
}

async function publishToLinkedIn(post: Post): Promise<boolean> {
  let mediaUrn: string | undefined;
  if (post.media_path) {
    const token = await getToken('linkedin');
    const personId = token ? await getLinkedInPersonId(token) : null;
    if (token && personId) {
      mediaUrn = await uploadMediaLinkedIn(token, personId, post.media_path);
    }
  }
  await postToLinkedIn(post, mediaUrn);
  return Boolean(mediaUrn);
}

const PUBLISHERS: Partial<Record<Platform, (post: Post) => Promise<boolean>>> = {
  x: publishToX,
  linkedin: publishToLinkedIn,
};

/**
 * Every platform gets its own draft, so approving one publishes to that
 * draft's platform only.
 */
export async function approveAndMaybePublish(postId: number, editedContent: string | null = null): Promise<Post> {
  const db = getDb();
  const post: Post | undefined = setPostStatus(db, postId, 'approved', editedContent);
  if (!post) {
    db.close();
    throw new Error(`Draft #${postId} not found`);
  }
  const repo = listRepos(db).find((row) => row.id === post.repo_id);
  const platforms = JSON.parse(repo?.platforms || '[]') as Platform[];
  const publish = PUBLISHERS[post.platform];

  if (repo?.visibility !== 'public' || !platforms.includes(post.platform) || !publish) {
    db.close();
    return post;
  }

  let mediaUploaded: boolean;
  try {
    mediaUploaded = await publish(withEdits(post));
  } catch (err) {
    const message = `${post.platform}: ${(err as Error).message}`;
    console.error(`[devlog] Auto-post failed for ${post.platform} post #${postId}:`, message);
    setPostStatus(db, postId, 'failed', editedContent);
    db.close();
    throw new Error(message);
  }

  const posted = setPostStatus(db, postId, 'posted', editedContent);

  // Drafts from the same commit share one screenshot.
  if (mediaUploaded && post.media_path && !isMediaInUse(db, post.media_path)) {
    cleanupScreenshot(post.media_path);
  }

  db.close();
  return posted;
}
