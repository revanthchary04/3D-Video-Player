'use client';

import { useState } from 'react';
import { CustomEyeColors } from '@/lib/anaglyphShader';
import { hexToRgb, hsvToRgb, parseColorInput, rgbToHex, rgbToHsv } from '@/lib/colorUtils';

type EyeSide = 'left' | 'right';

interface Props {
  customColors: CustomEyeColors;
  onChange: (colors: CustomEyeColors) => void;
}

const QUICK_PRESETS: { label: string; left: string; right: string; title: string }[] = [
  { label: 'R|C', left: '#ff0000', right: '#00ffff', title: 'Red Left / Cyan Right' },
  { label: 'C|R', left: '#00ffff', right: '#ff0000', title: 'Cyan Left / Red Right (Swapped)' },
  { label: 'G|M', left: '#00ff00', right: '#ff00ff', title: 'Green Left / Magenta Right' },
  { label: 'A|B', left: '#ffff00', right: '#0000ff', title: 'Amber Left / Blue Right' },
  { label: 'R|B', left: '#ff0000', right: '#0000ff', title: 'Red Left / Blue Right' },
  { label: 'R|G', left: '#ff0000', right: '#00ff00', title: 'Red Left / Green Right' },
];

function getRelativeCoords(e: React.PointerEvent<HTMLDivElement>): { x: number; y: number } {
  const rect = e.currentTarget.getBoundingClientRect();
  const x = rect.width > 0 ? Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) : 0;
  const y = rect.height > 0 ? Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)) : 0;
  return { x, y };
}

interface EyeCodeCardProps {
  badge: 'L' | 'R';
  title: string;
  color: string;
  isActive: boolean;
  onSelect: () => void;
  onChange: (hex: string) => void;
}

function EyeCodeCard({ badge, title, color, isActive, onSelect, onChange }: EyeCodeCardProps) {
  const [editingValue, setEditingValue] = useState<string | null>(null);
  const displayed = editingValue !== null ? editingValue : color.toUpperCase();
  const isInvalid =
    editingValue !== null && editingValue.trim() !== '' && parseColorInput(editingValue) === null;

  return (
    <div
      onClick={onSelect}
      className={`
        flex-1 min-w-0 flex items-center gap-1.5 px-2 py-1.5 rounded-lg border cursor-pointer
        transition-all duration-150
        ${isActive
          ? 'bg-white/12 border-indigo-400/70 shadow-sm shadow-indigo-500/20'
          : 'bg-white/5 border-white/10 hover:border-white/25 hover:bg-white/8'
        }
      `}
    >
      <span
        className={`text-[10px] font-bold tracking-wider select-none ${
          isActive ? 'text-indigo-300' : 'text-white/50'
        }`}
        title={title}
      >
        {badge}
      </span>
      <span
        className="w-4 h-4 rounded border border-white/25 shrink-0 shadow-inner"
        style={{ backgroundColor: color }}
        aria-hidden="true"
      />
      <input
        type="text"
        value={displayed}
        aria-label={`${title} custom color code`}
        title="Enter hex (#FF0000, #F00) or RGB (255, 0, 0)"
        onFocus={(e) => {
          onSelect();
          setEditingValue(color.toUpperCase());
          e.currentTarget.select();
        }}
        onChange={(e) => {
          const val = e.target.value;
          setEditingValue(val);
          const parsed = parseColorInput(val);
          if (parsed) onChange(parsed);
        }}
        onBlur={() => setEditingValue(null)}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter') {
            const parsed = editingValue !== null ? parseColorInput(editingValue) : null;
            if (parsed) onChange(parsed);
            setEditingValue(null);
            e.currentTarget.blur();
          } else if (e.key === 'Escape') {
            setEditingValue(null);
            e.currentTarget.blur();
          }
        }}
        spellCheck={false}
        autoComplete="off"
        className={`
          w-full min-w-0 bg-transparent text-[11px] font-mono uppercase focus:outline-none
          ${isInvalid ? 'text-red-400' : 'text-white/90'}
        `}
      />
    </div>
  );
}

interface ChannelInputProps {
  label: string;
  accentClass: string;
  value: number;
  onChange: (val: number) => void;
}

function ChannelInput({ label, accentClass, value, onChange }: ChannelInputProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const displayed = draft !== null ? draft : String(value);

  return (
    <label className="flex-1 flex items-center gap-1 bg-white/5 border border-white/10 focus-within:border-indigo-400/60 rounded-md px-1.5 py-1">
      <span className={`text-[10px] font-bold select-none ${accentClass}`}>{label}</span>
      <input
        type="text"
        inputMode="numeric"
        value={displayed}
        aria-label={`${label} channel (0-255)`}
        onFocus={(e) => {
          setDraft(String(value));
          e.currentTarget.select();
        }}
        onChange={(e) => {
          const raw = e.target.value.replace(/[^\d]/g, '').slice(0, 3);
          setDraft(raw);
          if (raw !== '') {
            onChange(Math.max(0, Math.min(255, Number(raw))));
          }
        }}
        onBlur={() => setDraft(null)}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            const step = e.shiftKey ? 10 : 1;
            const next = Math.max(0, Math.min(255, value + (e.key === 'ArrowUp' ? step : -step)));
            setDraft(String(next));
            onChange(next);
          } else if (e.key === 'Enter' || e.key === 'Escape') {
            setDraft(null);
            e.currentTarget.blur();
          }
        }}
        className="w-full min-w-0 bg-transparent text-[11px] font-mono text-white/90 text-right focus:outline-none tabular-nums"
      />
    </label>
  );
}

export function CustomEyeColorPicker({ customColors, onChange }: Props) {
  const [activeEye, setActiveEye] = useState<EyeSide>('left');
  const [hueByEye, setHueByEye] = useState<{ left: number; right: number }>({
    left: 0,
    right: 180,
  });

  const activeColor = activeEye === 'left' ? customColors.left : customColors.right;
  const activeRgb = hexToRgb(activeColor);
  const activeHsv = rgbToHsv(activeRgb.r, activeRgb.g, activeRgb.b);
  const currentHue = activeHsv.s > 0.001 && activeHsv.v > 0.001 ? activeHsv.h : hueByEye[activeEye];

  const updateEyeColor = (eye: EyeSide, hex: string) => {
    const rgb = hexToRgb(hex);
    const hsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
    if (hsv.s > 0.001 && hsv.v > 0.001) {
      setHueByEye((prev) => ({ ...prev, [eye]: hsv.h }));
    }
    onChange(
      eye === 'left'
        ? { ...customColors, left: hex }
        : { ...customColors, right: hex }
    );
  };

  const updateActiveColor = (hex: string) => updateEyeColor(activeEye, hex);

  const handleSvPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const { x, y } = getRelativeCoords(e);
    const s = x;
    const v = 1 - y;
    setHueByEye((prev) => ({ ...prev, [activeEye]: currentHue }));
    const { r, g, b } = hsvToRgb(currentHue, s, v);
    onChange(
      activeEye === 'left'
        ? { ...customColors, left: rgbToHex(r, g, b) }
        : { ...customColors, right: rgbToHex(r, g, b) }
    );
  };

  const handleHuePointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const { x } = getRelativeCoords(e);
    const nextHue = Math.round(x * 360) % 360;
    setHueByEye((prev) => ({ ...prev, [activeEye]: nextHue }));
    const { r, g, b } = hsvToRgb(nextHue, activeHsv.s, activeHsv.v);
    onChange(
      activeEye === 'left'
        ? { ...customColors, left: rgbToHex(r, g, b) }
        : { ...customColors, right: rgbToHex(r, g, b) }
    );
  };

  const handleSwap = () => {
    setHueByEye((prev) => ({ left: prev.right, right: prev.left }));
    onChange({ left: customColors.right, right: customColors.left });
  };

  const handleChannelChange = (channel: 'r' | 'g' | 'b', val: number) => {
    const next = { ...activeRgb, [channel]: val };
    updateActiveColor(rgbToHex(next.r, next.g, next.b));
  };

  const hueColor = `hsl(${currentHue}, 100%, 50%)`;

  return (
    <div className="p-2.5 flex flex-col gap-2 w-full sm:w-68">
      {/* L | Swap | R custom code cards */}
      <div className="flex items-center gap-1.5">
        <EyeCodeCard
          badge="L"
          title="Left Eye Filter"
          color={customColors.left}
          isActive={activeEye === 'left'}
          onSelect={() => setActiveEye('left')}
          onChange={(hex) => updateEyeColor('left', hex)}
        />

        <button
          type="button"
          onClick={handleSwap}
          title="Swap Left & Right filter colors"
          aria-label="Swap Left and Right filter colors"
          className="w-6 h-7 flex items-center justify-center rounded-md bg-white/5 hover:bg-white/15 border border-white/10 text-white/60 hover:text-white transition-colors shrink-0"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M7 16V4m0 0L3 8m4-4l4 4" />
            <path d="M17 8v12m0 0l4-4m-4 4l-4-4" />
          </svg>
        </button>

        <EyeCodeCard
          badge="R"
          title="Right Eye Filter"
          color={customColors.right}
          isActive={activeEye === 'right'}
          onSelect={() => setActiveEye('right')}
          onChange={(hex) => updateEyeColor('right', hex)}
        />
      </div>

      {/* 2D Saturation × Brightness spectrum */}
      <div
        role="slider"
        aria-label={`${activeEye === 'left' ? 'Left' : 'Right'} eye saturation and brightness`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(activeHsv.s * 100)}
        aria-valuetext={activeColor}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          handleSvPointer(e);
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          handleSvPointer(e);
        }}
        onPointerUp={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        }}
        className="relative h-24 w-full rounded-lg overflow-hidden cursor-crosshair touch-none select-none border border-white/15"
        style={{ backgroundColor: hueColor }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: 'linear-gradient(to right, #ffffff, transparent)' }}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: 'linear-gradient(to bottom, transparent, #000000)' }}
        />
        <div
          className="absolute w-3.5 h-3.5 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.85),0_2px_4px_rgba(0,0,0,0.6)] -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          style={{
            left: `${activeHsv.s * 100}%`,
            top: `${(1 - activeHsv.v) * 100}%`,
            backgroundColor: activeColor,
          }}
        />
      </div>

      {/* Hue rainbow bar */}
      <div
        role="slider"
        aria-label={`${activeEye === 'left' ? 'Left' : 'Right'} eye hue`}
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round(currentHue)}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          handleHuePointer(e);
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          handleHuePointer(e);
        }}
        onPointerUp={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        }}
        className="relative h-3 w-full rounded-full cursor-pointer touch-none select-none border border-white/15"
        style={{
          background:
            'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
        }}
      >
        <div
          className="absolute top-1/2 w-3.5 h-3.5 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.85)] -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          style={{
            left: `${(currentHue / 360) * 100}%`,
            backgroundColor: hueColor,
          }}
        />
      </div>

      {/* Manual RGB inputs + native OS color picker trigger */}
      <div className="flex items-center gap-1.5">
        <ChannelInput
          label="R"
          accentClass="text-red-400"
          value={activeRgb.r}
          onChange={(v) => handleChannelChange('r', v)}
        />
        <ChannelInput
          label="G"
          accentClass="text-emerald-400"
          value={activeRgb.g}
          onChange={(v) => handleChannelChange('g', v)}
        />
        <ChannelInput
          label="B"
          accentClass="text-sky-400"
          value={activeRgb.b}
          onChange={(v) => handleChannelChange('b', v)}
        />

        <label
          title={`Open system color picker for ${activeEye === 'left' ? 'Left' : 'Right'} eye`}
          className="relative w-7 h-[26px] rounded-md border border-white/15 hover:border-white/40 overflow-hidden cursor-pointer shrink-0 flex items-center justify-center transition-colors"
          style={{ backgroundColor: activeColor }}
        >
          <input
            type="color"
            value={activeColor}
            onChange={(e) => {
              const parsed = parseColorInput(e.target.value);
              if (parsed) updateActiveColor(parsed);
            }}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            aria-label={`System color picker for ${activeEye} eye`}
          />
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="white"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] pointer-events-none"
          >
            <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
          </svg>
        </label>
      </div>

      {/* Quick L|R filter preset pills */}
      <div className="flex items-center gap-1 pt-0.5 border-t border-white/10">
        {QUICK_PRESETS.map((preset) => {
          const isMatch =
            customColors.left.toLowerCase() === preset.left &&
            customColors.right.toLowerCase() === preset.right;
          return (
            <button
              key={preset.label}
              type="button"
              title={preset.title}
              onClick={() => {
                const lRgb = hexToRgb(preset.left);
                const rRgb = hexToRgb(preset.right);
                const lHsv = rgbToHsv(lRgb.r, lRgb.g, lRgb.b);
                const rHsv = rgbToHsv(rRgb.r, rRgb.g, rRgb.b);
                setHueByEye({ left: lHsv.h, right: rHsv.h });
                onChange({ left: preset.left, right: preset.right });
              }}
              className={`
                flex-1 flex items-center justify-center gap-1 py-1 rounded text-[10px] font-mono
                transition-colors border
                ${isMatch
                  ? 'bg-indigo-600/30 border-indigo-400/50 text-white'
                  : 'bg-white/5 border-white/8 text-white/60 hover:bg-white/12 hover:text-white/90'
                }
              `}
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: preset.left }} />
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: preset.right }} />
              <span>{preset.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
