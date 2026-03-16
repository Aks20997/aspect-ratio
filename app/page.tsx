'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Uploader from '@/components/Uploader';
import ProjectConfig from '@/components/ProjectConfig';
import ProgressTracker from '@/components/ProgressTracker';
import ResultGallery from '@/components/ResultGallery';
import { getActiveCredentialsHeader } from '@/lib/storage/clientPrefs';
import { ParsedPsd } from '@/lib/psd/parser';
import { PipelineOutput } from '@/lib/pipeline/orchestrator';
import { Layers, Settings, HelpCircle, RefreshCw } from 'lucide-react';

export default function Home() {
  const [psdDetails, setPsdDetails] = useState<{
    filename: string;
    filePath: string;
    metadata: ParsedPsd;
  } | null>(null);

  const [logs, setLogs] = useState<string[]>([]);
  const [pipelineStatus, setPipelineStatus] = useState<'idle' | 'running' | 'success' | 'error'>('idle');
  const [pipelineResult, setPipelineResult] = useState<PipelineOutput | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const handleUploadStart = () => {
    setPsdDetails(null);
    setLogs([]);
    setPipelineStatus('idle');
    setPipelineResult(null);
    setErrorMessage('');
  };

  const handleUploadSuccess = (data: { filename: string; filePath: string; metadata: ParsedPsd }) => {
    setPsdDetails(data);
  };

  const handleStartGeneration = async (config: {
    analysisProviderId: string;
    analysisModelId: string;
    generationProviderId: string;
    generationModelId: string;
    targetRatios: string[];
  }) => {
    if (!psdDetails) return;

    setLogs(['Initiating aspect ratio adaptation job...']);
    setPipelineStatus('running');
    setPipelineResult(null);
    setErrorMessage('');

    try {
      // Load stored API keys from localStorage headers
      const credentialsHeaders = JSON.parse(getActiveCredentialsHeader());

      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...credentialsHeaders,
        },
        body: JSON.stringify({
          filePath: psdDetails.filePath,
          ...config,
        }),
      });

      if (!response.body) {
        throw new Error('Readable stream response body not supported by the browser.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let streamBuffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        streamBuffer += decoder.decode(value, { stream: true });
        const lines = streamBuffer.split('\n\n');
        
        // Save trailing incomplete lines back into the buffer
        streamBuffer = lines.pop() || '';

        for (const line of lines) {
          if (line.trim().startsWith('data: ')) {
            try {
              const payload = JSON.parse(line.trim().substring(6));
              
              if (payload.status === 'progress') {
                setLogs((prev) => [...prev, payload.message]);
              } else if (payload.status === 'complete') {
                setPipelineResult(payload.data);
                setPipelineStatus('success');
              } else if (payload.status === 'error') {
                setErrorMessage(payload.message);
                setPipelineStatus('error');
              }
            } catch (jsonErr) {
              console.error('Error parsing SSE event data stream:', jsonErr);
            }
          }
        }
      }
    } catch (err: any) {
      console.error('Generation pipeline run failed:', err);
      setErrorMessage(err.message || 'An unexpected server error occurred.');
      setPipelineStatus('error');
    }
  };

  return (
    <main className="min-h-screen bg-slate-950 text-zinc-100 flex flex-col py-10 px-4 sm:px-6 lg:px-8 font-sans relative select-none selection:bg-violet-500/30 selection:text-violet-200">
      {/* Absolute Ambient Background Lights */}
      <div className="absolute top-0 right-1/4 w-[500px] h-[500px] bg-violet-600/5 rounded-full blur-[160px] pointer-events-none"></div>
      <div className="absolute bottom-20 left-1/4 w-[500px] h-[500px] bg-indigo-600/5 rounded-full blur-[160px] pointer-events-none"></div>

      <div className="max-w-7xl w-full mx-auto relative z-10 space-y-10 flex-1 flex flex-col">
        {/* Navigation Bar */}
        <header className="flex items-center justify-between border-b border-white/5 pb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-violet-500/20">
              <Layers className="w-5.5 h-5.5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-wide text-white font-heading">
                AdaptRatio
              </h1>
              <span className="text-[10px] font-bold text-violet-400 uppercase tracking-widest">
                PSD Aspect Ratio Adapter
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <Link
              href="/settings"
              className="flex items-center gap-1.5 text-xs font-semibold text-zinc-400 hover:text-white transition-colors bg-zinc-900/50 border border-white/5 hover:border-white/10 px-4 py-2 rounded-xl backdrop-blur"
            >
              <Settings className="w-4 h-4 text-zinc-400" />
              API Settings
            </Link>
          </div>
        </header>

        {/* Dashboard Grid Container */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 flex-1">
          {/* Left Panel: Upload & Settings (Spans 1 Column) */}
          <div className="space-y-6 lg:col-span-1">
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-white tracking-wide font-heading">Upload Creative</h2>
              <p className="text-xs text-zinc-400">
                Load a layered Photoshop PSD containing visible branding, visuals, and copy.
              </p>
            </div>

            <Uploader
              onUploadStart={handleUploadStart}
              onUploadSuccess={handleUploadSuccess}
            />

            <ProjectConfig
              onStartGeneration={handleStartGeneration}
              isGenerating={pipelineStatus === 'running'}
              hasFile={psdDetails !== null}
            />

            <ProgressTracker
              logs={logs}
              status={pipelineStatus}
              errorMessage={errorMessage}
            />
          </div>

          {/* Right Panel: Outcomes Gallery (Spans 2 Columns) */}
          <div className="lg:col-span-2 space-y-6 flex flex-col">
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-white tracking-wide font-heading flex items-center gap-2">
                Conversion Panel
                {pipelineStatus === 'running' && (
                  <RefreshCw className="w-4 h-4 text-violet-400 animate-spin" />
                )}
              </h2>
              <p className="text-xs text-zinc-400">
                View adapted formats mapping elements to standard social formats without distortion.
              </p>
            </div>

            <div className="flex-1 border border-white/5 rounded-3xl bg-white/[0.01] p-6 flex flex-col items-center justify-center min-h-[400px]">
              {pipelineStatus === 'idle' && !psdDetails && (
                <div className="text-center max-w-sm space-y-3">
                  <div className="mx-auto w-12 h-12 rounded-xl bg-zinc-900 border border-white/5 flex items-center justify-center text-zinc-500">
                    <HelpCircle className="w-6 h-6" />
                  </div>
                  <h3 className="text-sm font-semibold text-zinc-300">No PSD File Uploaded</h3>
                  <p className="text-xs text-zinc-500 leading-relaxed">
                    Upload a design file in the left panel to initialize layout analysis and generate responsive social creatives.
                  </p>
                </div>
              )}

              {psdDetails && pipelineStatus === 'idle' && (
                <div className="text-center max-w-sm space-y-3">
                  <div className="mx-auto w-12 h-12 rounded-xl bg-zinc-900 border border-white/5 flex items-center justify-center text-zinc-500">
                    <Layers className="w-6 h-6 text-violet-400" />
                  </div>
                  <h3 className="text-sm font-semibold text-zinc-300">File Loaded & Verified</h3>
                  <p className="text-xs text-zinc-500 leading-relaxed">
                    PSD contains dimensions of {psdDetails.metadata.width}x{psdDetails.metadata.height}. Configure models and target aspect ratios in the options panel, then click "Start Adaptations".
                  </p>
                </div>
              )}

              {pipelineStatus === 'running' && (
                <div className="text-center space-y-4">
                  <div className="relative flex items-center justify-center w-16 h-16 mx-auto">
                    <div className="absolute inset-0 rounded-full border-t-2 border-b-2 border-violet-500 animate-spin"></div>
                    <Layers className="w-6 h-6 text-violet-400" />
                  </div>
                  <h3 className="text-sm font-semibold text-zinc-300">Processing Pipeline</h3>
                  <p className="text-xs text-zinc-500 max-w-xs leading-relaxed">
                    Vision AI is parsing layout hierarchies, reasoning bounds, and rendering new creatives. This may take up to a minute.
                  </p>
                </div>
              )}

              {pipelineStatus === 'success' && pipelineResult && (
                <div className="w-full">
                  <ResultGallery result={pipelineResult} />
                </div>
              )}

              {pipelineStatus === 'error' && (
                <div className="text-center max-w-sm space-y-3">
                  <h3 className="text-sm font-semibold text-rose-400">Execution Blocked</h3>
                  <p className="text-xs text-zinc-500 leading-relaxed">
                    An error occurred during visual parsing. Review your API keys and connection settings, then try again.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer className="text-center text-[10px] text-zinc-600 border-t border-white/5 pt-6 mt-auto">
          &copy; 2026 AdaptRatio Inc. AI-Powered Creative Studio. All rights reserved.
        </footer>
      </div>
    </main>
  );
}

// Simulated update: feat: setup basic layout structure

// Simulated update: feat: integrate image uploader with dashboard UI

// Simulated update: feat: setup basic layout structure

// Simulated update: feat: integrate image uploader with dashboard UI
