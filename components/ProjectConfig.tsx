'use client';

import React, { useEffect, useState } from 'react';
import { getAnalysisModels, getGenerationModels, PROVIDER_REGISTRY } from '@/lib/ai/registry';
import { getClientPrefs, ClientPreferences } from '@/lib/storage/clientPrefs';
import { Settings, Play, ShieldAlert, CheckSquare, Square } from 'lucide-react';
import Link from 'next/link';

interface ProjectConfigProps {
  onStartGeneration: (config: {
    analysisProviderId: string;
    analysisModelId: string;
    generationProviderId: string;
    generationModelId: string;
    targetRatios: string[];
  }) => void;
  isGenerating: boolean;
  hasFile: boolean;
}

export default function ProjectConfig({ onStartGeneration, isGenerating, hasFile }: ProjectConfigProps) {
  const [prefs, setPrefs] = useState<ClientPreferences | null>(null);
  const [selectedAnalysis, setSelectedAnalysis] = useState('');
  const [selectedGeneration, setSelectedGeneration] = useState('');
  const [customModelId, setCustomModelId] = useState('');
  const [selectedRatios, setSelectedRatios] = useState<string[]>(['9x16', '4x5', '16x9']);

  useEffect(() => {
    setPrefs(getClientPrefs());
    const models = getAnalysisModels();
    if (models.length > 0) {
      setSelectedAnalysis(`${models[0].providerId}:${models[0].model.id}`);
    }
    const genModels = getGenerationModels();
    if (genModels.length > 0) {
      setSelectedGeneration(`${genModels[0].providerId}:${genModels[0].model.id}`);
    }
  }, []);

  const handleRatioToggle = (ratio: string) => {
    if (selectedRatios.includes(ratio)) {
      setSelectedRatios(selectedRatios.filter((r) => r !== ratio));
    } else {
      setSelectedRatios([...selectedRatios, ratio]);
    }
  };

  const handleRun = () => {
    if (!selectedAnalysis || selectedRatios.length === 0) return;
    
    let [pId, mId] = selectedAnalysis.split(':');
    if (mId === 'custom') {
      mId = customModelId.trim();
      if (!mId) return;
    }

    const [genPId, genMId] = (selectedGeneration || 'openai:gpt-image-2').split(':');

    onStartGeneration({
      analysisProviderId: pId,
      analysisModelId: mId,
      generationProviderId: genPId,
      generationModelId: genMId,
      targetRatios: selectedRatios,
    });
  };

  // Check if credentials exist for the selected analysis model
  const getSelectedProviderError = (): string | null => {
    if (!prefs || !selectedAnalysis) return null;
    const [pId] = selectedAnalysis.split(':');
    const creds = prefs[pId as keyof ClientPreferences];
    if (!creds || !creds.enabled || !creds.apiKey) {
      return `API key for ${PROVIDER_REGISTRY[pId]?.name || pId} is not configured or disabled.`;
    }
    return null;
  };

  const selectedError = getSelectedProviderError();
  const analysisModelsList = getAnalysisModels();

  return (
    <div className="bg-white/[0.02] border border-white/5 rounded-3xl p-6 backdrop-blur-md space-y-6">
      <div className="flex items-center justify-between border-b border-white/5 pb-4">
        <h3 className="text-lg font-semibold text-white flex items-center gap-2">
          <Settings className="w-5 h-5 text-violet-400" />
          Pipeline Options
        </h3>
        <Link
          href="/settings"
          className="text-xs text-violet-400 hover:text-violet-300 transition-colors flex items-center gap-1"
        >
          Manage API Keys &rarr;
        </Link>
      </div>

      {/* Model Selection */}
      <div className="space-y-2">
        <label className="block text-xs font-semibold text-zinc-400">Analysis & Vision Model</label>
        <select
          value={selectedAnalysis}
          onChange={(e) => setSelectedAnalysis(e.target.value)}
          disabled={isGenerating}
          className="w-full bg-zinc-950/80 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 disabled:opacity-50"
        >
          {analysisModelsList.map(({ providerId, model }) => (
            <option key={`${providerId}:${model.id}`} value={`${providerId}:${model.id}`}>
              {PROVIDER_REGISTRY[providerId]?.name} - {model.name}
            </option>
          ))}
        </select>
      </div>

      {selectedAnalysis.endsWith(':custom') && (
        <div className="space-y-2 animate-fadeIn">
          <label className="block text-xs font-semibold text-zinc-400">Custom Google Model ID</label>
          <input
            type="text"
            value={customModelId}
            onChange={(e) => setCustomModelId(e.target.value)}
            disabled={isGenerating}
            placeholder="e.g. gemini-2.0-flash"
            className="w-full bg-zinc-950/80 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500"
          />
        </div>
      )}

      {/* Generation Model Selection */}
      <div className="space-y-2">
        <label className="block text-xs font-semibold text-zinc-400">Image Generation Model</label>
        <select
          value={selectedGeneration}
          onChange={(e) => setSelectedGeneration(e.target.value)}
          disabled={isGenerating}
          className="w-full bg-zinc-950/80 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 disabled:opacity-50"
        >
          {getGenerationModels().map(({ providerId, model }) => (
            <option key={`${providerId}:${model.id}`} value={`${providerId}:${model.id}`}>
              {PROVIDER_REGISTRY[providerId]?.name} - {model.name}
            </option>
          ))}
        </select>
        {selectedGeneration && (
          <p className="text-[10px] text-zinc-500 leading-snug">
            {
              getGenerationModels().find(
                ({ providerId, model }) => `${providerId}:${model.id}` === selectedGeneration
              )?.model.description
            }
          </p>
        )}
      </div>

      {/* Target Ratios */}
      <div className="space-y-3">
        <label className="block text-xs font-semibold text-zinc-400 flex items-center gap-1.5">
          Target Aspect Ratios
        </label>
        <div className="grid grid-cols-3 gap-3">
          {[
            { id: '9x16', label: '9:16 Portrait', desc: 'Story / Reel' },
            { id: '4x5', label: '4:5 Feed', desc: 'Instagram Post' },
            { id: '16x9', label: '16:9 Landscape', desc: 'Presentation' },
          ].map((ratio) => {
            const isSelected = selectedRatios.includes(ratio.id);
            return (
              <button
                key={ratio.id}
                type="button"
                onClick={() => handleRatioToggle(ratio.id)}
                disabled={isGenerating}
                className={`flex flex-col items-center justify-center p-4 rounded-xl border text-center transition-all duration-300 ${
                  isSelected
                    ? 'border-violet-500 bg-violet-950/10 text-white shadow-[0_0_15px_rgba(139,92,246,0.1)]'
                    : 'border-white/5 bg-zinc-900/20 text-zinc-400 hover:border-white/10'
                } disabled:opacity-50`}
              >
                {isSelected ? (
                  <CheckSquare className="w-5 h-5 text-violet-400 mb-2" />
                ) : (
                  <Square className="w-5 h-5 text-zinc-600 mb-2" />
                )}
                <span className="text-xs font-semibold">{ratio.label}</span>
                <span className="text-[10px] text-zinc-500 mt-0.5">{ratio.desc}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* API Key Warnings */}
      {selectedError && (
        <div className="bg-rose-950/20 border border-rose-500/20 rounded-xl p-3 flex items-start gap-2.5">
          <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div className="text-xs text-rose-300 leading-normal">
            <p className="font-semibold">Credentials Required</p>
            <p className="mt-0.5">{selectedError}</p>
          </div>
        </div>
      )}

      {/* Action Button */}
      <button
        onClick={handleRun}
        disabled={isGenerating || !hasFile || selectedRatios.length === 0 || selectedError !== null}
        className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 disabled:from-zinc-800 disabled:to-zinc-800 disabled:text-zinc-600 disabled:cursor-not-allowed text-white font-semibold py-3.5 rounded-xl shadow-lg hover:shadow-violet-500/10 active:scale-98 transition-all text-sm"
      >
        <Play className="w-4 h-4" />
        {isGenerating ? 'Adapting Aspect Ratios...' : 'Start Adaptations'}
      </button>
    </div>
  );
}
