import React, { useEffect, useRef, useState } from 'react';
import type { Repo, Platform, Visibility } from '@devlog/core';
import { api } from '../lib/api';

const FOCUS_RING = 'focus-visible:ring-2 focus-visible:ring-bottle focus-visible:ring-offset-2 focus-visible:outline-none';

const ALL_PLATFORMS: Platform[] = ['x', 'linkedin', 'facebook', 'instagram'];

const VISIBILITY_STYLES: Record<Visibility, string> = {
  public: 'bg-emerald-100 text-emerald-700',
  client: 'bg-amber-100 text-amber-700',
  private: 'bg-gray-100 text-gray-700',
};

type Toast = { id: number; kind: 'success' | 'error'; message: string };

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

function ReposSkeleton(): JSX.Element {
  return (
    <div className="divide-y divide-bottle/5 rounded-xl border border-bottle/10 bg-white" aria-hidden>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center justify-between px-4 py-3">
          <div className="space-y-2">
            <div className="h-3 w-32 rounded-full bg-bottle/10" />
            <div className="h-3 w-48 rounded-full bg-bottle/5" />
          </div>
          <div className="h-4 w-16 rounded-full bg-bottle/10" />
        </div>
      ))}
    </div>
  );
}

export default function Repos({ refreshKey }: { refreshKey: number }): JSX.Element {
  const [repos, setRepos] = useState<Repo[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [projectName, setProjectName] = useState('');
  const [visibility, setVisibility] = useState<Visibility>('public');
  const [projectTag, setProjectTag] = useState('');
  const [platforms, setPlatforms] = useState<Platform[]>(['x']);
  const [saving, setSaving] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);

  function pushToast(kind: Toast['kind'], message: string) {
    const id = ++toastId.current;
    setToasts((prev) => [...prev, { id, kind, message }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 2200);
  }

  async function load() {
    setLoading(true);
    try {
      const list = await api.repos.list();
      setRepos(list);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [refreshKey]);

  async function handlePickFolder() {
    const folder = await api.repos.pickFolder();
    if (folder) {
      setSelectedPath(folder);
      setProjectName(folder.split('/').pop() || '');
    }
  }

  function togglePlatform(p: Platform) {
    setPlatforms((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  }

  async function handleSave() {
    if (!selectedPath) return;
    setSaving(true);
    try {
      await api.repos.add(selectedPath, {
        project_name: projectName || null,
        visibility,
        project_tag: projectTag || null,
        platforms,
      });
      pushToast('success', 'Repo added — hook installed');
      setShowAddForm(false);
      setSelectedPath(null);
      setProjectName('');
      setProjectTag('');
      setVisibility('public');
      setPlatforms(['x']);
      load();
    } catch (err) {
      pushToast('error', (err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-xl border border-bottle/10 bg-white p-4 shadow-sm">
        <div>
          <h2 className="text-sm font-semibold">Watched repos</h2>
          <p className="mt-0.5 text-xs text-bottle/50">
            {repos.length} tracked · commits in these repos generate drafts
          </p>
        </div>
        <button
          onClick={() => setShowAddForm((v) => !v)}
          className={`cursor-pointer rounded-md bg-bottle px-3 py-2 text-xs font-medium text-cream transition-colors hover:bg-bottle/90 active:translate-y-px ${FOCUS_RING}`}
        >
          {showAddForm ? 'Cancel' : '+ Add repo'}
        </button>
      </div>

      {showAddForm && (
        <div className="space-y-3 rounded-xl border border-bottle/10 bg-white p-4 shadow-sm animate-fade-in motion-reduce:animate-none">
          <div className="flex items-center gap-2">
            <button
              onClick={handlePickFolder}
              className={`cursor-pointer rounded-md border border-bottle/20 px-3 py-2 text-xs font-medium transition-colors hover:bg-bottle/10 active:translate-y-px ${FOCUS_RING}`}
            >
              Choose folder…
            </button>
            <span className="truncate text-xs text-bottle/60">{selectedPath || 'No folder selected'}</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-medium text-bottle/70">
              Project name
              <input
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="mt-1 w-full rounded-md border border-bottle/20 p-2 text-sm focus:border-bottle focus:outline-none focus-visible:ring-2 focus-visible:ring-bottle"
              />
            </label>

            <label className="text-xs font-medium text-bottle/70">
              Visibility
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as Visibility)}
                className="mt-1 w-full rounded-md border border-bottle/20 p-2 text-sm focus:border-bottle focus:outline-none focus-visible:ring-2 focus-visible:ring-bottle"
              >
                <option value="public">public</option>
                <option value="private">private</option>
                <option value="client">client</option>
              </select>
            </label>

            <label className="col-span-2 text-xs font-medium text-bottle/70">
              Project tag (optional)
              <input
                value={projectTag}
                onChange={(e) => setProjectTag(e.target.value)}
                placeholder="#PadiApp"
                className="mt-1 w-full rounded-md border border-bottle/20 p-2 text-sm focus:border-bottle focus:outline-none focus-visible:ring-2 focus-visible:ring-bottle"
              />
            </label>
          </div>

          <div>
            <p className="mb-1 text-xs font-medium text-bottle/70">Platforms</p>
            <div className="flex flex-wrap gap-2">
              {ALL_PLATFORMS.map((p) => (
                <button
                  key={p}
                  onClick={() => togglePlatform(p)}
                  aria-pressed={platforms.includes(p)}
                  className={`cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${FOCUS_RING} active:translate-y-px ${
                    platforms.includes(p) ? 'bg-bottle text-cream' : 'border border-bottle/20 text-bottle/70 hover:bg-bottle/10'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={handleSave}
            disabled={!selectedPath || saving}
            className={`cursor-pointer rounded-md bg-bottle px-3 py-2 text-xs font-medium text-cream transition-colors hover:bg-bottle/90 active:translate-y-px disabled:opacity-40 ${FOCUS_RING}`}
          >
            {saving ? 'Saving…' : 'Save & install hook'}
          </button>
        </div>
      )}

      {loading ? (
        <ReposSkeleton />
      ) : !repos.length ? (
        <div className="rounded-xl border border-dashed border-bottle/20 bg-white/50 p-12 text-center">
          <p className="text-sm font-medium text-bottle/70">No repos watched yet</p>
          <p className="mt-1 text-xs text-bottle/50">Add a repo above and your next commit will generate a draft.</p>
          <button
            onClick={() => setShowAddForm(true)}
            className={`mt-3 cursor-pointer rounded-md bg-bottle px-3 py-2 text-xs font-medium text-cream transition-colors hover:bg-bottle/90 active:translate-y-px ${FOCUS_RING}`}
          >
            + Add your first repo
          </button>
        </div>
      ) : (
        <div className="animate-fade-in divide-y divide-bottle/5 rounded-xl border border-bottle/10 bg-white motion-reduce:animate-none">
          {repos.map((repo) => (
            <div key={repo.id} className="flex items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-cream/50">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-bottle/10 text-sm font-bold text-bottle"
                  aria-hidden
                >
                  {repo.display_name.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{repo.display_name}</p>
                  <p className="truncate text-xs text-bottle/50">{repo.path}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1">
                    {(JSON.parse(repo.platforms) as Platform[]).map((p) => (
                      <span key={p} className="rounded bg-bottle/5 px-1.5 py-0.5 text-[10px] font-medium text-bottle/60">
                        {p}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {repo.project_tag && (
                  <span className="hidden rounded-full bg-bottle/5 px-2 py-0.5 text-xs font-medium text-bottle/60 sm:inline">
                    {repo.project_tag}
                  </span>
                )}
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${VISIBILITY_STYLES[repo.visibility]}`}>
                  {repo.visibility}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      <ToastStack toasts={toasts} />
    </div>
  );
}
