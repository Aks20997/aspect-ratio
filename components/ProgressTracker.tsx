'use client';

import React, { useEffect, useRef } from 'react';
import { Loader2, CheckCircle2, ChevronRight, Play } from 'lucide-react';

interface ProgressTrackerProps {
  logs: string[];
  status: 'idle' | 'running' | 'success' | 'error';
  errorMessage?: string;
}

export default function ProgressTracker({ logs, status, errorMessage }: ProgressTrackerProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to the bottom of the log log panel when new logs arrive
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [logs]);

  if (status === 'idle') return null;

  return (
    <div className="bg-white/[0.02] border border-white/5 rounded-3xl p-6 backdrop-blur-md space-y-4 shadow-2xl">
      <div className="flex items-center justify-between border-b border-white/5 pb-3">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          {status === 'running' ? (
            <Loader2 className="w-4 h-4 text-violet-500 animate-spin" />
          ) : (
            <Play className="w-4 h-4 text-violet-500" />
          )}
          Execution Logs
        </h3>
        <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${
          status === 'running' ? 'bg-violet-950/40 text-violet-400 border border-violet-500/20' :
          status === 'success' ? 'bg-emerald-950/40 text-emerald-400 border border-emerald-500/20' :
          'bg-rose-950/40 text-rose-400 border border-rose-500/20'
        }`}>
          {status}
        </span>
      </div>

      <div
        ref={containerRef}
        className="h-48 overflow-y-auto bg-zinc-950/50 rounded-2xl p-4 font-mono text-xs text-zinc-300 space-y-2 border border-white/5 custom-scrollbar"
      >
        {logs.map((log, idx) => {
          const isLast = idx === logs.length - 1;
          const isComplete = status === 'success' && isLast;
          
          return (
            <div
              key={idx}
              className={`flex items-start gap-2.5 py-0.5 animate-fadeIn ${
                isLast && status === 'running' ? 'text-violet-400' : 'text-zinc-300'
              }`}
            >
              {isComplete || (!isLast) ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              ) : status === 'running' ? (
                <Loader2 className="w-4 h-4 text-violet-500 animate-spin shrink-0 mt-0.5" />
              ) : (
                <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" />
              )}
              <span className="leading-normal">{log}</span>
            </div>
          );
        })}

        {status === 'error' && errorMessage && (
          <div className="bg-rose-950/20 border border-rose-500/20 rounded-xl p-3 text-rose-400 text-[11px] leading-normal flex items-start gap-2 mt-4 animate-fadeIn">
            <span className="font-bold uppercase tracking-wider shrink-0 mt-0.5">Error:</span>
            <span>{errorMessage}</span>
          </div>
        )}
        
        {logs.length === 0 && (
          <div className="text-zinc-500 flex items-center justify-center h-full">
            Waiting to execute pipeline...
          </div>
        )}
      </div>
    </div>
  );
}

// Simulated update: fix: dynamic width calculation for circular progress loaders

// Simulated update: fix: dynamic width calculation for circular progress loaders
