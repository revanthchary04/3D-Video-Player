'use client';

import { useRef, useState, useCallback, useEffect } from 'react';

interface FileDropZoneProps {
  onFile: (url: string, filename: string) => void;
}

export function FileDropZone({ onFile }: FileDropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const processFile = useCallback((file: File) => {
    setErrorMsg(null);
    if (!file) return;

    try {
      const url = URL.createObjectURL(file);
      onFile(url, file.name);
    } catch (err) {
      console.error('Failed to create object URL:', err);
      setErrorMsg('Could not open this video file. Please try another file.');
    }
  }, [onFile]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
    // Reset so same file can be selected again
    e.target.value = '';
  };

  // Prevent browser default file open behavior when dragging outside zone
  useEffect(() => {
    const onWindowDrag = (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('dragover', onWindowDrag);
    window.addEventListener('drop', onWindowDrag);
    return () => {
      window.removeEventListener('dragover', onWindowDrag);
      window.removeEventListener('drop', onWindowDrag);
    };
  }, []);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    // Only set dragging to false if we leave the dropzone element itself
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = e.dataTransfer?.files;
    if (files && files.length > 0) {
      processFile(files[0]);
    }
  };

  const handleOpenPicker = (e: React.MouseEvent) => {
    // If clicked on an interactive button or fallback
    inputRef.current?.click();
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#0a0a0f] px-4 py-8 select-none">
      {/* Header */}
      <div className="mb-8 text-center animate-fade-in">
        <div className="inline-flex items-center gap-3 mb-2">
          <span className="text-4xl filter drop-shadow-md">🎬</span>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white bg-gradient-to-r from-white via-indigo-200 to-cyan-300 bg-clip-text text-transparent">
            3D Player
          </h1>
        </div>
        <p className="text-sm text-white/50 max-w-sm mx-auto">
          Offline · Canvas-rendered · HSBS / VSBS · 3D Anaglyph & Stereo
        </p>
      </div>

      {/* Main Drop Area */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={handleOpenPicker}
        className={`
          relative w-full max-w-xl aspect-video rounded-2xl border-2 border-dashed
          flex flex-col items-center justify-center p-6 gap-4 cursor-pointer
          transition-all duration-200 group
          ${isDragging
            ? 'border-cyan-400 bg-cyan-500/10 scale-[1.02] shadow-2xl shadow-cyan-500/20'
            : 'border-white/15 bg-white/[0.03] hover:border-indigo-400/60 hover:bg-white/[0.06] hover:shadow-2xl hover:shadow-indigo-500/10'
          }
        `}
      >
        {/* Hidden Native File Input */}
        <input
          ref={inputRef}
          type="file"
          accept="video/*,.mp4,.webm,.mkv,.avi,.mov,.m4v,.ts,.flv,.wmv,.3gp,.ogv"
          style={{ display: 'none' }}
          onChange={handleInputChange}
          tabIndex={-1}
        />

        {/* Hover / Drag Glow */}
        <div className={`
          absolute inset-0 rounded-2xl transition-opacity duration-300 pointer-events-none
          ${isDragging ? 'bg-cyan-500/5 opacity-100' : 'bg-indigo-500/5 opacity-0 group-hover:opacity-100'}
        `} />

        {/* Icon */}
        <div className={`
          text-5xl transition-all duration-200 pointer-events-none
          ${isDragging ? 'scale-125 rotate-3' : 'group-hover:scale-110'}
        `}>
          {isDragging ? '📂' : '🎥'}
        </div>

        {/* Instructions */}
        <div className="text-center pointer-events-none">
          <p className="text-white font-semibold text-lg mb-1">
            {isDragging ? 'Drop video file here' : 'Drop your video here'}
          </p>
          <p className="text-white/40 text-sm">
            or <span className="text-indigo-400 font-medium underline underline-offset-4 group-hover:text-indigo-300 transition-colors">click anywhere to browse</span>
          </p>
        </div>

        {/* Action Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            inputRef.current?.click();
          }}
          className="mt-1 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white font-medium text-xs tracking-wide shadow-lg shadow-indigo-600/30 transition-all duration-150 flex items-center gap-2 pointer-events-auto"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="17 8 12 3 7 8"/>
            <line x1="12" y1="3" x2="12" y2="15"/>
          </svg>
          Open Video File
        </button>

        {/* Supported Formats */}
        <div className="flex flex-wrap justify-center gap-1.5 mt-2 pointer-events-none">
          {['MP4', 'WebM', 'MOV', 'MKV', 'AVI', 'HSBS 3D', 'VSBS 3D'].map(fmt => (
            <span
              key={fmt}
              className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white/10 text-white/60 border border-white/5"
            >
              {fmt}
            </span>
          ))}
        </div>
      </div>

      {/* Error Alert if any */}
      {errorMsg && (
        <div className="mt-4 px-4 py-2 rounded-lg bg-red-500/20 border border-red-500/40 text-red-300 text-xs flex items-center gap-2">
          <span>⚠️</span>
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Privacy Guarantee */}
      <div className="mt-8 flex items-center gap-2 text-white/30 text-xs">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
          <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
        </svg>
        <span>100% Private & Offline — video files are played locally and never uploaded</span>
      </div>
    </div>
  );
}
