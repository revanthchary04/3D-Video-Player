'use client';

import { useEffect, useRef, useCallback } from 'react';
import {
  renderFrame,
  DisplayMode,
  ColorMode,
  VideoSizeMode,
  PanOffset,
  CustomEyeColors,
  DEFAULT_CUSTOM_COLORS,
} from '@/lib/anaglyphShader';

interface Use3DRendererOptions {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  displayMode: DisplayMode;
  colorMode: ColorMode;
  customColors?: CustomEyeColors;
  sizeMode?: VideoSizeMode;
  zoomLevel?: number;
  panOffset?: PanOffset;
  isPlaying: boolean;
}

export function use3DRenderer({
  videoRef,
  canvasRef,
  displayMode,
  colorMode,
  customColors = DEFAULT_CUSTOM_COLORS,
  sizeMode = 'fit',
  zoomLevel = 1,
  panOffset = { x: 0, y: 0 },
  isPlaying,
}: Use3DRendererOptions): void {
  const rafIdRef = useRef<number | null>(null);
  const displayModeRef = useRef(displayMode);
  const colorModeRef = useRef(colorMode);
  const customColorsRef = useRef(customColors);
  const sizeModeRef = useRef(sizeMode);
  const zoomLevelRef = useRef(zoomLevel);
  const panOffsetRef = useRef(panOffset);

  // Keep refs in sync so the rAF closure always reads the latest values
  useEffect(() => { displayModeRef.current = displayMode; }, [displayMode]);
  useEffect(() => { colorModeRef.current = colorMode; }, [colorMode]);
  useEffect(() => { customColorsRef.current = customColors; }, [customColors]);
  useEffect(() => { sizeModeRef.current = sizeMode; }, [sizeMode]);
  useEffect(() => { zoomLevelRef.current = zoomLevel; }, [zoomLevel]);
  useEffect(() => { panOffsetRef.current = panOffset; }, [panOffset]);

  /** Resize canvas to match its CSS display size (devicePixelRatio-aware) */
  const syncCanvasSize = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(rect.width * dpr);
    const h = Math.round(rect.height * dpr);

    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }, [canvasRef]);

  /** Draw a single frame to canvas */
  const drawSingleFrame = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    syncCanvasSize();
    renderFrame(
      ctx,
      video,
      canvas.width,
      canvas.height,
      displayModeRef.current,
      colorModeRef.current,
      sizeModeRef.current,
      zoomLevelRef.current,
      panOffsetRef.current,
      customColorsRef.current
    );
  }, [videoRef, canvasRef, syncCanvasSize]);

  /** Main render loop */
  const startLoop = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const loop = () => {
      syncCanvasSize();
      renderFrame(
        ctx,
        video,
        canvas.width,
        canvas.height,
        displayModeRef.current,
        colorModeRef.current,
        sizeModeRef.current,
        zoomLevelRef.current,
        panOffsetRef.current,
        customColorsRef.current
      );
      rafIdRef.current = requestAnimationFrame(loop);
    };

    rafIdRef.current = requestAnimationFrame(loop);
  }, [videoRef, canvasRef, syncCanvasSize]);

  const stopLoop = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  // Start/stop loop based on isPlaying
  useEffect(() => {
    if (isPlaying) {
      startLoop();
    } else {
      stopLoop();
      drawSingleFrame();
    }
    return stopLoop;
  }, [isPlaying, startLoop, stopLoop, drawSingleFrame]);

  // Redraw when seek occurs or metadata loads while paused
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const onSeekEvent = () => {
      if (!isPlaying) {
        drawSingleFrame();
      }
    };

    video.addEventListener('seeked', onSeekEvent);
    video.addEventListener('seeking', onSeekEvent);
    video.addEventListener('timeupdate', onSeekEvent);
    video.addEventListener('loadeddata', onSeekEvent);

    return () => {
      video.removeEventListener('seeked', onSeekEvent);
      video.removeEventListener('seeking', onSeekEvent);
      video.removeEventListener('timeupdate', onSeekEvent);
      video.removeEventListener('loadeddata', onSeekEvent);
    };
  }, [videoRef, isPlaying, drawSingleFrame]);

  // Re-render a single frame when mode or zoom/pan changes while paused
  useEffect(() => {
    if (isPlaying) return; // loop handles this live
    drawSingleFrame();
  }, [displayMode, colorMode, customColors, sizeMode, zoomLevel, panOffset, isPlaying, drawSingleFrame]);

  // Resize observer to keep canvas sharp on window resize
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ro = new ResizeObserver(() => {
      syncCanvasSize();
      if (!isPlaying) {
        drawSingleFrame();
      }
    });
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [canvasRef, isPlaying, syncCanvasSize, drawSingleFrame]);
}

