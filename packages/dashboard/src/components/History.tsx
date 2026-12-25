import React, { useEffect, useMemo, useState } from 'react';
import type { PostWithRepo, PostStatus } from '@devlog/core';
import { api } from '../lib/api';
import { toDate } from '../lib/time';
import Pagination from './Pagination';

const PAGE_SIZE = 20;
const FOCUS_RING = 'focus-visible:ring-2 focus-visible:ring-bottle focus-visible:ring-offset-2 focus-visible:outline-none';

const STATUS_FILTERS: Array<PostStatus | 'all'> = ['all', 'pending', 'approved', 'rejected', 'posted', 'failed'];

const STATUS_COLORS: Record<PostStatus, string> = {
  pending: 'bg-gray-100 text-gray-700',
  approved: 'bg-blue-100 text-blue-800',
  rejected: 'bg-red-100 text-red-700',
  posted: 'bg-emerald-100 text-emerald-800',
  failed: 'bg-red-100 text-red-700',
};

function relativeTime(iso: string | null): string {
  if (!iso) return '';
  const mins = Math.round((Date.now() - toDate(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return toDate(iso).toLocaleDateString();
}

function HistorySkeleton(): JSX.Element {
  return (
    <div className="rounded-xl border border-bottle/10 bg-white" aria-hidden>
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="border-b border-bottle/5 px-4 py-3 last:border-0">
          <div className="mb-2 flex items-center gap-2">
            <div className="h-3 w-24 rounded-full bg-bottle/10" />
            <div className="ml-auto h-3 w-12 rounded-full bg-bottle/10" />
          </div>
          <div className="h-3 w-full rounded-full bg-bottle/5" />
          <div className="mt-1.5 h-3 w-3/4 rounded-full bg-bottle/5" />
        </div>
      ))}
    </div>
  );
}

export default function History({ refreshKey }: { refreshKey: number }): JSX.Element {
  const [posts, setPosts] = useState<PostWithRepo[]>([]);
  const [filter, setFilter] = useState<PostStatus | 'all'>('all');
  const [activeRepo, setActiveRepo] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  useEffect(() => {
    setLoading(true);
    api.posts
      .listAll()
      .then((data) => {
        setPosts(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [refreshKey]);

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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts.filter((p) => {
      if (filter !== 'all' && p.status !== filter) return false;
      if (activeRepo !== null && p.repo_id !== activeRepo) return false;
      if (q && !(p.content + ' ' + p.repo_display_name).toLowerCase().includes(q)) return false;
      return true;
    });
  }, [posts, filter, activeRepo, query]);

  const hasFilters = filter !== 'all' || activeRepo !== null || query.trim().length > 0;

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [totalPages, page]);

  const paged = useMemo(() => filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), [filtered, page]);

  function resetAllFilters() {
    setFilter('all');
    setActiveRepo(null);
    setQuery('');
    setPage(1);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-bottle/10 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">Post history</h2>
            <p className="mt-0.5 text-xs text-bottle/50">
              {filtered.length} of {posts.length} posts
            </p>
          </div>
        </div>

        <div className="relative mt-3">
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
              setPage(1);
            }}
            placeholder="Search posts…"
            aria-label="Search posts"
            className="w-full rounded-md border border-bottle/15 bg-cream/40 py-1.5 pl-8 pr-3 text-xs text-bottle placeholder:text-bottle/40 focus:border-bottle focus:outline-none focus-visible:ring-2 focus-visible:ring-bottle"
          />
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[10px] font-semibold uppercase tracking-wide text-bottle/40">Status</span>
          {STATUS_FILTERS.map((s) => (
            <button
              key={s}
              onClick={() => {
                setFilter(s);
                setPage(1);
              }}
              className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition-colors duration-100 ${FOCUS_RING} active:translate-y-px ${
                filter === s
                  ? 'border-bottle bg-bottle text-cream shadow-sm'
                  : 'border-bottle/15 bg-white text-bottle/60 hover:border-bottle/40 hover:text-bottle'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        {repoGroups.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[10px] font-semibold uppercase tracking-wide text-bottle/40">Repo</span>
            <button
              onClick={() => {
                setActiveRepo(null);
                setPage(1);
              }}
              className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition-colors duration-100 ${FOCUS_RING} active:translate-y-px ${
                activeRepo === null
                  ? 'border-bottle bg-bottle text-cream shadow-sm'
                  : 'border-bottle/15 bg-white text-bottle/60 hover:border-bottle/40 hover:text-bottle'
              }`}
            >
              All
            </button>
            {repoGroups.map(([id, g]) => (
              <button
                key={id}
                onClick={() => {
                  setActiveRepo(activeRepo === id ? null : id);
                  setPage(1);
                }}
                className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition-colors duration-100 ${FOCUS_RING} active:translate-y-px ${
                  activeRepo === id
                    ? 'border-bottle bg-bottle text-cream shadow-sm'
                    : 'border-bottle/15 bg-white text-bottle/60 hover:border-bottle/40 hover:text-bottle'
                }`}
              >
                {g.name}
                <span
                  className={`ml-1.5 rounded-full px-1.5 text-[10px] font-semibold tabular-nums ${
                    activeRepo === id ? 'bg-cream/20' : 'bg-bottle/10 text-bottle/70'
                  }`}
                >
                  {g.count}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <HistorySkeleton />
      ) : !filtered.length ? (
        <div className="rounded-xl border border-dashed border-bottle/20 bg-white/50 p-12 text-center">
          {hasFilters ? (
            <>
              <p className="text-sm font-medium text-bottle/70">No posts match your filters</p>
              <button
                onClick={resetAllFilters}
                className={`mt-3 cursor-pointer rounded-md border border-bottle/20 px-3 py-1.5 text-xs font-medium text-bottle/70 transition-colors hover:bg-bottle/10 hover:text-bottle ${FOCUS_RING}`}
              >
                Reset filters
              </button>
            </>
          ) : (
            <>
              <p className="text-sm font-medium text-bottle/70">No posts yet</p>
              <p className="mt-1 text-xs text-bottle/50">
                Commit to a tracked repo and approved drafts will show up here.
              </p>
            </>
          )}
        </div>
      ) : (
        <div
          key={`${filter}-${activeRepo ?? 'all'}-${query}-${page}`}
          className="animate-fade-in divide-y divide-bottle/5 rounded-xl border border-bottle/10 bg-white motion-reduce:animate-none"
        >
          {paged.map((post) => (
            <div key={post.id} className="px-4 py-3 transition-colors hover:bg-cream/50">
              <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-bottle/50">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-bottle/10 text-[9px] font-bold text-bottle" aria-hidden>
                  {post.repo_display_name.charAt(0).toUpperCase()}
                </span>
                <span className="font-medium text-bottle/70">{post.repo_display_name}</span>
                <span>{post.platform}</span>
                {post.source_commit?.startsWith('daily:') && (
                  <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                    Daily
                  </span>
                )}
                <span className={`ml-auto rounded-full px-2 py-0.5 font-medium ${STATUS_COLORS[post.status]}`}>
                  {post.status}
                </span>
              </div>
              <p className="line-clamp-2 text-sm text-bottle/90">{post.edited_content || post.content}</p>
              <p className="mt-1 text-xs text-bottle/40 tabular-nums">
                {relativeTime(post.created_at)}
                {post.posted_at ? ` · posted ${relativeTime(post.posted_at)}` : ''}
              </p>
            </div>
          ))}
        </div>
      )}

      {!loading && filtered.length > PAGE_SIZE && (
        <Pagination page={page} pageSize={PAGE_SIZE} total={filtered.length} onChange={setPage} />
      )}
    </div>
  );
}
