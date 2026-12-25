import React, { useEffect, useRef, useState } from 'react';
import type { Account, Platform } from '@devlog/core';
import { api } from '../lib/api';
import { toDate } from '../lib/time';

const FOCUS_RING = 'focus-visible:ring-2 focus-visible:ring-bottle focus-visible:ring-offset-2 focus-visible:outline-none';

interface PlatformDef {
  id: Platform;
  label: string;
  envKey: string;
  setupUrl: string;
  setupSteps: string[];
}

const PLATFORMS: PlatformDef[] = [
  {
    id: 'x',
    label: 'X (Twitter)',
    envKey: 'X_CLIENT_ID',
    setupUrl: 'https://developer.x.com/en/portal/dashboard',
    setupSteps: [
      'Go to the X Developer Portal and create a project + app.',
      'Under "User authentication settings", turn on OAuth 2.0.',
      'Set the callback URL to http://127.0.0.1:4321/callback',
      'Set permissions to "Read and write".',
      'Copy your Client ID and Client Secret into ~/.devlog/.env as X_CLIENT_ID and X_CLIENT_SECRET.',
      'Add credits in the X Developer Console. X charges for each post made through its API.',
    ],
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    envKey: 'LINKEDIN_CLIENT_ID',
    setupUrl: 'https://www.linkedin.com/developers/apps',
    setupSteps: [
      'Go to the LinkedIn Developer Portal and create an app.',
      'Under "Auth", add the redirect URL: http://127.0.0.1:4321/callback/linkedin',
      'Under "Products", add "Share on LinkedIn" and "Sign In with LinkedIn using OpenID Connect".',
      'Copy your Client ID and Client Secret into ~/.devlog/.env as LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET.',
    ],
  },
  {
    id: 'facebook',
    label: 'Facebook',
    envKey: 'META_APP_ID',
    setupUrl: 'https://developers.facebook.com/apps/',
    setupSteps: ['Facebook posting is coming in a future release.'],
  },
  {
    id: 'instagram',
    label: 'Instagram',
    envKey: 'META_APP_ID',
    setupUrl: 'https://developers.facebook.com/apps/',
    setupSteps: ['Instagram posting is coming in a future release.'],
  },
];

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

function AccountsSkeleton(): JSX.Element {
  return (
    <div className="space-y-3" aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="rounded-xl border border-bottle/10 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="space-y-2">
              <div className="h-3 w-32 rounded-full bg-bottle/10" />
              <div className="h-3 w-48 rounded-full bg-bottle/5" />
            </div>
            <div className="h-8 w-20 rounded-md bg-bottle/10" />
          </div>
        </div>
      ))}
    </div>
  );
}

function relativeTime(iso: string | null): string {
  if (!iso) return 'never';
  const mins = Math.round((Date.now() - toDate(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return toDate(iso).toLocaleDateString();
}

export default function Accounts(): JSX.Element {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [envStatus, setEnvStatus] = useState<{ x: { configured: boolean }; linkedin: { configured: boolean } } | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [busyPlatform, setBusyPlatform] = useState<Platform | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expandedSetup, setExpandedSetup] = useState<Platform | null>(null);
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
      const [accts, env] = await Promise.all([api.accounts.list(), api.accounts.envStatus()]);
      setAccounts(accts);
      setEnvStatus(env);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleConnect(platform: Platform) {
    setBusyPlatform(platform);
    setError(null);
    try {
      await api.accounts.connect(platform);
      await load();
      pushToast('success', `${platform} connected`);
    } catch (err) {
      pushToast('error', (err as Error).message);
    } finally {
      setBusyPlatform(null);
    }
  }

  async function handleDisconnect(platform: Platform, handle: string) {
    setBusyPlatform(platform);
    setError(null);
    try {
      await api.accounts.disconnect(platform, handle);
      await load();
      pushToast('success', `${platform} disconnected`);
    } catch (err) {
      pushToast('error', (err as Error).message);
    } finally {
      setBusyPlatform(null);
    }
  }

  function isPlatformConfigured(platformId: Platform): boolean {
    if (!envStatus) return false;
    if (platformId === 'x') return envStatus.x.configured;
    if (platformId === 'linkedin') return envStatus.linkedin.configured;
    return false;
  }

  function getConnectedAccounts(platformId: Platform): Account[] {
    return accounts.filter((account) => account.platform === platformId);
  }

  const isSetupAvailable = (id: Platform) => id === 'x' || id === 'linkedin';

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-bottle/10 bg-white p-4 shadow-sm">
        <h2 className="text-sm font-semibold">Connected accounts</h2>
        <p className="mt-1 text-xs text-bottle/50">
          Connect your social accounts to auto-post approved drafts. Each platform requires API credentials in{' '}
          <code className="rounded bg-bottle/5 px-1 py-0.5">~/.devlog/.env</code>.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>
      )}

      {loading && envStatus === null ? (
        <AccountsSkeleton />
      ) : (
        <div className="space-y-3">
          {PLATFORMS.map((platform) => {
            const connected = getConnectedAccounts(platform.id);
            const configured = isPlatformConfigured(platform.id);
            const available = isSetupAvailable(platform.id);
            const setupExpanded = expandedSetup === platform.id;

            return (
              <div
                key={platform.id}
                className="rounded-xl border border-bottle/10 bg-white p-4 shadow-sm animate-fade-in motion-reduce:animate-none"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium">{platform.label}</p>
                      {!available ? (
                        <span className="rounded-full border border-dashed border-bottle/20 px-2 py-0.5 text-[10px] text-bottle/40">
                          Coming soon
                        </span>
                      ) : configured ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                          Configured
                        </span>
                      ) : (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                          Needs setup
                        </span>
                      )}
                      {connected.length > 0 && (
                        <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-medium text-blue-700">
                          Connected
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-bottle/50">
                      {connected.length > 0
                        ? `Posting as: ${connected.map((a) => `@${a.handle}`).join(', ')}`
                        : available
                          ? configured
                            ? 'Ready to connect — click the button to authorize.'
                            : 'API credentials needed before connecting.'
                          : 'Not yet supported.'}
                    </p>
                  </div>

                  {available && (
                    <div className="flex items-center gap-2">
                      {connected.length > 0 ? (
                        <button
                          onClick={() => handleDisconnect(platform.id, connected[0].handle)}
                          disabled={busyPlatform === platform.id}
                          className={`cursor-pointer rounded-md border border-bottle/20 px-3 py-2 text-xs font-medium transition-colors hover:bg-bottle/10 active:translate-y-px disabled:opacity-50 ${FOCUS_RING}`}
                        >
                          {busyPlatform === platform.id ? 'Disconnecting…' : 'Disconnect'}
                        </button>
                      ) : (
                        <button
                          onClick={() => handleConnect(platform.id)}
                          disabled={busyPlatform === platform.id || !configured}
                          className={`cursor-pointer rounded-md bg-bottle px-3 py-2 text-xs font-medium text-cream transition-colors hover:bg-bottle/90 active:translate-y-px disabled:opacity-40 ${FOCUS_RING}`}
                          title={!configured ? `Set ${platform.envKey} in ~/.devlog/.env first` : ''}
                        >
                          {busyPlatform === platform.id ? 'Connecting…' : 'Connect'}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {connected.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {connected.map((account) => (
                      <div
                        key={account.id}
                        className="flex items-center justify-between rounded-md bg-bottle/5 px-3 py-2 text-xs"
                      >
                        <div>
                          <p className="font-medium">@{account.handle}</p>
                          <p className="text-bottle/50">
                            {account.status}
                            {account.platform === 'linkedin' && account.expiry_at && ` · reconnect by ${toDate(account.expiry_at).toLocaleDateString()}`}
                          </p>
                        </div>
                        {account.last_posted_at && (
                          <span className="text-bottle/40 tabular-nums">last post {relativeTime(account.last_posted_at)}</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {available && !configured && (
                  <div className="mt-3">
                    <button
                      onClick={() => setExpandedSetup(setupExpanded ? null : platform.id)}
                      className={`cursor-pointer text-xs font-medium text-bottle/60 transition-colors hover:text-bottle ${FOCUS_RING}`}
                    >
                      {setupExpanded ? 'Hide setup guide' : 'Show setup guide'}
                    </button>

                    {setupExpanded && (
                      <div className="mt-2 rounded-md border border-bottle/10 bg-bottle/5 p-3 animate-fade-in motion-reduce:animate-none">
                        <p className="mb-2 text-xs font-medium text-bottle/70">
                          How to get your {platform.label} API credentials:
                        </p>
                        <ol className="space-y-1.5 text-xs text-bottle/60">
                          {platform.setupSteps.map((step, i) => (
                            <li key={i} className="flex gap-2">
                              <span className="font-medium tabular-nums text-bottle/40">{i + 1}.</span>
                              <span>{step}</span>
                            </li>
                          ))}
                        </ol>
                        <p className="mt-2 text-xs text-bottle/50">
                          Then restart the app.
                        </p>
                        <a
                          href={platform.setupUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`mt-2 inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-bottle underline transition-colors hover:text-bottle/70 ${FOCUS_RING}`}
                        >
                          Open {platform.label} Developer Portal
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="h-3 w-3">
                            <path d="M7 17 17 7" />
                            <path d="M8 7h9v9" />
                          </svg>
                        </a>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ToastStack toasts={toasts} />
    </div>
  );
}
