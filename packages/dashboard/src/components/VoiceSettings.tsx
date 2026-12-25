import React, { useEffect, useState, useCallback, useRef } from 'react';
import { api } from '../lib/api';

const FOCUS_RING = 'focus-visible:ring-2 focus-visible:ring-bottle focus-visible:ring-offset-2 focus-visible:outline-none';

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

function relativeTime(d: Date | null): string {
  if (!d) return '';
  const mins = Math.round((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return d.toLocaleTimeString();
}

export default function VoiceSettings(): JSX.Element {
  const [profiles, setProfiles] = useState<string[]>([]);
  const [activeProfile, setActiveProfile] = useState<string>('default');
  const [content, setContent] = useState('');
  const [originalContent, setOriginalContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);

  function pushToast(kind: Toast['kind'], message: string) {
    const id = ++toastId.current;
    setToasts((prev) => [...prev, { id, kind, message }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 2200);
  }

  const loadProfiles = useCallback(async () => {
    const list = await api.voice.list();
    setProfiles(list);
    return list;
  }, []);

  const loadProfile = useCallback(
    async (name: string) => {
      setLoading(true);
      try {
        const text = await api.voice.read(name);
        setContent(text);
        setOriginalContent(text);
        setActiveProfile(name);
        setSavedAt(null);
      } catch (err) {
        pushToast('error', (err as Error).message);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    loadProfiles().then((list) => {
      if (list.length > 0) {
        loadProfile(list.includes('default') ? 'default' : list[0]);
      } else {
        setLoading(false);
      }
    });
  }, [loadProfiles, loadProfile]);

  async function handleSave() {
    setSaving(true);
    try {
      await api.voice.write(content, activeProfile);
      setOriginalContent(content);
      setSavedAt(new Date());
      pushToast('success', `Saved "${activeProfile}"`);
    } catch (err) {
      pushToast('error', (err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function handleCreate() {
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const name = await api.voice.create(newName.trim());
      setNewName('');
      await loadProfiles();
      await loadProfile(name);
      pushToast('success', `Created "${name}"`);
    } catch (err) {
      pushToast('error', (err as Error).message);
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(name: string) {
    if (name === 'default') return;
    if (!confirm(`Delete voice profile "${name}"?`)) return;
    try {
      await api.voice.delete(name);
      const list = await loadProfiles();
      if (list.length > 0) {
        await loadProfile(list.includes('default') ? 'default' : list[0]);
      }
      pushToast('success', `Deleted "${name}"`);
    } catch (err) {
      pushToast('error', (err as Error).message);
    }
  }

  const dirty = content !== originalContent;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-xl border border-bottle/10 bg-white p-4 shadow-sm">
        <div>
          <h2 className="text-sm font-semibold">Voice profiles</h2>
          <p className="mt-0.5 text-xs text-bottle/50">
            Each profile defines a different writing voice. Assign profiles to repos so different projects post in
            different styles.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {dirty ? (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-700">
              Unsaved changes
            </span>
          ) : (
            savedAt && <span className="text-xs text-bottle/50">Saved {relativeTime(savedAt)}</span>
          )}
          <button
            onClick={handleSave}
            disabled={!dirty || saving}
            className={`cursor-pointer rounded-md bg-bottle px-3 py-2 text-xs font-medium text-cream transition-colors hover:bg-bottle/90 active:translate-y-px disabled:opacity-40 ${FOCUS_RING}`}
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>

      {loading && profiles.length === 0 ? (
        <div className="rounded-xl border border-bottle/10 bg-white p-4 shadow-sm" aria-hidden>
          <div className="h-8 w-24 rounded-md bg-bottle/10" />
          <div className="mt-4 h-72 w-full rounded-lg bg-bottle/5" />
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {profiles.map((name) => (
              <div key={name} className="flex items-center gap-1">
                <button
                  onClick={() => loadProfile(name)}
                  className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition-colors duration-100 ${FOCUS_RING} active:translate-y-px ${
                    activeProfile === name
                      ? 'border-bottle bg-bottle text-cream shadow-sm'
                      : 'border-bottle/15 bg-white text-bottle/70 hover:border-bottle/40 hover:text-bottle'
                  }`}
                >
                  {name}
                </button>
                {name !== 'default' && (
                  <button
                    onClick={() => handleDelete(name)}
                    aria-label={`Delete "${name}"`}
                    className="cursor-pointer -ml-2 rounded-full bg-white px-1 text-xs text-red-400 shadow-sm ring-1 ring-bottle/10 transition-colors hover:text-red-600"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}

            <div className="ml-2 flex items-center gap-1.5">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                placeholder="new profile"
                aria-label="New profile name"
                className="w-32 rounded-md border border-bottle/20 px-2 py-1.5 text-xs focus:border-bottle focus:outline-none focus-visible:ring-2 focus-visible:ring-bottle"
              />
              <button
                onClick={handleCreate}
                disabled={creating || !newName.trim()}
                className={`cursor-pointer rounded-md border border-bottle/20 px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-bottle/10 active:translate-y-px disabled:opacity-40 ${FOCUS_RING}`}
              >
                {creating ? '…' : '+ Add'}
              </button>
            </div>
          </div>

          {profiles.length > 0 ? (
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={24}
              aria-label={`Editing voice profile ${activeProfile}`}
              className="w-full rounded-xl border border-bottle/20 bg-white p-4 font-mono text-sm leading-relaxed shadow-sm focus:border-bottle focus:outline-none focus-visible:ring-2 focus-visible:ring-bottle"
            />
          ) : (
            <div className="rounded-xl border border-dashed border-bottle/20 bg-white/50 p-12 text-center">
              <p className="text-sm font-medium text-bottle/70">No voice profiles yet</p>
              <p className="mt-1 text-xs text-bottle/50">Create one above to start writing in your own voice.</p>
            </div>
          )}
        </>
      )}

      <ToastStack toasts={toasts} />
    </div>
  );
}
