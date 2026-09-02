'use client';

import { useCallback, useRef } from 'react';
import { VideoPlayerState, VideoPlayerControls } from '@/hooks/useVideoPlayer';

function formatTime(sec: number): string {
  if (!isFinite(sec)) return '0:00';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

const RATES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2];

interface Props {
  state: VideoPlayerState;
  controls: VideoPlayerControls;
  onFullscreen: () => void;
  visible: boolean;
}

export function VideoControls({ state, controls, onFullscreen, visible }: Props) {
  const seekRef = useRef<HTMLInputElement>(null);
  const { isPlaying, currentTime, duration, volume, muted, playbackRate, buffered } = state;
  const { togglePlay, seek, setVolume, toggleMute, setPlaybackRate } = controls;

  const onSeekInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    seek(parseFloat(e.target.value));
  }, [seek]);

  const onVolumeInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setVolume(parseFloat(e.target.value));
  }, [setVolume]);

  const progress = duration > 0 ? currentTime / duration : 0;
  const volumeIcon = muted || volume === 0 ? '🔇' : volume < 0.5 ? '🔉' : '🔊';

  return (
    <div
      className={`
        absolute bottom-0 left-0 right-0 z-20
        transition-all duration-300 ease-out
        ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 pointer-events-none'}
      `}
    >
      {/* Gradient fade behind controls */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent rounded-b-2xl pointer-events-none" />

      <div className="relative px-4 pb-4 pt-8 flex flex-col gap-3">
        {/* Seek bar */}
        <div className="relative h-1 group cursor-pointer">
          {/* Buffer track */}
          <div
            className="absolute inset-y-0 left-0 bg-white/20 rounded-full"
            style={{ width: `${buffered * 100}%` }}
          />
          {/* Progress track */}
          <div
            className="absolute inset-y-0 left-0 bg-indigo-500 rounded-full pointer-events-none transition-none"
            style={{ width: `${progress * 100}%` }}
          />
          <input
            ref={seekRef}
            type="range"
            min={0}
            max={duration || 100}
            step={0.1}
            value={currentTime}
            onChange={onSeekInput}
            className="absolute inset-0 w-full opacity-0 cursor-pointer h-full"
            style={{ margin: 0 }}
          />
          {/* Invisible enlarged hit area */}
          <div className="absolute -inset-y-2 inset-x-0 group-hover:opacity-100" />
        </div>

        {/* Controls row */}
        <div className="flex items-center gap-3">
          {/* Play/Pause */}
          <button
            onClick={togglePlay}
            className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-white/10 active:scale-95 transition-all text-white"
            title="Play/Pause (Space)"
          >
            {isPlaying ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <rect x="6" y="4" width="4" height="16" rx="1" />
                <rect x="14" y="4" width="4" height="16" rx="1" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <path d="M8 5.14v13.72a1 1 0 001.5.86l11-6.86a1 1 0 000-1.72l-11-6.86A1 1 0 008 5.14z" />
              </svg>
            )}
          </button>

          {/* Volume */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={toggleMute}
              className="text-base w-8 h-8 flex items-center justify-center hover:bg-white/10 rounded-full transition-all active:scale-95"
              title="Mute (M)"
            >
              {volumeIcon}
            </button>
            <div className="w-20 relative h-1 group cursor-pointer hidden sm:block">
              <div className="absolute inset-0 bg-white/20 rounded-full" />
              <div
                className="absolute inset-y-0 left-0 bg-white/70 rounded-full pointer-events-none"
                style={{ width: `${(muted ? 0 : volume) * 100}%` }}
              />
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={muted ? 0 : volume}
                onChange={onVolumeInput}
                className="absolute inset-0 w-full opacity-0 cursor-pointer h-full"
                style={{ margin: 0 }}
              />
            </div>
          </div>

          {/* Time */}
          <span className="text-white/60 text-xs tabular-nums ml-1">
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>

          {/* Spacer */}
          <div className="flex-1" />

          {/* Speed */}
          <select
            value={playbackRate}
            onChange={e => setPlaybackRate(parseFloat(e.target.value))}
            className="text-xs text-white/60 bg-transparent border border-white/15 rounded px-1.5 py-0.5 cursor-pointer hover:border-white/30 transition-colors focus:outline-none"
          >
            {RATES.map(r => (
              <option key={r} value={r} className="bg-[#1a1a2e] text-white">
                {r}×
              </option>
            ))}
          </select>

          {/* Fullscreen */}
          <button
            onClick={onFullscreen}
            className="w-8 h-8 flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 rounded-full transition-all active:scale-95"
            title="Fullscreen (F)"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M8 3H5a2 2 0 00-2 2v3m18 0V5a2 2 0 00-2-2h-3m0 18h3a2 2 0 002-2v-3M3 16v3a2 2 0 002 2h3" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
