'use client';

import { useRef, useState, useCallback, useEffect } from 'react';
import {
  DisplayMode,
  ColorMode,
  COLOR_MODE_LABELS,
  CustomEyeColors,
  DEFAULT_CUSTOM_COLORS,
  VideoSizeMode,
  VIDEO_SIZE_CYCLE,
  VIDEO_SIZE_LABELS,
  PanOffset,
} from '@/lib/anaglyphShader';
import { parseColorInput } from '@/lib/colorUtils';
import { useVideoPlayer } from '@/hooks/useVideoPlayer';
import { use3DRenderer } from '@/hooks/use3DRenderer';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { VideoControls } from './VideoControls';
import { PlayerToolbar } from './PlayerToolbar';
import { PlayerToastHUD } from './PlayerToastHUD';
import { SizeModeIcon } from './VideoSizingMenu';

interface Props {
  fileUrl: string;
  filename: string;
  onChangeFile: () => void;
}

const COLOR_CYCLE: ColorMode[] = [
  'off',
  'original',
  'red-cyan',
  'yellow-magenta',
  'green-magenta',
  'amber-blue',
  'custom',
];

const CUSTOM_COLORS_STORAGE_KEY = '3d-player-custom-colors';

function loadSavedCustomColors(): CustomEyeColors {
  if (typeof window === 'undefined') return DEFAULT_CUSTOM_COLORS;
  try {
    const raw = window.localStorage.getItem(CUSTOM_COLORS_STORAGE_KEY);
    if (!raw) return DEFAULT_CUSTOM_COLORS;
    const parsed = JSON.parse(raw) as Partial<CustomEyeColors>;
    const left = typeof parsed.left === 'string' ? parseColorInput(parsed.left) : null;
    const right = typeof parsed.right === 'string' ? parseColorInput(parsed.right) : null;
    return {
      left: left ?? DEFAULT_CUSTOM_COLORS.left,
      right: right ?? DEFAULT_CUSTOM_COLORS.right,
    };
  } catch {
    return DEFAULT_CUSTOM_COLORS;
  }
}

export function PlayerShell({ fileUrl, filename, onChangeFile }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [displayMode, setDisplayMode] = useState<DisplayMode>('normal');
  const [colorMode, setColorMode] = useState<ColorMode>('off');
  const [customColors, setCustomColors] = useState<CustomEyeColors>(loadSavedCustomColors);
  const [sizeMode, setSizeMode] = useState<VideoSizeMode>('fit');
  const [zoomLevel, setZoomLevel] = useState(1);
  const [panOffset, setPanOffset] = useState<PanOffset>({ x: 0, y: 0 });

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastIcon, setToastIcon] = useState<React.ReactNode>(null);

  const [controlsVisible, setControlsVisible] = useState(true);
  const [isToolbarMenuOpen, setIsToolbarMenuOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [playerState, playerControls] = useVideoPlayer();
  const { videoRef, loadFile, togglePlay, seek, toggleMute } = playerControls;

  // Load file when URL changes
  useEffect(() => {
    loadFile(fileUrl);
  }, [fileUrl, loadFile]);

  // Show Toast helper
  const showToast = useCallback((msg: string, icon?: React.ReactNode) => {
    setToastMessage(msg);
    setToastIcon(icon || null);
  }, []);

  // Canvas render loop
  use3DRenderer({
    videoRef,
    canvasRef,
    displayMode,
    colorMode,
    customColors,
    sizeMode,
    zoomLevel,
    panOffset,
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

  // Sizing Handlers
  const handleSizeModeChange = useCallback((mode: VideoSizeMode) => {
    setSizeMode(mode);
    setPanOffset({ x: 0, y: 0 });
    showToast(VIDEO_SIZE_LABELS[mode], <SizeModeIcon mode={mode} className="w-4 h-4 text-indigo-400" />);
  }, [showToast]);

  const cycleSizeMode = useCallback(() => {
    setSizeMode(prev => {
      const curIdx = VIDEO_SIZE_CYCLE.indexOf(prev);
      const nextMode = VIDEO_SIZE_CYCLE[(curIdx + 1) % VIDEO_SIZE_CYCLE.length];
      setPanOffset({ x: 0, y: 0 });
      showToast(VIDEO_SIZE_LABELS[nextMode], <SizeModeIcon mode={nextMode} className="w-4 h-4 text-indigo-400" />);
      return nextMode;
    });
  }, [showToast]);

  const handleZoomChange = useCallback((newZoom: number) => {
    const clamped = Math.max(0.25, Math.min(3.0, Math.round(newZoom * 100) / 100));
    setZoomLevel(clamped);
    showToast(`Zoom: ${Math.round(clamped * 100)}%`, <SizeModeIcon mode="custom" className="w-4 h-4 text-indigo-400" />);
  }, [showToast]);

  const handleResetZoom = useCallback(() => {
    setSizeMode('fit');
    setZoomLevel(1);
    setPanOffset({ x: 0, y: 0 });
    showToast('Fit to screen', <SizeModeIcon mode="fit" className="w-4 h-4 text-indigo-400" />);
  }, [showToast]);

  const zoomIn = useCallback(() => {
    handleZoomChange(zoomLevel + 0.1);
  }, [zoomLevel, handleZoomChange]);

  const zoomOut = useCallback(() => {
    handleZoomChange(zoomLevel - 0.1);
  }, [zoomLevel, handleZoomChange]);

  // Mode changes with toast
  const handleDisplayModeChange = useCallback((mode: DisplayMode) => {
    setDisplayMode(mode);
    showToast(mode === 'normal' ? 'Normal 2D Playback' : `3D Source: ${mode.toUpperCase()}`);
  }, [showToast]);

  const handleColorModeChange = useCallback((mode: ColorMode) => {
    setColorMode(mode);
    showToast(`3D Mode: ${COLOR_MODE_LABELS[mode]}`);
  }, [showToast]);

  const handleCustomColorsChange = useCallback((colors: CustomEyeColors) => {
    setCustomColors(colors);
    try {
      window.localStorage.setItem(CUSTOM_COLORS_STORAGE_KEY, JSON.stringify(colors));
    } catch {
      // Ignore storage errors (e.g. private browsing quota)
    }
  }, []);

  const handleToolbarDropdownChange = useCallback((open: boolean) => {
    setIsToolbarMenuOpen(open);
    if (!open) {
      showControls();
    }
  }, [showControls]);

  // Toggle color mode — C key cycles through all modes
  const toggleColorMode = useCallback(() => {
    setColorMode(c => {
      const idx = COLOR_CYCLE.indexOf(c);
      const next = COLOR_CYCLE[(idx + 1) % COLOR_CYCLE.length];
      showToast(`3D Mode: ${COLOR_MODE_LABELS[next]}`);
      return next;
    });
  }, [showToast]);

  // Keyboard shortcuts
  useKeyboardShortcuts({
    togglePlay,
    seek,
    currentTime: playerState.currentTime,
    toggleMute,
    toggleFullscreen,
    toggleColorMode,
    setDisplayMode: handleDisplayModeChange,
    cycleSizeMode,
    zoomIn,
    zoomOut,
    resetZoom: handleResetZoom,
    isLoaded: playerState.isLoaded,
  });

  // Drag-to-pan & Click interaction on Canvas
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return; // only left click
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: panOffset.x,
      panY: panOffset.y,
    };
    isDraggingRef.current = false;
  }, [panOffset]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    showControls();
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;

    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      isDraggingRef.current = true;
      const dpr = window.devicePixelRatio || 1;
      setPanOffset({
        x: dragStartRef.current.panX + dx * dpr,
        y: dragStartRef.current.panY + dy * dpr,
      });
    }
  }, [showControls]);

  const handleMouseUp = useCallback((e: React.MouseEvent) => {
    if (!isDraggingRef.current && dragStartRef.current) {
      e.stopPropagation();
      togglePlay();
      showControls();
    }
    dragStartRef.current = null;
    isDraggingRef.current = false;
  }, [togglePlay, showControls]);

  // Mouse wheel zoom
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || zoomLevel !== 1) {
        e.preventDefault();
        const delta = -e.deltaY * 0.002;
        setZoomLevel(prev => {
          const next = Math.max(0.25, Math.min(3.0, Math.round((prev + delta) * 100) / 100));
          showToast(`Zoom: ${Math.round(next * 100)}%`, <SizeModeIcon mode="custom" className="w-4 h-4 text-indigo-400" />);
          return next;
        });
      }
    };

    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [zoomLevel, showToast]);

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
        onMouseMove={handleMouseMove}
        onMouseEnter={showControls}
        className={`
          relative w-full max-w-5xl rounded-2xl overflow-hidden
          shadow-2xl shadow-black/80 border border-white/5
          bg-black
          ${isFullscreen ? 'rounded-none max-w-none h-screen border-none' : ''}
        `}
        style={isFullscreen ? { width: '100vw', height: '100vh' } : { aspectRatio: '16/9' }}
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
          onMouseDown={handleMouseDown}
          onMouseUp={handleMouseUp}
          onDoubleClick={onCanvasDblClick}
          className={`absolute inset-0 w-full h-full ${zoomLevel > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
          style={{ willChange: 'contents' }}
        />

        {/* MX Player HUD Toast Badge */}
        <PlayerToastHUD message={toastMessage} icon={toastIcon} />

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
          customColors={customColors}
          onDisplayMode={handleDisplayModeChange}
          onColorMode={handleColorModeChange}
          onCustomColorsChange={handleCustomColorsChange}
          onDropdownOpenChange={handleToolbarDropdownChange}
          filename={filename}
          visible={controlsVisible || isToolbarMenuOpen}
        />

        {/* Bottom controls */}
        <VideoControls
          state={playerState}
          controls={playerControls}
          sizeMode={sizeMode}
          zoomLevel={zoomLevel}
          onSizeModeChange={handleSizeModeChange}
          onZoomChange={handleZoomChange}
          onResetZoom={handleResetZoom}
          onFullscreen={toggleFullscreen}
          visible={controlsVisible}
        />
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
            ['Z / A', 'Screen Size'],
            ['+ / -', 'Zoom'],
            ['0', 'Reset Zoom'],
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

