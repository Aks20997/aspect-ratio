'use client';

import React, { useEffect, useState } from 'react';
import { getClientPrefs, saveClientPrefs, ClientPreferences } from '@/lib/storage/clientPrefs';
import { PROVIDER_REGISTRY } from '@/lib/ai/registry';
import { Key, Globe, Eye, EyeOff, Save, CheckCircle, AlertTriangle } from 'lucide-react';

export default function SettingsForm() {
  const [prefs, setPrefs] = useState<ClientPreferences | null>(null);
  const [showKeys, setShowKeys] = useState<Record<string, boolean>>({});
  const [status, setStatus] = useState<'idle' | 'saved' | 'error'>('idle');

  useEffect(() => {
    setPrefs(getClientPrefs());
  }, []);

  const toggleShowKey = (providerId: string) => {
    setShowKeys((prev) => ({ ...prev, [providerId]: !prev[providerId] }));
  };

  const handleEnabledChange = (providerId: keyof ClientPreferences, checked: boolean) => {
    if (!prefs) return;
    setPrefs({
      ...prefs,
      [providerId]: {
        ...prefs[providerId],
        enabled: checked,
      },
    });
  };

  const handleValueChange = (
    providerId: keyof ClientPreferences,
    field: 'apiKey' | 'baseUrl',
    value: string
  ) => {
    if (!prefs) return;
    setPrefs({
      ...prefs,
      [providerId]: {
        ...prefs[providerId],
        [field]: value,
      },
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prefs) return;

    // Validation: if a provider is enabled, it must have an API key configured.
    let hasError = false;
    Object.keys(prefs).forEach((key) => {
      const p = prefs[key as keyof ClientPreferences];
      if (p.enabled && !p.apiKey.trim()) {
        hasError = true;
      }
    });

    if (hasError) {
      setStatus('error');
      setTimeout(() => setStatus('idle'), 4000);
      return;
    }

    saveClientPrefs(prefs);
    setStatus('saved');
    setTimeout(() => setStatus('idle'), 3000);
  };

  if (!prefs) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-violet-500"></div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="space-y-4">
        {Object.entries(PROVIDER_REGISTRY).map(([providerId, config]) => {
          const providerPref = prefs[providerId as keyof ClientPreferences];
          const isShowKey = showKeys[providerId] || false;

          return (
            <div
              key={providerId}
              className={`p-6 rounded-2xl border transition-all duration-300 ${
                providerPref.enabled
                  ? 'bg-violet-950/15 border-violet-500/30 shadow-[0_0_15px_rgba(139,92,246,0.1)]'
                  : 'bg-zinc-900/50 border-white/5 opacity-70 hover:opacity-100'
              } backdrop-blur-md`}
            >
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-lg font-semibold text-white tracking-wide">{config.name}</h3>
                  <p className="text-xs text-zinc-400">
                    Models: {config.models.map((m) => m.name).join(', ')}
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={providerPref.enabled}
                    onChange={(e) =>
                      handleEnabledChange(providerId as keyof ClientPreferences, e.target.checked)
                    }
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-zinc-800 rounded-full peer peer-focus:ring-2 peer-focus:ring-violet-500/50 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-zinc-400 after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-violet-600 peer-checked:after:bg-white"></div>
                </label>
              </div>

              {providerPref.enabled && (
                <div className="space-y-4 animate-fadeIn">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5 flex items-center gap-1.5">
                      <Key className="w-3.5 h-3.5 text-violet-400" />
                      API Key
                    </label>
                    <div className="relative">
                      <input
                        type={isShowKey ? 'text' : 'password'}
                        value={providerPref.apiKey}
                        onChange={(e) =>
                          handleValueChange(
                            providerId as keyof ClientPreferences,
                            'apiKey',
                            e.target.value
                          )
                        }
                        placeholder={`Enter your ${config.name} API Key`}
                        className="w-full bg-zinc-950/50 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500"
                        required={providerPref.enabled}
                      />
                      <button
                        type="button"
                        onClick={() => toggleShowKey(providerId)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white transition-colors"
                      >
                        {isShowKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5 flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-violet-400" />
                      Base URL (Optional Override)
                    </label>
                    <input
                      type="url"
                      value={providerPref.baseUrl || ''}
                      onChange={(e) =>
                        handleValueChange(
                          providerId as keyof ClientPreferences,
                          'baseUrl',
                          e.target.value
                        )
                      }
                      placeholder="e.g. https://api.openai.com/v1"
                      className="w-full bg-zinc-950/50 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500"
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between pt-4">
        {status === 'saved' && (
          <div className="flex items-center gap-2 text-emerald-400 text-sm animate-pulse">
            <CheckCircle className="w-4 h-4" />
            <span>Settings saved successfully!</span>
          </div>
        )}
        {status === 'error' && (
          <div className="flex items-center gap-2 text-rose-400 text-sm animate-pulse">
            <AlertTriangle className="w-4 h-4" />
            <span>Please provide API keys for all enabled providers.</span>
          </div>
        )}
        {status === 'idle' && <div></div>}

        <button
          type="submit"
          className="flex items-center gap-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-medium px-6 py-2.5 rounded-xl shadow-lg hover:shadow-violet-500/20 active:scale-95 transition-all text-sm ml-auto"
        >
          <Save className="w-4 h-4" />
          Save Settings
        </button>
      </div>
    </form>
  );
}
