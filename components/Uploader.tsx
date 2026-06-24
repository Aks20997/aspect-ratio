'use client';

import React, { useState, useRef } from 'react';
import { UploadCloud, FileImage, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { ParsedPsd } from '@/lib/psd/parser';

interface UploaderProps {
  onUploadSuccess: (data: { filename: string; filePath: string; metadata: ParsedPsd }) => void;
  onUploadStart: () => void;
}

export default function Uploader({ onUploadSuccess, onUploadStart }: UploaderProps) {
  const [isDragActive, setIsDragActive] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle');
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setIsDragActive(true);
    } else if (e.type === 'dragleave') {
      setIsDragActive(false);
    }
  };

  const validateAndUpload = (selectedFile: File) => {
    // PSD files have application/x-photoshop or application/photoshop type, or .psd extension
    const extension = selectedFile.name.split('.').pop()?.toLowerCase();
    if (extension !== 'psd' && extension !== 'jpg' && extension !== 'jpeg') {
      setErrorMessage('Please select a valid Photoshop (.psd) or JPEG (.jpg, .jpeg) file.');
      setStatus('error');
      return;
    }

    const MAX_SIZE = 100 * 1024 * 1024; // 100MB
    if (selectedFile.size > MAX_SIZE) {
      setErrorMessage('File size exceeds the 100MB limit.');
      setStatus('error');
      return;
    }

    setFile(selectedFile);
    uploadFile(selectedFile);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndUpload(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      validateAndUpload(e.target.files[0]);
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const uploadFile = (fileToUpload: File) => {
    onUploadStart();
    setStatus('uploading');
    setProgress(0);

    const xhr = new XMLHttpRequest();
    const formData = new FormData();
    formData.append('file', fileToUpload);

    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable) {
        const percentComplete = Math.round((e.loaded / e.total) * 100);
        setProgress(percentComplete);
      }
    });

    xhr.addEventListener('load', () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const response = JSON.parse(xhr.responseText);
          setStatus('success');
          onUploadSuccess(response);
        } catch (err) {
          setErrorMessage('Failed to parse upload server response.');
          setStatus('error');
        }
      } else {
        try {
          const response = JSON.parse(xhr.responseText);
          setErrorMessage(response.error || 'Server error occurred during upload.');
        } catch {
          setErrorMessage(`Upload failed with status ${xhr.status}`);
        }
        setStatus('error');
      }
    });

    xhr.addEventListener('error', () => {
      setErrorMessage('Network connection error during upload.');
      setStatus('error');
    });

    xhr.open('POST', '/api/upload');
    xhr.send(formData);
  };

  return (
    <div className="w-full">
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept=".psd,.jpg,.jpeg"
        className="hidden"
      />

      <div
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        onClick={status === 'idle' || status === 'error' ? triggerFileInput : undefined}
        className={`relative group rounded-3xl border-2 border-dashed p-10 flex flex-col items-center justify-center cursor-pointer transition-all duration-300 ${
          isDragActive
            ? 'border-violet-500 bg-violet-950/10 shadow-[0_0_25px_rgba(139,92,246,0.15)] scale-[1.01]'
            : 'border-white/10 hover:border-violet-500/50 hover:bg-white/[0.01]'
        }`}
      >
        {status === 'idle' && (
          <div className="text-center space-y-4">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-zinc-900/80 border border-white/5 flex items-center justify-center group-hover:scale-110 group-hover:border-violet-500/30 group-hover:bg-violet-950/10 transition-all duration-300">
              <UploadCloud className="w-8 h-8 text-zinc-400 group-hover:text-violet-400 transition-colors" />
            </div>
            <div>
              <p className="text-zinc-200 font-medium">Drag & drop your PSD or JPG file here</p>
              <p className="text-zinc-400 text-xs mt-1">or click to browse from files (Max 100MB)</p>
            </div>
          </div>
        )}

        {status === 'uploading' && (
          <div className="w-full text-center space-y-4 py-4">
            <div className="mx-auto w-12 h-12 flex items-center justify-center">
              <Loader2 className="w-8 h-8 text-violet-500 animate-spin" />
            </div>
            <div className="max-w-xs mx-auto space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-zinc-400">
                <span>Uploading {file?.name}</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full bg-zinc-900 rounded-full h-2 overflow-hidden border border-white/5">
                <div
                  className="bg-gradient-to-r from-violet-600 to-indigo-600 h-2 rounded-full transition-all duration-200"
                  style={{ width: `${progress}%` }}
                ></div>
              </div>
            </div>
          </div>
        )}

        {status === 'success' && (
          <div className="text-center space-y-4">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-emerald-950/20 border border-emerald-500/20 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-400" />
            </div>
            <div>
              <p className="text-zinc-200 font-medium">{file?.name}</p>
              <p className="text-emerald-400 text-xs font-medium mt-1 flex items-center justify-center gap-1">
                Successfully uploaded and parsed
              </p>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setStatus('idle');
                setFile(null);
              }}
              className="text-xs text-zinc-400 hover:text-white underline transition-colors"
            >
              Upload another file
            </button>
          </div>
        )}

        {status === 'error' && (
          <div className="text-center space-y-4">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-rose-950/20 border border-rose-500/20 flex items-center justify-center">
              <AlertCircle className="w-8 h-8 text-rose-400" />
            </div>
            <div className="max-w-md">
              <p className="text-zinc-200 font-medium">Upload failed</p>
              <p className="text-rose-400 text-xs font-medium mt-1 leading-relaxed">
                {errorMessage}
              </p>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                triggerFileInput();
              }}
              className="px-4 py-1.5 bg-zinc-900 border border-white/10 hover:border-violet-500/50 hover:bg-violet-950/10 text-xs font-medium rounded-lg text-white transition-all duration-300"
            >
              Try Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// Simulated update: fix: adjust mobile drag-and-drop overlay spacing

// Simulated update: fix: adjust mobile drag-and-drop overlay spacing
