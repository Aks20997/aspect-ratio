'use client';

import React from 'react';
import Link from 'next/link';
import SettingsForm from '@/components/SettingsForm';
import { ArrowLeft, Sliders } from 'lucide-react';

export default function SettingsPage() {
  return (
    <main className="min-h-screen bg-slate-950 text-zinc-100 flex flex-col items-center py-12 px-4 sm:px-6 lg:px-8 font-sans selection:bg-violet-500/30 selection:text-violet-200">
      {/* Background Decorative Gradients */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-violet-600/10 rounded-full blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-10 right-1/4 w-96 h-96 bg-indigo-600/10 rounded-full blur-[120px] pointer-events-none"></div>

      <div className="w-full max-w-3xl relative z-10">
        {/* Navigation / Header */}
        <div className="flex items-center justify-between mb-8">
          <Link
            href="/"
            className="flex items-center gap-2 text-zinc-400 hover:text-white transition-colors text-sm font-medium"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Dashboard
          </Link>
          <div className="flex items-center gap-2 text-zinc-500 text-xs">
            <Sliders className="w-4 h-4" />
            <span>AI Provider Configuration</span>
          </div>
        </div>

        {/* Title */}
        <div className="mb-10 text-center sm:text-left">
          <h1 className="text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-white via-zinc-200 to-zinc-400 tracking-tight mb-3">
            AI Service Keys
          </h1>
          <p className="text-zinc-400 text-sm max-w-xl">
            Configure local credentials for LLMs and Visual generation. API keys are kept safely in your browser and used only to request completion APIs.
          </p>
        </div>

        {/* Settings Form Container */}
        <div className="bg-white/[0.02] border border-white/5 rounded-3xl p-6 sm:p-8 backdrop-blur-2xl shadow-2xl shadow-black/50">
          <SettingsForm />
        </div>
      </div>
    </main>
  );
}
