import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { PostWithRepo, Platform } from '@devlog/core';
import { api } from '../lib/api';
import { toDate } from '../lib/time';
import Pagination from './Pagination';

const PAGE_SIZE = 10;

const REWRITE_PRESETS = ['More casual', 'More technical', 'Funnier', 'Shorter', 'Add a call to action'];

const PLATFORM_BADGES: Record<Platform, { label: string; className: string }> = {
  x: { label: 'X', className: 'bg-black text-white' },
  linkedin: { label: 'LinkedIn', className: 'bg-[#0A66C2] text-white' },
  facebook: { label: 'Facebook', className: 'bg-[#1877F2] text-white' },
  instagram: {
    label: 'Instagram',
    className: 'bg-gradient-to-r from-[#f58529] via-[#dd2a7b] to-[#8134af] text-white',
  },
};

const FOCUS_RING = 'focus-visible:ring-2 focus-visible:ring-bottle focus-visible:ring-offset-2 focus-visible:outline-none';

const ALL_PLATFORMS: Platform[] = ['x', 'linkedin', 'facebook', 'instagram'];

type Toast = { id: number; kind: 'success' | 'error'; message: string };

function PlatformBadge({ platform }: { platform: Platform }): JSX.Element {
  const def = PLATFORM_BADGES[platform];
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${def.className}`}>{def.label}</span>;
}

function RepoChip({
  active,
  onClick,
  label,
  count,
  icon,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count?: number;
  icon?: string;
}): JSX.Element {
  return (
    <button
      onClick={onClick}
      className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors duration-100 ${
        FOCUS_RING
      } active:translate-y-px ${
        active
          ? 'border-bottle bg-bottle text-cream shadow-sm'
          : 'border-bottle/15 bg-white text-bottle/70 hover:border-bottle/40 hover:bg-bottle/5 hover:text-bottle'
      }`}
    >
      {icon && (
        <span
          className={`flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold ${
            active ? 'bg-cream/20 text-cream' : 'bg-bottle/10 text-bottle'
          }`}
        >
          {icon}
        </span>
      )}
      <span className="max-w-40 truncate">{label}</span>
      {count !== undefined && (
        <span
          className={`rounded-full px-1.5 text-[10px] font-semibold tabular-nums ${
            active ? 'bg-cream/20' : 'bg-bottle/10 text-bottle/70'
          }`}
        >
          {count}
        </span>
      )}
    </button>
  );
}

function RepoAvatar({ name, className }: { name: string; className?: string }): JSX.Element {
  return (
    <span
      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-bottle/10 text-[10px] font-bold text-bottle ${className ?? ''}`}
      aria-hidden
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

function MediaPreview({
  mediaPath,
  onRemove,
  onReplace,
  removing,
  generating,
}: {
  mediaPath: string | null;
  onRemove: () => void;
  onReplace: () => void;
  removing: boolean;
  generating: boolean;
}): JSX.Element | null {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    if (!mediaPath) return;
    let cancelled = false;
    api.media.readImage(mediaPath).then((data) => {
      if (!cancelled) setSrc(data);
    });
    return () => {
      cancelled = true;
    };
  }, [mediaPath]);

  if (!mediaPath || !src) return null;

  return (
    <div className="group relative mt-3">
      <img
        src={src}
        alt="Code snippet"
        className="max-w-full cursor-zoom-in rounded-md border border-bottle/10 shadow-sm transition-transform duration-150 hover:scale-[1.01] motion-reduce:hover:scale-100"
        onClick={() => window.open(src, '_blank')}
      />
      <div className="absolute right-2 top-2 flex gap-1.5">
        <button
          onClick={onReplace}
          disabled={generating || removing}
          title="Replace with a simple generated image"
          aria-label="Replace with a simple generated image"
          className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-bottle/80 text-cream shadow-sm transition-colors hover:bg-bottle disabled:opacity-50 ${FOCUS_RING}`}
        >
          <svg viewBox="0 0 24 24" fill="none" className="h-3.5 w-3.5" aria-hidden>
            <rect
              x="3"
              y="3"
              width="18"
              height="18"
              rx="2"
              stroke="currentColor"
              strokeWidth="2"
            />
            <circle cx="8.5" cy="8.5" r="1.5" fill="currentColor" />
            <path d="m21 15-5-5L5 21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <button
          onClick={onRemove}
          disabled={removing || generating}
          title="Remove image"
          aria-label="Remove image"
          className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-bottle/80 text-cream shadow-sm transition-colors hover:bg-red-600 disabled:opacity-50 ${FOCUS_RING}`}
        >
          <svg viewBox="0 0 20 20" fill="none" className="h-3.5 w-3.5" aria-hidden>
            <path
              d="M5 5l10 10M15 5L5 15"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}

function ThreadParts({ parts, open }: { parts: string[]; open: boolean }): JSX.Element | null {
  if (!open) return null;
  return (
    <div className="mt-2 space-y-2 rounded-md border border-bottle/10 bg-bottle/5 p-3">
      {parts.map((part, i) => (
        <div key={i}>
          <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-bottle/40">Part {i + 1}</p>
          <p className="whitespace-pre-wrap text-xs leading-relaxed text-bottle/80">{part}</p>
        </div>
      ))}
    </div>
  );
}

function CharCount({ text, platform }: { text: string; platform: Platform }): JSX.Element {
  const n = text.length;
  if (platform === 'x') {
    const over = n > 280;
    const near = n >= 240 && !over;
    const tone = over ? 'text-red-600' : near ? 'text-amber-600' : 'text-bottle/40';
    return (
      <span
        className={`text-[10px] font-semibold tabular-nums ${tone}`}
        title={over ? 'Over the 280-character limit' : near ? 'Getting close to the 280-character limit' : 'X posts are capped at 280 characters'}
      >
        {n}/280
      </span>
    );
  }
  return <span className="text-[10px] text-bottle/40 tabular-nums">{n} chars</span>;
}

function relativeTime(iso: string): string {
  const mins = Math.round((Date.now() - toDate(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return toDate(iso).toLocaleDateString();
}

function threadPartsOf(post: PostWithRepo): string[] | null {
  if (!post.thread_parts) return null;
  try {
    const parts = JSON.parse(post.thread_parts) as string[];
    return parts.length > 1 ? parts : null;
  } catch {
    return null;
  }
}

type PostType = 'commit' | 'daily';

function postTypeOf(post: PostWithRepo): PostType {
  return post.source_commit?.startsWith('daily:') ? 'daily' : 'commit';
}

function QueueSkeleton(): JSX.Element {
  return (
    <div className="space-y-4" aria-hidden>
      {[0, 1, 2].map((i) => (
        <div key={i} className="rounded-xl border border-bottle/10 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <div className="h-6 w-6 rounded-full bg-bottle/10" />
            <div className="h-3 w-24 rounded-full bg-bottle/10" />
            <div className="h-3 w-14 rounded-full bg-bottle/10" />
            <div className="ml-auto h-3 w-10 rounded-full bg-bottle/10" />
          </div>
          <div className="space-y-2">
            <div className="h-3 w-full rounded-full bg-bottle/5" />
            <div className="h-3 w-5/6 rounded-full bg-bottle/5" />
            <div className="h-3 w-2/3 rounded-full bg-bottle/5" />
          </div>
          <div className="mt-3 flex gap-2">
            <div className="h-8 w-20 rounded-md bg-bottle/10" />
            <div className="h-8 w-16 rounded-md bg-bottle/10" />
            <div className="ml-auto h-8 w-14 rounded-md bg-bottle/10" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ToastStack({ toasts }: { toasts: Toast[] }): JSX.Element {
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`pointer-events-auto flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-white shadow-lg animate-fade-in motion-reduce:animate-none ${
            t.kind === 'error' ? 'bg-red-700' : 'bg-bottle'
          }`}
        >
          <span className="text-sm leading-none">{t.kind === 'error' ? '✕' : '✓'}</span>
          {t.message}
        </div>
      ))}
    </div>
  );
}

export default function Queue({ refreshKey }: { refreshKey: number }): JSX.Element {
  const [posts, setPosts] = useState<PostWithRepo[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draftText, setDraftText] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expandedThread, setExpandedThread] = useState<number | null>(null);
  const [activeRepo, setActiveRepo] = useState<number | null>(null);
  const [activePlatform, setActivePlatform] = useState<Platform | null>(null);
  const [activeType, setActiveType] = useState<'all' | PostType>('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);
  const [page, setPage] = useState(1);
  const [rewritingId, setRewritingId] = useState<number | null>(null);
  const [rewritePrompt, setRewritePrompt] = useState('');
  const [removingMediaId, setRemovingMediaId] = useState<number | null>(null);
  const [generatingImageId, setGeneratingImageId] = useState<number | null>(null);
  const [rewriteBusy, setRewriteBusy] = useState(false);

  function pushToast(kind: Toast['kind'], message: string) {
    const id = ++toastId.current;
    setToasts((prev) => [...prev, { id, kind, message }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 2200);
  }

  const repoGroups = useMemo(() => {
    const counts = new Map<number, { name: string; count: number }>();
    for (const p of posts) {
      const cur = counts.get(p.repo_id) ?? { name: p.repo_display_name, count: 0 };
      cur.count += 1;
      counts.set(p.repo_id, cur);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1].count - a[1].count);
  }, [posts]);

  useEffect(() => {
    if (activeRepo !== null && !repoGroups.some(([id]) => id === activeRepo)) {
      setActiveRepo(null);
    }
  }, [repoGroups, activeRepo]);

  const platformCounts = useMemo(() => {
    const counts = new Map<Platform, number>();
    for (const p of posts) {
      counts.set(p.platform, (counts.get(p.platform) ?? 0) + 1);
    }
    return counts;
  }, [posts]);

  const typeCounts = useMemo(() => {
    const counts: Record<PostType, number> = { commit: 0, daily: 0 };
    for (const p of posts) counts[postTypeOf(p)] += 1;
    return counts;
  }, [posts]);

  const filteredPosts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts.filter((p) => {
      if (activeRepo !== null && p.repo_id !== activeRepo) return false;
      if (activePlatform !== null && p.platform !== activePlatform) return false;
      if (activeType !== 'all' && postTypeOf(p) !== activeType) return false;
      if (q && !p.content.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [posts, activeRepo, activePlatform, activeType, query]);

  const activeRepoName = activeRepo === null ? null : repoGroups.find(([id]) => id === activeRepo)?.[1].name;

  const hasFilters = activeRepo !== null || activePlatform !== null || activeType !== 'all' || query.trim().length > 0;

  const allVisibleSelected =
    filteredPosts.length > 0 && filteredPosts.every((p) => selected.has(p.id));

  const totalPages = Math.max(1, Math.ceil(filteredPosts.length / PAGE_SIZE));

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [totalPages, page]);

  const pagedPosts = useMemo(
    () => filteredPosts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filteredPosts, page]
  );

  async function load() {
    setLoading(true);
    try {
      const pending = await api.posts.listPending();
      setPosts(
        [...pending].sort(
          (a, b) =>
            toDate(b.created_at).getTime() - toDate(a.created_at).getTime() ||
            b.id - a.id,
        ),
      );
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [refreshKey]);

  function selectRepo(id: number | null) {
    setActiveRepo(id);
    setSelected(new Set());
    setPage(1);
  }

  function selectPlatform(p: Platform | null) {
    setActivePlatform(p);
    setSelected(new Set());
    setPage(1);
  }

  function selectType(t: 'all' | PostType) {
    setActiveType(t);
    setSelected(new Set());
    setPage(1);
  }

  function resetFilters() {
    setActiveRepo(null);
    setActivePlatform(null);
    setActiveType('all');
    setQuery('');
    setSelected(new Set());
    setPage(1);
  }

  async function handleApprove(post: PostWithRepo, edited?: string) {
    setBusyId(post.id);
    try {
      await api.posts.approve(post.id, edited ?? null);
      pushToast('success', `Post #${post.id} approved`);
    } catch (err) {
      pushToast('error', `Post #${post.id} failed: ${(err as Error).message}`);
    } finally {
      setBusyId(null);
      setEditingId(null);
      setExpandedThread(null);
    }
    load();
  }

  async function handleReject(post: PostWithRepo) {
    setBusyId(post.id);
    try {
      await api.posts.reject(post.id);
      pushToast('success', `Post #${post.id} rejected`);
    } catch (err) {
      pushToast('error', (err as Error).message);
    } finally {
      setBusyId(null);
    }
    load();
  }

  async function handleCopy(post: PostWithRepo) {
    try {
      await navigator.clipboard.writeText(post.content);
      setCopiedId(post.id);
      setTimeout(() => setCopiedId((id) => (id === post.id ? null : id)), 1500);
      pushToast('success', 'Copied to clipboard');
    } catch {
      pushToast('error', 'Could not copy — clipboard unavailable');
    }
  }

  async function handleRewrite(post: PostWithRepo) {
    const instruction = rewritePrompt.trim();
    if (!instruction || rewriteBusy) return;
    setRewriteBusy(true);
    try {
      await api.posts.rewrite(post.id, instruction);
      pushToast('success', 'Draft rewritten — check the new tone');
      setRewritingId(null);
      setRewritePrompt('');
    } catch (err) {
      pushToast('error', `Rewrite failed: ${(err as Error).message}`);
    } finally {
      setRewriteBusy(false);
    }
    load();
  }

  async function handleRemoveMedia(post: PostWithRepo) {
    if (!post.media_path || removingMediaId) return;
    setRemovingMediaId(post.id);
    try {
      await api.posts.removeMedia(post.id);
      pushToast('success', 'Image removed');
      setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, media_path: null } : p)));
    } catch (err) {
      pushToast('error', `Could not remove image: ${(err as Error).message}`);
    } finally {
      setRemovingMediaId(null);
    }
  }

  async function handleGenerateImage(post: PostWithRepo) {
    if (generatingImageId) return;
    setGeneratingImageId(post.id);
    try {
      const updated = await api.posts.generateImage(post.id);
      if (!updated) {
        pushToast('error', 'Could not generate image');
        return;
      }
      pushToast('success', 'Simple image generated');
      setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, media_path: updated.media_path } : p)));
    } catch (err) {
      pushToast('error', `Could not generate image: ${(err as Error).message}`);
    } finally {
      setGeneratingImageId(null);
    }
  }

  async function handleBulk(action: 'approve' | 'reject') {
    const ids = Array.from(selected);
    if (!ids.length) return;
    setBulkBusy(true);
    try {
      for (const id of ids) {
        if (action === 'approve') await api.posts.approve(id, null);
        else await api.posts.reject(id);
      }
      pushToast('success', `${action === 'approve' ? 'Approved' : 'Rejected'} ${ids.length} post${ids.length > 1 ? 's' : ''}`);
      setSelected(new Set());
    } catch (err) {
      pushToast('error', `Some posts failed: ${(err as Error).message}`);
    } finally {
      setBulkBusy(false);
    }
    load();
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-bottle/10 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">
              {activeRepoName ? (
                <>
                  <span className="mr-1.5 text-bottle/40">{activeRepoName}</span>
                  drafts
                </>
              ) : (
                'Pending drafts'
              )}
            </h2>
            <p className="mt-0.5 text-xs text-bottle/50">
              {filteredPosts.length} of {posts.length} awaiting review · approve to auto-post to your connected accounts
            </p>
          </div>
          <div className="flex items-center gap-2">
            {filteredPosts.length > 0 && !loading && (
              <button
                onClick={() =>
                  setSelected(allVisibleSelected ? new Set() : new Set(filteredPosts.map((p) => p.id)))
                }
                className={`cursor-pointer rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${FOCUS_RING} ${
                  allVisibleSelected
                    ? 'border-bottle/30 text-bottle/70 hover:bg-bottle/10'
                    : 'border-bottle/20 hover:bg-bottle/10'
                }`}
              >
                {allVisibleSelected ? 'Clear selection' : 'Select all'}
              </button>
            )}
            <button
              onClick={load}
              disabled={loading}
              className={`cursor-pointer rounded-md border border-bottle/20 px-3 py-1.5 text-xs font-medium transition-colors hover:bg-bottle/10 disabled:opacity-50 ${FOCUS_RING}`}
            >
              {loading ? 'Loading…' : 'Refresh'}
            </button>
          </div>
        </div>

        <div className="mt-3 space-y-2.5 border-t border-bottle/10 pt-3">
          <div className="relative">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-bottle/40"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelected(new Set());
                setPage(1);
              }}
              placeholder="Search drafts…"
              aria-label="Search drafts by content"
              className="w-full rounded-md border border-bottle/15 bg-cream/40 py-1.5 pl-8 pr-8 text-xs text-bottle placeholder:text-bottle/40 focus:border-bottle focus:outline-none focus-visible:ring-2 focus-visible:ring-bottle"
            />
            {query && (
              <button
                onClick={() => {
                  setQuery('');
                  setPage(1);
                }}
                aria-label="Clear search"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer rounded p-1 text-bottle/40 transition-colors hover:text-bottle"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden className="h-3.5 w-3.5">
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[10px] font-semibold uppercase tracking-wide text-bottle/40">Repo</span>
            <RepoChip active={activeRepo === null} onClick={() => selectRepo(null)} label="All" count={posts.length} />
            {repoGroups.map(([id, g]) => (
              <RepoChip
                key={id}
                active={activeRepo === id}
                onClick={() => selectRepo(activeRepo === id ? null : id)}
                label={g.name}
                count={g.count}
                icon={g.name.charAt(0).toUpperCase()}
              />
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[10px] font-semibold uppercase tracking-wide text-bottle/40">Platform</span>
              <RepoChip
                active={activePlatform === null}
                onClick={() => selectPlatform(null)}
                label="All"
                count={posts.length}
              />
              {ALL_PLATFORMS.map((p) => {
                const count = platformCounts.get(p) ?? 0;
                if (!count) return null;
                return (
                  <RepoChip
                    key={p}
                    active={activePlatform === p}
                    onClick={() => selectPlatform(activePlatform === p ? null : p)}
                    label={PLATFORM_BADGES[p].label}
                    count={count}
                  />
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[10px] font-semibold uppercase tracking-wide text-bottle/40">Type</span>
              <RepoChip active={activeType === 'all'} onClick={() => selectType('all')} label="All" count={posts.length} />
              <RepoChip
                active={activeType === 'commit'}
                onClick={() => selectType(activeType === 'commit' ? 'all' : 'commit')}
                label="Commits"
                count={typeCounts.commit}
              />
              <RepoChip
                active={activeType === 'daily'}
                onClick={() => selectType(activeType === 'daily' ? 'all' : 'daily')}
                label="Daily"
                count={typeCounts.daily}
              />
            </div>
          </div>
        </div>
      </div>

      {selected.size > 0 && (
        <div className="sticky top-2 z-20 flex items-center gap-2 rounded-xl border border-bottle bg-bottle px-3 py-2.5 text-cream shadow-lg animate-fade-in motion-reduce:animate-none">
          <span className="text-xs font-semibold tabular-nums">{selected.size} selected</span>
          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={() => handleBulk('approve')}
              disabled={bulkBusy}
              className={`cursor-pointer rounded-md bg-cream px-3 py-1.5 text-xs font-semibold text-bottle transition-colors hover:bg-white disabled:opacity-50 ${FOCUS_RING}`}
            >
              {bulkBusy ? 'Approving…' : 'Approve all'}
            </button>
            <button
              onClick={() => handleBulk('reject')}
              disabled={bulkBusy}
              className={`cursor-pointer rounded-md border border-cream/40 px-3 py-1.5 text-xs font-medium text-cream transition-colors hover:bg-cream/10 disabled:opacity-50 ${FOCUS_RING}`}
            >
              Reject all
            </button>
            <button
              onClick={() => setSelected(new Set())}
              disabled={bulkBusy}
              className={`cursor-pointer rounded-md px-2 py-1.5 text-xs font-medium text-cream/70 transition-colors hover:text-cream disabled:opacity-50 ${FOCUS_RING}`}
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>
      )}

      {loading ? (
        <QueueSkeleton />
      ) : !filteredPosts.length ? (
        <div className="rounded-xl border border-dashed border-bottle/20 bg-white/50 p-12 text-center">
          {hasFilters ? (
            <>
              <p className="text-sm font-medium text-bottle/70">No drafts match your filters</p>
              <p className="mt-1 text-xs text-bottle/50">
                {activeRepoName && (
                  <>
                    <span className="text-bottle">{activeRepoName}</span> ·{' '}
                  </>
                )}
                {activePlatform && <>{PLATFORM_BADGES[activePlatform].label} · </>}
                {activeType !== 'all' && <>{activeType === 'daily' ? 'Daily' : 'Commits'} · </>}
                {query.trim() ? (
                  <>
                    “<span className="text-bottle">{query.trim()}</span>” ·{' '}
                  </>
                ) : null}
                try widening the filters
              </p>
              <button
                onClick={resetFilters}
                className={`mt-3 cursor-pointer rounded-md border border-bottle/20 px-3 py-1.5 text-xs font-medium text-bottle/70 transition-colors hover:bg-bottle/10 hover:text-bottle ${FOCUS_RING}`}
              >
                Reset filters
              </button>
            </>
          ) : (
            <>
              <p className="text-sm font-medium text-bottle/70">Queue is clear</p>
              <p className="mt-1 text-xs text-bottle/50">
                Commit to a tracked repo and a new draft will appear here for review.
              </p>
            </>
          )}
        </div>
      ) : (
        <div
          key={`${activeRepo ?? 'all'}-${activePlatform ?? 'all'}-${activeType}-${query}-${page}`}
          className="space-y-4 animate-fade-in motion-reduce:animate-none"
        >
          {pagedPosts.map((post) => {
            const parts = threadPartsOf(post);
            const isEditing = editingId === post.id;
            const busy = busyId === post.id;
            const threadOpen = expandedThread === post.id;
            const isSelected = selected.has(post.id);

            return (
              <article
                key={post.id}
                className={`rounded-xl border bg-white p-4 shadow-sm transition-shadow duration-150 hover:shadow-md ${
                  isSelected ? 'border-bottle ring-1 ring-bottle/30' : 'border-bottle/10'
                }`}
              >
                <div className="mb-2 flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() =>
                      setSelected((prev) => {
                        const next = new Set(prev);
                        if (next.has(post.id)) next.delete(post.id);
                        else next.add(post.id);
                        return next;
                      })
                    }
                    aria-label={`Select post #${post.id}`}
                    className="mt-1.5 h-4 w-4 shrink-0 cursor-pointer accent-bottle focus-visible:ring-2 focus-visible:ring-bottle focus-visible:ring-offset-2 focus-visible:outline-none"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <RepoAvatar name={post.repo_display_name} />
                      <span className="font-medium text-bottle/80">{post.repo_display_name}</span>
                      <PlatformBadge platform={post.platform} />
                      {postTypeOf(post) === 'daily' && (
                        <span
                          className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800"
                          title={`Daily summary · ${post.source_commit?.slice(6)}`}
                        >
                          Daily
                        </span>
                      )}
                      {parts && (
                        <span className="rounded-full bg-bottle/5 px-2 py-0.5 text-[10px] font-medium text-bottle/60">
                          Thread · {parts.length}
                        </span>
                      )}
                      <span className="ml-auto text-bottle/40" title={toDate(post.created_at).toLocaleString()}>
                        {relativeTime(post.created_at)}
                      </span>
                    </div>

                    {isEditing ? (
                      <>
                        <textarea
                          value={draftText}
                          onChange={(e) => setDraftText(e.target.value)}
                          rows={5}
                          aria-label="Edit post content"
                          className="mt-2 w-full rounded-md border border-bottle/20 p-2 text-sm focus:border-bottle focus:outline-none focus-visible:ring-2 focus-visible:ring-bottle focus-visible:ring-offset-2"
                        />
                        <div className="mt-1 flex justify-end">
                          <CharCount text={draftText} platform={post.platform} />
                        </div>
                      </>
                    ) : (
                      <>
                        <p className="mt-0.5 whitespace-pre-wrap text-sm leading-relaxed text-bottle/90">{post.content}</p>
                        {parts && (
                          <button
                            onClick={() => setExpandedThread(threadOpen ? null : post.id)}
                            className={`mt-1.5 cursor-pointer text-xs font-medium text-bottle/60 transition-colors hover:text-bottle ${FOCUS_RING}`}
                          >
                            {threadOpen ? 'Hide thread' : 'Preview thread'}
                          </button>
                        )}
                        <ThreadParts parts={parts || []} open={threadOpen} />
                      </>
                    )}

                    {!isEditing && (
                      <MediaPreview
                        mediaPath={post.media_path}
                        onRemove={() => handleRemoveMedia(post)}
                        onReplace={() => handleGenerateImage(post)}
                        removing={removingMediaId === post.id}
                        generating={generatingImageId === post.id}
                      />
                    )}

                    {rewritingId === post.id && (
                      <div className="mt-3 rounded-md border border-bottle/15 bg-cream/40 p-3 animate-fade-in motion-reduce:animate-none">
                        <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-bottle/40">
                          Rewrite with AI
                        </p>
                        <div className="mb-2 flex flex-wrap gap-1.5">
                          {REWRITE_PRESETS.map((preset) => (
                            <button
                              key={preset}
                              onClick={() => setRewritePrompt(preset)}
                              className={`cursor-pointer rounded-full border px-2.5 py-1 text-[10px] font-medium transition-colors ${FOCUS_RING} ${
                                rewritePrompt === preset
                                  ? 'border-bottle bg-bottle text-cream'
                                  : 'border-bottle/15 bg-white text-bottle/60 hover:border-bottle/40 hover:text-bottle'
                              }`}
                            >
                              {preset}
                            </button>
                          ))}
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            value={rewritePrompt}
                            onChange={(e) => setRewritePrompt(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleRewrite(post);
                            }}
                            placeholder="Describe the new tone… e.g. make it sound excited"
                            aria-label="Rewrite instruction"
                            className="min-w-0 flex-1 rounded-md border border-bottle/20 bg-white px-2.5 py-1.5 text-xs focus:border-bottle focus:outline-none focus-visible:ring-2 focus-visible:ring-bottle"
                          />
                          <button
                            onClick={() => handleRewrite(post)}
                            disabled={!rewritePrompt.trim() || rewriteBusy}
                            className={`cursor-pointer rounded-md bg-bottle px-3 py-1.5 text-xs font-medium text-cream transition-colors hover:bg-bottle/90 active:translate-y-px disabled:opacity-40 ${FOCUS_RING}`}
                          >
                            {rewriteBusy ? 'Rewriting…' : 'Rewrite'}
                          </button>
                          <button
                            onClick={() => setRewritingId(null)}
                            disabled={rewriteBusy}
                            className={`cursor-pointer rounded-md px-2 py-1.5 text-xs font-medium text-bottle/60 transition-colors hover:text-bottle ${FOCUS_RING}`}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="mt-3 flex items-center gap-2 border-t border-bottle/5 pt-3">
                      {isEditing ? (
                        <>
                          <button
                            onClick={() => handleApprove(post, draftText)}
                            disabled={busy}
                            className={`cursor-pointer rounded-md bg-bottle px-3 py-2 text-xs font-medium text-cream transition-colors hover:bg-bottle/90 active:translate-y-px disabled:opacity-50 ${FOCUS_RING}`}
                          >
                            Save &amp; Approve
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className={`cursor-pointer rounded-md px-3 py-2 text-xs font-medium text-bottle/70 transition-colors hover:bg-bottle/10 ${FOCUS_RING}`}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => handleApprove(post)}
                            disabled={busy}
                            className={`cursor-pointer rounded-md bg-bottle px-3 py-2 text-xs font-medium text-cream transition-colors hover:bg-bottle/90 active:translate-y-px disabled:opacity-50 ${FOCUS_RING}`}
                          >
                            {busy ? 'Posting…' : 'Approve'}
                          </button>
                          <button
                            onClick={() => {
                              setEditingId(post.id);
                              setDraftText(post.content);
                            }}
                            disabled={busy}
                            className={`cursor-pointer rounded-md border border-bottle/20 px-3 py-2 text-xs font-medium transition-colors hover:bg-bottle/10 disabled:opacity-50 ${FOCUS_RING}`}
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleReject(post)}
                            disabled={busy}
                            className={`cursor-pointer rounded-md px-3 py-2 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 disabled:opacity-50 ${FOCUS_RING}`}
                          >
                            Reject
                          </button>
                          <button
                            onClick={() => {
                              if (rewritingId === post.id) {
                                setRewritingId(null);
                              } else {
                                setRewritingId(post.id);
                                setRewritePrompt('');
                              }
                            }}
                            disabled={busy}
                            title="Regenerate the draft with a prompt"
                            className={`cursor-pointer rounded-md border border-bottle/20 px-3 py-2 text-xs font-medium transition-colors hover:bg-bottle/10 active:translate-y-px disabled:opacity-50 ${FOCUS_RING} ${
                              rewritingId === post.id ? 'bg-bottle/5' : ''
                            }`}
                          >
                            <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden
                              className="mr-1 inline h-3.5 w-3.5"
                            >
                              <path d="M12 3v4" />
                              <path d="M12 17v4" />
                              <path d="M3 12h4" />
                              <path d="M17 12h4" />
                              <path d="m6 6 2.5 2.5" />
                              <path d="M15.5 15.5 18 18" />
                              <path d="m18 6-2.5 2.5" />
                              <path d="M8.5 15.5 6 18" />
                            </svg>
                            Rewrite
                          </button>
                          {!post.media_path && (
                            <button
                              onClick={() => handleGenerateImage(post)}
                              disabled={busy || generatingImageId === post.id}
                              title="Generate a simple text-card image for this post"
                              className={`cursor-pointer rounded-md border border-bottle/20 px-3 py-2 text-xs font-medium transition-colors hover:bg-bottle/10 active:translate-y-px disabled:opacity-50 ${FOCUS_RING}`}
                            >
                              {generatingImageId === post.id ? 'Generating…' : 'Generate image'}
                            </button>
                          )}
                        </>
                      )}

                      <div className="ml-auto flex items-center gap-3">
                        {!isEditing && (
                          <>
                            <button
                              onClick={() => handleCopy(post)}
                              disabled={busy}
                              className={`cursor-pointer rounded-md border border-bottle/20 px-2.5 py-2 text-xs font-medium transition-colors hover:bg-bottle/10 disabled:opacity-50 ${FOCUS_RING}`}
                            >
                              {copiedId === post.id ? 'Copied ✓' : 'Copy'}
                            </button>
                            <CharCount text={post.content} platform={post.platform} />
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {!loading && filteredPosts.length > PAGE_SIZE && (
        <Pagination page={page} pageSize={PAGE_SIZE} total={filteredPosts.length} onChange={setPage} />
      )}

      <ToastStack toasts={toasts} />
    </div>
  );
}
