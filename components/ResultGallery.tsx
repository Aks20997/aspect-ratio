'use client';

import React from 'react';
import { Download, ExternalLink, Image as ImageIcon } from 'lucide-react';
import { PipelineOutput } from '@/lib/pipeline/orchestrator';

interface ResultGalleryProps {
  result: PipelineOutput | null;
}

export default function ResultGallery({ result }: ResultGalleryProps) {
  if (!result) return null;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Summary Header Card */}
      <div className="bg-white/[0.02] border border-white/5 rounded-3xl p-6 backdrop-blur-md flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold text-white tracking-wide">Generated Ratios</h3>
          <p className="text-xs text-zinc-400 mt-1">
            PSD contains {result.layersCount} visible layers adapted from original {result.originalDimensions.width}x{result.originalDimensions.height} canvas.
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-zinc-400">
          <div className="flex items-center gap-1.5 bg-zinc-900 px-3 py-1.5 rounded-lg border border-white/5">
            <ImageIcon className="w-4 h-4 text-violet-400" />
            <span>PSD Input Verified</span>
          </div>
        </div>
      </div>

      {/* Grid Outcomes */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {result.outputs.map((out) => {
          const ratioName =
            out.ratio === '9x16' ? '9:16 Story / Reel' :
            out.ratio === '4x5' ? '4:5 Social Feed' :
            '16:9 Landscape Video';

          const ratioAspectClass =
            out.ratio === '9x16' ? 'aspect-[9/16]' :
            out.ratio === '4x5' ? 'aspect-[4/5]' :
            'aspect-[16/9]';

          return (
            <div
              key={out.ratio}
              className="bg-white/[0.02] border border-white/5 rounded-3xl overflow-hidden backdrop-blur-md flex flex-col group hover:border-violet-500/25 transition-all duration-300 shadow-xl"
            >
              {/* Image Preview Window */}
              <div className="relative w-full bg-zinc-950 flex items-center justify-center overflow-hidden border-b border-white/5">
                <div className={`w-full max-h-[420px] ${ratioAspectClass} relative flex items-center justify-center p-2`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={out.url}
                    alt={ratioName}
                    className="w-full h-full object-contain rounded-xl hover:scale-[1.02] transition-transform duration-300 cursor-zoom-in"
                    onClick={() => window.open(out.url, '_blank')}
                  />
                </div>
              </div>

              {/* Detail Info footer */}
              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div>
                  <h4 className="text-sm font-semibold text-white tracking-wide">{ratioName}</h4>
                  <p className="text-[10px] font-mono text-zinc-500 mt-1 flex items-center gap-1">
                    <span>Dimensions: {out.width} x {out.height}</span>
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={out.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 bg-zinc-900/60 border border-white/5 hover:border-white/15 hover:bg-zinc-800 text-zinc-300 font-medium py-2 rounded-lg text-xs transition-all active:scale-95"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Preview
                  </a>
                  <a
                    href={out.url}
                    download={out.filename}
                    className="flex items-center justify-center gap-1.5 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-medium py-2 rounded-lg text-xs shadow-lg hover:shadow-violet-500/10 transition-all active:scale-95"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </a>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Simulated update: feat: design responsive result gallery component

// Simulated update: feat: design responsive result gallery component
