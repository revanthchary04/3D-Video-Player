'use client';

import { useCallback, useRef, useState } from 'react';
import { VideoPlayerState, VideoPlayerControls } from '@/hooks/useVideoPlayer';
import { VideoSizeMode } from '@/lib/anaglyphShader';
import { VideoSizingMenu } from './VideoSizingMenu';

function formatTime(sec: number): string {
  if (!isFinite(sec) || isNaN(sec)) return '0:00';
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
  sizeMode: VideoSizeMode;
  zoomLevel: number;
  onSizeModeChange: (mode: VideoSizeMode) => void;
  onZoomChange: (zoom: number) => void;
  onResetZoom: () => void;
  onFullscreen: () => void;
  visible: boolean;
}

export function VideoControls({
  state,
  controls,
  sizeMode,
  zoomLevel,
  onSizeModeChange,
  onZoomChange,
  onResetZoom,
  onFullscreen,
  visible,
}: Props) {
  const progressBarRef = useRef<HTMLDivElement>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverPos, setHoverPos] = useState<number>(0);

  const { isPlaying, currentTime, duration, volume, muted, playbackRate, buffered } = state;
  const { togglePlay, seek, setVolume, toggleMute, setPlaybackRate } = controls;

  const calculateTimeFromEvent = (e: React.MouseEvent<HTMLDivElement> | MouseEvent) => {
    if (!progressBarRef.current || !duration) return 0;
    const rect = progressBarRef.current.getBoundingClientRect();
    const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    return pos * duration;
  };

  const handleSeekStart = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsScrubbing(true);
    const targetTime = calculateTimeFromEvent(e);
    seek(targetTime);

    const onMouseMove = (moveEvent: MouseEvent) => {
      const newTime = calculateTimeFromEvent(moveEvent);
      seek(newTime);
      if (progressBarRef.current && duration > 0) {
        const rect = progressBarRef.current.getBoundingClientRect();
        const pos = Math.max(0, Math.min(1, (moveEvent.clientX - rect.left) / rect.width));
        setHoverPos(pos);
        setHoverTime(newTime);
      }
    };

    const onMouseUp = () => {
      setIsScrubbing(false);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!progressBarRef.current || !duration) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setHoverPos(pos);
    setHoverTime(pos * duration);
  };

  const handleMouseLeave = () => {
    if (!isScrubbing) {
      setHoverTime(null);
    }
  };

  const onVolumeChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setVolume(parseFloat(e.target.value));
  }, [setVolume]);

  const progress = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;
  const volumeIcon = muted || volume === 0 ? '🔇' : volume < 0.5 ? '🔉' : '🔊';

  return (
    <div
      className={`
        absolute bottom-0 left-0 right-0 z-20 select-none
        transition-all duration-300 ease-out
        ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 pointer-events-none'}
      `}
    >
      {/* Gradient background */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent rounded-b-2xl pointer-events-none" />

      <div className="relative px-4 pb-4 pt-8 flex flex-col gap-3">
        {/* Interactive Seek Bar */}
        <div
          ref={progressBarRef}
          onMouseDown={handleSeekStart}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          className="relative h-6 flex items-center cursor-pointer group"
          role="slider"
          aria-label="Video timeline"
          aria-valuemin={0}
          aria-valuemax={duration || 100}
          aria-valuenow={currentTime}
        >
          {/* Track background */}
          <div className="w-full h-1.5 group-hover:h-2 bg-white/20 rounded-full overflow-hidden transition-all duration-150 relative">
            {/* Buffer bar */}
            <div
              className="absolute inset-y-0 left-0 bg-white/25 rounded-full"
              style={{ width: `${Math.min(100, Math.max(0, buffered * 100))}%` }}
            />
            {/* Played progress bar */}
            <div
              className="absolute inset-y-0 left-0 bg-gradient-to-r from-indigo-500 to-cyan-400 rounded-full"
              style={{ width: `${progress * 100}%` }}
            />
          </div>

          {/* Scrubber handle */}
          <div
            className="absolute w-3.5 h-3.5 bg-white rounded-full shadow-lg shadow-black/50 border border-black/20 pointer-events-none transform -translate-x-1/2 scale-0 group-hover:scale-100 transition-transform duration-100"
            style={{ left: `${progress * 100}%` }}
          />

          {/* Time hover tooltip */}
          {hoverTime !== null && duration > 0 && (
            <div
              className="absolute -top-7 px-2 py-0.5 rounded bg-black/80 backdrop-blur border border-white/10 text-[11px] text-white font-mono pointer-events-none transform -translate-x-1/2 shadow-lg"
              style={{ left: `${hoverPos * 100}%` }}
            >
              {formatTime(hoverTime)}
            </div>
          )}
        </div>

        {/* Controls row */}
        <div className="flex items-center gap-3">
          {/* Play/Pause */}
          <button
            type="button"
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
              type="button"
              onClick={toggleMute}
              className="text-base w-8 h-8 flex items-center justify-center hover:bg-white/10 rounded-full transition-all active:scale-95"
              title="Mute (M)"
            >
              {volumeIcon}
            </button>
            <div className="w-20 relative h-1.5 group cursor-pointer hidden sm:flex items-center">
              <div className="absolute inset-0 bg-white/20 rounded-full" />
              <div
                className="absolute inset-y-0 left-0 bg-white/80 rounded-full pointer-events-none"
                style={{ width: `${(muted ? 0 : volume) * 100}%` }}
              />
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={muted ? 0 : volume}
                onChange={onVolumeChange}
                className="absolute inset-0 w-full opacity-0 cursor-pointer h-full"
                aria-label="Volume slider"
              />
            </div>
          </div>

          {/* Time Display */}
          <span className="text-white/70 text-xs tabular-nums font-mono ml-1">
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>

          {/* Spacer */}
          <div className="flex-1" />

          {/* MX Player Sizing Menu */}
          <VideoSizingMenu
            sizeMode={sizeMode}
            zoomLevel={zoomLevel}
            onSizeModeChange={onSizeModeChange}
            onZoomChange={onZoomChange}
            onResetZoom={onResetZoom}
          />

          {/* Playback Speed */}
          <select
            value={playbackRate}
            onChange={e => setPlaybackRate(parseFloat(e.target.value))}
            className="text-xs text-white/70 bg-black/40 border border-white/15 rounded-lg px-2 py-1 cursor-pointer hover:border-white/30 transition-colors focus:outline-none"
            aria-label="Playback speed"
          >
            {RATES.map(r => (
              <option key={r} value={r} className="bg-[#1a1a2e] text-white">
                {r}×
              </option>
            ))}
          </select>

          {/* Fullscreen */}
          <button
            type="button"
            onClick={onFullscreen}
            className="w-8 h-8 flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 rounded-full transition-all active:scale-95"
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

