'use client';

import { useEffect, useState } from 'react';
import { getClientPrefs, ClientPreferences } from '@/lib/storage/clientPrefs';
import { Settings, Play, ShieldAlert, CheckSquare, Square } from 'lucide-react';

// Fixed pipeline models — analysis/vision runs on GPT-5, image generation on GPT Image 2.
const ANALYSIS_PROVIDER_ID = 'openai';
const ANALYSIS_MODEL_ID = 'gpt-5';
const GENERATION_PROVIDER_ID = 'openai';
const GENERATION_MODEL_ID = 'gpt-image-2';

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
  const [selectedRatios, setSelectedRatios] = useState<string[]>(['9x16', '4x5', '16x9']);

  useEffect(() => {
    setPrefs(getClientPrefs());
  }, []);

  const handleRatioToggle = (ratio: string) => {
    if (selectedRatios.includes(ratio)) {
      setSelectedRatios(selectedRatios.filter((r) => r !== ratio));
    } else {
      setSelectedRatios([...selectedRatios, ratio]);
    }
  };

  const handleRun = () => {
    if (selectedRatios.length === 0) return;

    onStartGeneration({
      analysisProviderId: ANALYSIS_PROVIDER_ID,
      analysisModelId: ANALYSIS_MODEL_ID,
      generationProviderId: GENERATION_PROVIDER_ID,
      generationModelId: GENERATION_MODEL_ID,
      targetRatios: selectedRatios,
    });
  };

  // Gate the run on the OpenAI key being present so we fail clearly up front.
  const getCredentialError = (): string | null => {
    if (!prefs) return null;
    const creds = prefs[ANALYSIS_PROVIDER_ID as keyof ClientPreferences];
    if (!creds || !creds.enabled || !creds.apiKey) {
      return 'OpenAI API key is not configured.';
    }
    return null;
  };

  const selectedError = getCredentialError();

  return (
    <div className="bg-white/[0.02] border border-white/5 rounded-3xl p-6 backdrop-blur-md space-y-6">
      <div className="flex items-center gap-2 border-b border-white/5 pb-4">
        <h3 className="text-lg font-semibold text-white flex items-center gap-2">
          <Settings className="w-5 h-5 text-violet-400" />
          Pipeline Options
        </h3>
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
