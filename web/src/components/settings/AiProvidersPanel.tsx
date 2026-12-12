'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  KeyRound,
  Loader2,
  PlugZap,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { apiRequest, ApiClientError } from '@/lib/api';

type ProviderName = 'gemini' | 'groq';
type AiMode = 'auto' | 'gemini_only' | 'groq_only';

interface ProviderSummary {
  provider: ProviderName;
  configured: boolean;
  maskedKey: string | null;
  keyLast4: string | null;
  status: 'not_configured' | 'untested' | 'connected' | 'invalid' | 'rate_limited';
  lastTestedAt: string | null;
  lastError: string | null;
}

const PROVIDER_META: Record<
  ProviderName,
  { title: string; badge: string; placeholder: string; hint: string }
> = {
  gemini: {
    title: 'Google Gemini',
    badge: 'Primary',
    placeholder: 'AIzaSy...',
    hint: 'Used first for food image & text analysis when routing mode is Automatic.',
  },
  groq: {
    title: 'Groq',
    badge: 'Fallback',
    placeholder: 'gsk_...',
    hint: 'Automatically triggered when Gemini times out, hits rate limits, or fails.',
  },
};

function StatusBadge({ status }: { status: ProviderSummary['status'] }) {
  const styles: Record<ProviderSummary['status'], string> = {
    connected: 'bg-accent text-accent-foreground border-primary/30',
    untested: 'bg-secondary text-secondary-foreground border-border',
    not_configured: 'bg-secondary/60 text-muted-foreground border-border',
    invalid: 'bg-destructive/15 text-destructive border-destructive/30',
    rate_limited: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  };

  const labels: Record<ProviderSummary['status'], string> = {
    connected: 'Connected',
    untested: 'Saved (Untested)',
    not_configured: 'Not Configured',
    invalid: 'Invalid / Error',
    rate_limited: 'Rate Limited',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${styles[status]}`}
    >
      {labels[status]}
    </span>
  );
}

export function AiProvidersPanel() {
  const [aiMode, setAiMode] = useState<AiMode>('auto');
  const [providers, setProviders] = useState<ProviderSummary[]>([]);
  const [inputs, setInputs] = useState<Record<ProviderName, string>>({
    gemini: '',
    groq: '',
  });
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadProviders = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<{ aiMode: AiMode; providers: ProviderSummary[] }>(
        '/ai/providers'
      );
      setAiMode(data.aiMode);
      setProviders(data.providers);
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof ApiClientError ? err.message : 'Unable to load AI providers.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProviders();
  }, [loadProviders]);

  const handleModeChange = async (nextMode: AiMode) => {
    setBusyKey('mode');
    setBanner(null);
    try {
      const data = await apiRequest<{ aiMode: AiMode }>('/ai/mode', {
        method: 'PUT',
        body: { aiMode: nextMode },
      });
      setAiMode(data.aiMode);
      setBanner({ type: 'ok', text: `AI routing mode set to ${nextMode.replace('_', ' ')}.` });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof ApiClientError ? err.message : 'Failed to update AI routing mode.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveKey = async (provider: ProviderName) => {
    const apiKey = inputs[provider].trim();
    if (!apiKey) return;

    setBusyKey(`save-${provider}`);
    setBanner(null);
    try {
      const data = await apiRequest<{ provider: ProviderSummary }>(
        `/ai/providers/${provider}`,
        {
          method: 'PUT',
          body: { apiKey },
        }
      );
      setProviders((prev) =>
        prev.map((p) => (p.provider === provider ? data.provider : p))
      );
      setInputs((prev) => ({ ...prev, [provider]: '' }));
      setBanner({
        type: 'ok',
        text: `${PROVIDER_META[provider].title} key encrypted and saved. Click Test Connection to verify.`,
      });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof ApiClientError ? err.message : 'Failed to save API key.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleTest = async (provider: ProviderName) => {
    setBusyKey(`test-${provider}`);
    setBanner(null);
    try {
      const supplied = inputs[provider].trim();
      const data = await apiRequest<{
        connected: boolean;
        error?: string;
        summary: ProviderSummary | null;
      }>(`/ai/providers/${provider}/test`, {
        method: 'POST',
        body: supplied ? { apiKey: supplied } : {},
      });

      if (data.summary) {
        setProviders((prev) =>
          prev.map((p) => (p.provider === provider ? data.summary! : p))
        );
      }

      if (data.connected) {
        setBanner({
          type: 'ok',
          text: `${PROVIDER_META[provider].title} connection verified successfully.`,
        });
      } else {
        setBanner({
          type: 'err',
          text: data.error || `${PROVIDER_META[provider].title} connection check failed.`,
        });
      }
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof ApiClientError ? err.message : 'Connection test failed.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleDelete = async (provider: ProviderName) => {
    setBusyKey(`del-${provider}`);
    setBanner(null);
    try {
      const data = await apiRequest<{ provider: ProviderSummary }>(
        `/ai/providers/${provider}`,
        { method: 'DELETE' }
      );
      setProviders((prev) =>
        prev.map((p) => (p.provider === provider ? data.provider : p))
      );
      setBanner({ type: 'ok', text: `${PROVIDER_META[provider].title} key revoked.` });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof ApiClientError ? err.message : 'Failed to remove key.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-primary" />
              AI Provider Management
            </CardTitle>
            <CardDescription className="mt-1">
              Bring your own Gemini & Groq API keys. Keys are encrypted with AES-256-GCM at rest
              and never returned to the browser.
            </CardDescription>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="h-4 w-4 text-primary" />
            Encrypted Backend Storage
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {banner ? (
          <div
            className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm ${
              banner.type === 'ok'
                ? 'border-primary/40 bg-accent text-accent-foreground'
                : 'border-destructive/40 bg-destructive/10 text-destructive'
            }`}
          >
            {banner.type === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
        ) : null}

        {/* Routing Mode Selector */}
        <div className="space-y-2">
          <Label>Provider Routing Mode</Label>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {(
              [
                {
                  id: 'auto',
                  title: 'Automatic',
                  desc: 'Gemini primary, auto-fallback to Groq on error or limit',
                },
                {
                  id: 'gemini_only',
                  title: 'Gemini Only',
                  desc: 'Strict Gemini only (never switches to Groq)',
                },
                {
                  id: 'groq_only',
                  title: 'Groq Only',
                  desc: 'Strict Groq only (never switches to Gemini)',
                },
              ] as const
            ).map((opt) => {
              const selected = aiMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={busyKey === 'mode' || loading}
                  onClick={() => handleModeChange(opt.id)}
                  className={`rounded-xl border p-3 text-left transition-all ${
                    selected
                      ? 'border-primary bg-accent/60'
                      : 'border-border bg-secondary/30 hover:bg-secondary/60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">{opt.title}</span>
                    {selected ? (
                      <span className="h-2 w-2 rounded-full bg-primary" />
                    ) : null}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{opt.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Provider Cards */}
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading provider configuration...
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {(['gemini', 'groq'] as ProviderName[]).map((provider) => {
              const summary = providers.find((p) => p.provider === provider) || {
                provider,
                configured: false,
                maskedKey: null,
                keyLast4: null,
                status: 'not_configured' as const,
                lastTestedAt: null,
                lastError: null,
              };
              const meta = PROVIDER_META[provider];

              return (
                <div
                  key={provider}
                  className="rounded-2xl border border-border bg-secondary/25 p-4 space-y-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-sm">{meta.title}</h3>
                        <span className="rounded-md bg-secondary px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                          {meta.badge}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">{meta.hint}</p>
                    </div>
                    <StatusBadge status={summary.status} />
                  </div>

                  {summary.configured && summary.maskedKey ? (
                    <div className="flex items-center justify-between rounded-xl border border-border bg-background/60 px-3 py-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-mono">
                        <KeyRound className="h-3.5 w-3.5 text-primary" />
                        {summary.maskedKey}
                      </span>
                      {summary.lastTestedAt ? (
                        <span className="text-muted-foreground">
                          Tested {new Date(summary.lastTestedAt).toLocaleDateString()}
                        </span>
                      ) : null}
                    </div>
                  ) : null}

                  {summary.lastError ? (
                    <p className="text-xs text-destructive">{summary.lastError}</p>
                  ) : null}

                  <div className="space-y-2">
                    <Label htmlFor={`key-${provider}`} className="text-xs">
                      {summary.configured ? 'Replace API Key' : 'API Key'}
                    </Label>
                    <Input
                      id={`key-${provider}`}
                      type="password"
                      autoComplete="off"
                      placeholder={meta.placeholder}
                      value={inputs[provider]}
                      onChange={(e) =>
                        setInputs((prev) => ({ ...prev, [provider]: e.target.value }))
                      }
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={!inputs[provider].trim() || busyKey !== null}
                      onClick={() => handleSaveKey(provider)}
                    >
                      {busyKey === `save-${provider}` ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : null}
                      {summary.configured ? 'Update Key' : 'Save Key'}
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={
                        (!summary.configured && !inputs[provider].trim()) || busyKey !== null
                      }
                      onClick={() => handleTest(provider)}
                    >
                      {busyKey === `test-${provider}` ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <PlugZap className="h-3.5 w-3.5" />
                      )}
                      Test Connection
                    </Button>

                    {summary.configured ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        disabled={busyKey !== null}
                        onClick={() => handleDelete(provider)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Revoke
                      </Button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
