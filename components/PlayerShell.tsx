'use client';

import { useRef, useState, useCallback, useEffect } from 'react';
import { DisplayMode, ColorMode } from '@/lib/anaglyphShader';
import { useVideoPlayer } from '@/hooks/useVideoPlayer';
import { use3DRenderer } from '@/hooks/use3DRenderer';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { VideoControls } from './VideoControls';
import { PlayerToolbar } from './PlayerToolbar';

interface Props {
  fileUrl: string;
  filename: string;
  onChangeFile: () => void;
}

const COLOR_CYCLE: ColorMode[] = ['off', 'original', 'red-cyan', 'yellow-magenta', 'green-magenta', 'amber-blue'];

export function PlayerShell({ fileUrl, filename, onChangeFile }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [displayMode, setDisplayMode] = useState<DisplayMode>('normal');
  const [colorMode, setColorMode] = useState<ColorMode>('off');
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [playerState, playerControls] = useVideoPlayer();
  const { videoRef, loadFile, togglePlay, seek, toggleMute } = playerControls;

  // Load file when URL changes
  useEffect(() => {
    loadFile(fileUrl);
  }, [fileUrl, loadFile]);

  // Canvas render loop
  use3DRenderer({
    videoRef,
    canvasRef,
    displayMode,
    colorMode,
    isPlaying: playerState.isPlaying,
  });

  // Controls auto-hide
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      if (playerState.isPlaying) setControlsVisible(false);
    }, 3000);
  }, [playerState.isPlaying]);

  useEffect(() => {
    if (!playerState.isPlaying) {
      setControlsVisible(true);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    } else {
      hideTimerRef.current = setTimeout(() => setControlsVisible(false), 3000);
    }
    return () => { if (hideTimerRef.current) clearTimeout(hideTimerRef.current); };
  }, [playerState.isPlaying]);

  // Fullscreen
  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      await el.requestFullscreen().catch(() => {});
    } else {
      await document.exitFullscreen().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onFSChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFSChange);
    return () => document.removeEventListener('fullscreenchange', onFSChange);
  }, []);

  // Toggle color mode — C key cycles through all modes
  const toggleColorMode = useCallback(() => {
    setColorMode(c => {
      const idx = COLOR_CYCLE.indexOf(c);
      return COLOR_CYCLE[(idx + 1) % COLOR_CYCLE.length];
    });
  }, []);

  // Keyboard shortcuts
  useKeyboardShortcuts({
    togglePlay,
    seek,
    currentTime: playerState.currentTime,
    toggleMute,
    toggleFullscreen,
    toggleColorMode,
    setDisplayMode,
    isLoaded: playerState.isLoaded,
  });

  // Canvas click → toggle play
  const onCanvasClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    togglePlay();
    showControls();
  }, [togglePlay, showControls]);

  // Double-click → fullscreen
  const onCanvasDblClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    toggleFullscreen();
  }, [toggleFullscreen]);

  return (
    <div className="min-h-screen bg-[#0a0a0f] flex flex-col items-center justify-center p-4">
      {/* Player container */}
      <div
        ref={containerRef}
        onMouseMove={showControls}
        onMouseEnter={showControls}
        className={`
          relative w-full max-w-5xl rounded-2xl overflow-hidden
          shadow-2xl shadow-black/80 border border-white/5
          bg-black
          ${isFullscreen ? 'rounded-none' : ''}
        `}
        style={{ aspectRatio: '16/9' }}
      >
        {/* Hidden video element — source of truth */}
        <video
          ref={videoRef}
          className="absolute opacity-0 pointer-events-none w-px h-px"
          playsInline
          crossOrigin="anonymous"
        />

        {/* Canvas — display surface */}
        <canvas
          ref={canvasRef}
          onClick={onCanvasClick}
          onDoubleClick={onCanvasDblClick}
          className="absolute inset-0 w-full h-full cursor-pointer"
          style={{ willChange: 'contents' }}
        />

        {/* Loading / error overlay */}
        {!playerState.isLoaded && !playerState.error && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60">
            <div className="flex flex-col items-center gap-3 text-white/60">
              <div className="w-8 h-8 border-2 border-white/20 border-t-indigo-400 rounded-full animate-spin" />
              <span className="text-sm">Loading…</span>
            </div>
          </div>
        )}

        {playerState.error && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/80">
            <div className="text-center px-8">
              <p className="text-red-400 font-medium mb-2">⚠️ Playback Error</p>
              <p className="text-white/50 text-sm max-w-sm">{playerState.error}</p>
              <button
                onClick={onChangeFile}
                className="mt-4 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white/70 text-sm transition-colors"
              >
                Open another file
              </button>
            </div>
          </div>
        )}

        {/* Top toolbar */}
        <PlayerToolbar
          displayMode={displayMode}
          colorMode={colorMode}
          onDisplayMode={setDisplayMode}
          onColorMode={setColorMode}
          filename={filename}
          visible={controlsVisible}
        />

        {/* Bottom controls */}
        <VideoControls
          state={playerState}
          controls={playerControls}
          onFullscreen={toggleFullscreen}
          visible={controlsVisible}
        />

        {/* Keyboard hint overlay (shows briefly on load) */}
        {playerState.isLoaded && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            {/* Click-to-play hint on first load — shows for 2s */}
          </div>
        )}
      </div>

      {/* Below player: file info + change file */}
      {!isFullscreen && (
        <div className="flex items-center gap-4 mt-4 text-white/30 text-xs">
          <span className="font-mono truncate max-w-xs">{filename}</span>
          <span>·</span>
          <span>
            {Math.floor(playerState.duration / 60)}m {Math.floor(playerState.duration % 60)}s
          </span>
          <span>·</span>
          <button
            onClick={onChangeFile}
            className="text-indigo-400/70 hover:text-indigo-300 transition-colors underline underline-offset-2"
          >
            Change file
          </button>
        </div>
      )}

      {/* Keyboard shortcuts hint */}
      {!isFullscreen && playerState.isLoaded && (
        <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-white/20 text-xs">
          {[
            ['Space', 'Play/Pause'],
            ['← →', '±5s'],
            ['F', 'Fullscreen'],
            ['M', 'Mute'],
            ['C', '3D Mode'],
            ['1/2/3', 'Source'],
          ].map(([key, label]) => (
            <span key={key}>
              <kbd className="font-mono bg-white/10 px-1 py-0.5 rounded text-white/40">{key}</kbd>
              {' '}{label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
