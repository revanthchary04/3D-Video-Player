'use client';

import { useState, useRef, useEffect } from 'react';
import { VideoSizeMode, VIDEO_SIZE_CYCLE, VIDEO_SIZE_LABELS } from '@/lib/anaglyphShader';

interface Props {
  sizeMode: VideoSizeMode;
  zoomLevel: number;
  onSizeModeChange: (mode: VideoSizeMode) => void;
  onZoomChange: (zoom: number) => void;
  onResetZoom: () => void;
}

export function SizeModeIcon({ mode, className = 'w-4 h-4' }: { mode: VideoSizeMode; className?: string }) {
  switch (mode) {
    case 'fit':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <rect x="5" y="7" width="14" height="10" rx="1" strokeDasharray="2 2" />
        </svg>
      );
    case 'stretch':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <path d="M8 12h8m-8 0l2-2m-2 2l2 2m6-2l-2-2m2 2l-2 2" />
        </svg>
      );
    case 'crop':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 2v14a2 2 0 002 2h14" />
          <path d="M18 22V8a2 2 0 00-2-2H2" />
        </svg>
      );
    case '100%':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <text x="12" y="15" fontSize="8" fontWeight="bold" textAnchor="middle" fill="currentColor" stroke="none">1:1</text>
        </svg>
      );
    case '16:9':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="6" width="20" height="12" rx="2" />
          <text x="12" y="14" fontSize="7" fontWeight="bold" textAnchor="middle" fill="currentColor" stroke="none">16:9</text>
        </svg>
      );
    case '4:3':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <text x="12" y="14" fontSize="7" fontWeight="bold" textAnchor="middle" fill="currentColor" stroke="none">4:3</text>
        </svg>
      );
    case 'custom':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
          <line x1="11" y1="8" x2="11" y2="14" />
          <line x1="8" y1="11" x2="14" y2="11" />
        </svg>
      );
  }
}

export function VideoSizingMenu({
  sizeMode,
  zoomLevel,
  onSizeModeChange,
  onZoomChange,
  onResetZoom,
}: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close when clicking outside
  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  // Click on main button: cycle to next mode
  const handleQuickCycle = (e: React.MouseEvent) => {
    e.stopPropagation();
    const curIdx = VIDEO_SIZE_CYCLE.indexOf(sizeMode);
    const nextIdx = (curIdx + 1) % VIDEO_SIZE_CYCLE.length;
    onSizeModeChange(VIDEO_SIZE_CYCLE[nextIdx]);
  };

  const handleToggleDropdown = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsOpen(prev => !prev);
  };

  const zoomPercent = Math.round(zoomLevel * 100);

  return (
    <div ref={menuRef} className="relative">
      {/* MX Player Sizing Button Group */}
      <div className="flex items-center bg-black/40 border border-white/15 rounded-lg overflow-hidden transition-colors hover:border-white/30">
        {/* Quick Cycle Button */}
        <button
          type="button"
          onClick={handleQuickCycle}
          title={`Screen Size: ${VIDEO_SIZE_LABELS[sizeMode]} (Click to cycle, 'Z')`}
          className="flex items-center gap-1.5 px-2 py-1 text-xs text-white/80 hover:text-white hover:bg-white/10 transition-colors"
        >
          <SizeModeIcon mode={sizeMode} className="w-3.5 h-3.5 text-indigo-400" />
          <span className="hidden sm:inline font-medium">{VIDEO_SIZE_LABELS[sizeMode]}</span>
        </button>

        {/* Dropdown trigger arrow */}
        <button
          type="button"
          onClick={handleToggleDropdown}
          title="Video Size & Aspect Ratio Menu"
          className="px-1.5 py-1 text-white/60 hover:text-white hover:bg-white/10 border-l border-white/10 transition-colors"
        >
          <svg
            width="10"
            height="10"
            viewBox="0 0 10 10"
            fill="currentColor"
            className={`transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
          >
            <path
              d="M2 3.5l3 3 3-3"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
        </button>
      </div>

      {/* Popover Menu */}
      {isOpen && (
        <div
          className="
            absolute bottom-full right-0 mb-2 z-50
            w-64 bg-black/90 backdrop-blur-xl border border-white/15 rounded-xl
            shadow-2xl shadow-black/80 overflow-hidden text-xs text-white
            p-2 flex flex-col gap-2
          "
        >
          {/* Header */}
          <div className="flex items-center justify-between px-2 pt-1 pb-1 border-b border-white/10 text-white/50 font-medium text-[11px] uppercase tracking-wider">
            <span>Video Sizing</span>
            <span className="text-[10px] text-indigo-400/80 font-mono">Shortcut: Z</span>
          </div>

          {/* Sizing Modes Grid / List */}
          <div className="flex flex-col gap-0.5">
            {VIDEO_SIZE_CYCLE.map(mode => {
              const isActive = sizeMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    onSizeModeChange(mode);
                    setIsOpen(false);
                  }}
                  className={`
                    w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left transition-colors
                    ${isActive
                      ? 'bg-indigo-600/30 text-white border border-indigo-500/40 font-medium'
                      : 'text-white/70 hover:bg-white/10 hover:text-white border border-transparent'
                    }
                  `}
                >
                  <div className="flex items-center gap-2.5">
                    <SizeModeIcon mode={mode} className={`w-4 h-4 ${isActive ? 'text-indigo-400' : 'text-white/50'}`} />
                    <span>{VIDEO_SIZE_LABELS[mode]}</span>
                  </div>
                  {isActive && (
                    <svg width="14" height="14" viewBox="0 0 12 12" fill="none">
                      <path d="M2 6l3 3 5-5" stroke="#818cf8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>

          {/* Zoom Section */}
          <div className="pt-2 mt-1 border-t border-white/10 flex flex-col gap-1.5 px-2 pb-1">
            <div className="flex items-center justify-between text-white/60 text-[11px]">
              <span>Zoom Scale</span>
              <span className="font-mono text-white font-medium">{zoomPercent}%</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onZoomChange(Math.max(0.25, zoomLevel - 0.1))}
                className="w-6 h-6 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center font-bold text-sm"
                title="Zoom Out (-)"
              >
                -
              </button>
              <input
                type="range"
                min={0.25}
                max={3.0}
                step={0.05}
                value={zoomLevel}
                onChange={e => onZoomChange(parseFloat(e.target.value))}
                className="flex-1 h-1.5 bg-white/20 rounded-full cursor-pointer accent-indigo-500"
              />
              <button
                type="button"
                onClick={() => onZoomChange(Math.min(3.0, zoomLevel + 0.1))}
                className="w-6 h-6 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center font-bold text-sm"
                title="Zoom In (+)"
              >
                +
              </button>
            </div>

            {(zoomLevel !== 1 || sizeMode !== 'fit') && (
              <button
                type="button"
                onClick={() => {
                  onResetZoom();
                  setIsOpen(false);
                }}
                className="mt-1 w-full py-1 text-[11px] text-indigo-400 hover:text-indigo-300 hover:bg-indigo-950/40 rounded transition-colors text-center"
              >
                Reset to Fit & 100% Zoom
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
