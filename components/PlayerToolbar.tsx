'use client';

import { useRef, useState, useEffect, useCallback } from 'react';
import {
  DisplayMode,
  ColorMode,
  COLOR_MODE_LABELS,
  CustomEyeColors,
} from '@/lib/anaglyphShader';
import { CustomEyeColorPicker } from './CustomEyeColorPicker';

interface Props {
  displayMode: DisplayMode;
  colorMode: ColorMode;
  customColors: CustomEyeColors;
  onDisplayMode: (m: DisplayMode) => void;
  onColorMode: (m: ColorMode) => void;
  onCustomColorsChange: (colors: CustomEyeColors) => void;
  onDropdownOpenChange?: (open: boolean) => void;
  filename?: string;
  visible: boolean;
}

const DISPLAY_MODES: { value: DisplayMode; label: string; key: string; desc: string }[] = [
  { value: 'normal', label: 'Normal', key: '1', desc: 'Standard playback' },
  { value: 'hsbs',   label: 'HSBS',   key: '2', desc: 'Half Side-by-Side 3D' },
  { value: 'vsbs',   label: 'VSBS',   key: '3', desc: 'Vertical Side-by-Side 3D' },
];

// Color modes shown in the dropdown — in order
const COLOR_MODES: ColorMode[] = [
  'off',
  'original',
  'red-cyan',
  'yellow-magenta',
  'green-magenta',
  'amber-blue',
  'custom',
];

// Lens colors for the glasses icon preview
const PRESET_LENS_COLORS: Record<Exclude<ColorMode, 'custom'>, [string, string]> = {
  off:              ['#ffffff30', '#ffffff30'],
  original:         ['#ffffff90', '#ffffff90'],
  'red-cyan':       ['#ef444490', '#22d3ee90'],
  'yellow-magenta': ['#facc1590', '#e879f990'],
  'green-magenta':  ['#22c55e90', '#e879f990'],
  'amber-blue':     ['#f59e0b90', '#3b82f690'],
};

function getLensColors(mode: ColorMode, customColors: CustomEyeColors): [string, string] {
  if (mode === 'custom') {
    return [`${customColors.left}cc`, `${customColors.right}cc`];
  }
  return PRESET_LENS_COLORS[mode];
}

function GlassesIcon({ left, right }: { left: string; right: string }) {
  return (
    <svg width="20" height="13" viewBox="0 0 32 18" fill="none">
      <rect x="1" y="2" width="12" height="13" rx="3" fill={left} stroke="white" strokeOpacity="0.18" strokeWidth="0.75" />
      <rect x="19" y="2" width="12" height="13" rx="3" fill={right} stroke="white" strokeOpacity="0.18" strokeWidth="0.75" />
      <path d="M13 8.5h6" stroke="white" strokeOpacity="0.4" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function PlayerToolbar({
  displayMode,
  colorMode,
  customColors,
  onDisplayMode,
  onColorMode,
  onCustomColorsChange,
  onDropdownOpenChange,
  filename,
  visible,
}: Props) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const is3DActive = colorMode !== 'off';
  const [lensL, lensR] = getLensColors(colorMode, customColors);

  const closeDropdown = useCallback(() => {
    setDropdownOpen(false);
    onDropdownOpenChange?.(false);
  }, [onDropdownOpenChange]);

  // Close dropdown on outside click
  useEffect(() => {
    if (!dropdownOpen) return;
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        closeDropdown();
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [dropdownOpen, closeDropdown]);

  const handleColorSelect = (mode: ColorMode) => {
    onColorMode(mode);
    if (mode === 'custom') {
      setDropdownOpen(true);
      onDropdownOpenChange?.(true);
      return;
    }
    closeDropdown();
  };

  // If user clicks 3D button while dropdown is closed and mode is 'off',
  // jump straight to 'original' as a convenient default
  const handleGlassesClick = () => {
    if (!is3DActive) {
      onColorMode('original');
    }
    const next = !dropdownOpen;
    setDropdownOpen(next);
    onDropdownOpenChange?.(next);
  };

  return (
    <div
      className={`
        absolute top-0 left-0 right-0 flex items-start justify-between p-3 gap-3
        transition-all duration-300 ease-out
        ${dropdownOpen ? 'z-40' : 'z-20'}
        ${visible ? 'opacity-100' : 'opacity-0 pointer-events-none'}
      `}
    >
      {/* Top gradient */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/20 to-transparent rounded-t-2xl pointer-events-none" />

      {/* Filename */}
      <div className="relative min-w-0">
        {filename && (
          <p className="text-white/40 text-xs truncate max-w-[220px] font-mono" title={filename}>
            {filename}
          </p>
        )}
      </div>

      {/* Right controls */}
      <div className="relative flex items-center gap-2 ml-auto">

        {/* Display mode pill group */}
        <div className="flex items-center bg-black/50 backdrop-blur-md border border-white/10 rounded-xl p-0.5 gap-0.5">
          {DISPLAY_MODES.map(({ value, label, key, desc }) => (
            <button
              key={value}
              onClick={() => onDisplayMode(value)}
              title={`${desc} (${key})`}
              className={`
                relative px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-150
                ${displayMode === value
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/30'
                  : 'text-white/50 hover:text-white/80 hover:bg-white/10'
                }
              `}
            >
              {label}
              {displayMode === value && value !== 'normal' && (
                <span className="absolute -top-1 -right-1 w-2 h-2 bg-cyan-400 rounded-full animate-pulse" />
              )}
            </button>
          ))}
        </div>

        {/* 3D glasses button + dropdown */}
        <div ref={dropdownRef} className="relative">
          <button
            onClick={handleGlassesClick}
            title="3D merge mode"
            className={`
              flex items-center gap-2 pl-2.5 pr-3 py-1.5 rounded-xl text-xs font-medium
              bg-black/50 backdrop-blur-md border transition-all duration-150 select-none
              ${is3DActive
                ? 'border-white/25 text-white'
                : 'border-white/10 text-white/45 hover:text-white/70 hover:border-white/20'
              }
            `}
          >
            <GlassesIcon left={lensL} right={lensR} />
            <span className="hidden sm:inline">
              {is3DActive ? COLOR_MODE_LABELS[colorMode] : '3D'}
            </span>
            {/* Chevron */}
            <svg
              width="10" height="10" viewBox="0 0 10 10" fill="currentColor"
              className={`opacity-40 transition-transform duration-150 ${dropdownOpen ? 'rotate-180' : ''}`}
            >
              <path d="M2 3.5l3 3 3-3" stroke="currentColor" strokeWidth="1.5"
                strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </svg>
          </button>

          {/* Dropdown panel */}
          {dropdownOpen && (
            <div
              className={`
                absolute right-0 top-full mt-1.5 z-50
                bg-black/90 backdrop-blur-xl border border-white/15 rounded-xl
                overflow-hidden shadow-2xl shadow-black/70
                flex flex-col sm:flex-row max-h-[75vh] overflow-y-auto sm:overflow-visible
                ${colorMode === 'custom' ? 'w-68 sm:w-auto' : 'w-48'}
              `}
            >
              <div className={`py-1 ${colorMode === 'custom' ? 'sm:w-44 shrink-0' : 'w-full'}`}>
                {COLOR_MODES.map((mode) => {
                  const [l, r] = getLensColors(mode, customColors);
                  const isActive = colorMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => handleColorSelect(mode)}
                      className={`
                        w-full flex items-center gap-2.5 px-3 py-2 text-xs text-left
                        transition-colors duration-100
                        ${mode === 'custom' ? 'border-t border-white/10 mt-0.5 pt-2.5' : ''}
                        ${isActive
                          ? 'bg-white/10 text-white'
                          : 'text-white/55 hover:bg-white/8 hover:text-white/85'
                        }
                      `}
                    >
                      <GlassesIcon left={l} right={r} />
                      <span className="flex-1 whitespace-nowrap">{COLOR_MODE_LABELS[mode]}</span>
                      {isActive && (
                        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                          <path d="M2 6l3 3 5-5" stroke="#6366f1" strokeWidth="1.5"
                            strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </button>
                  );
                })}
              </div>

              {colorMode === 'custom' && (
                <div className="border-t sm:border-t-0 sm:border-l border-white/10">
                  <CustomEyeColorPicker
                    customColors={customColors}
                    onChange={onCustomColorsChange}
                  />
                </div>
              )}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
