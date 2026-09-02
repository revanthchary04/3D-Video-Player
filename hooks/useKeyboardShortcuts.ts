'use client';

import { useEffect } from 'react';
import { DisplayMode } from '@/lib/anaglyphShader';

interface ShortcutHandlers {
  togglePlay: () => void;
  seek: (time: number) => void;
  currentTime: number;
  toggleMute: () => void;
  toggleFullscreen: () => void;
  toggleColorMode: () => void;
  setDisplayMode: (mode: DisplayMode) => void;
  isLoaded: boolean;
}

export function useKeyboardShortcuts({
  togglePlay,
  seek,
  currentTime,
  toggleMute,
  toggleFullscreen,
  toggleColorMode,
  setDisplayMode,
  isLoaded,
}: ShortcutHandlers) {
  useEffect(() => {
    if (!isLoaded) return;

    const onKeyDown = (e: KeyboardEvent) => {
      // Don't fire if an input/select/textarea is focused
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      switch (e.key) {
        case ' ':
        case 'k':
          e.preventDefault();
          togglePlay();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          seek(currentTime - 5);
          break;
        case 'ArrowRight':
          e.preventDefault();
          seek(currentTime + 5);
          break;
        case 'ArrowUp':
          e.preventDefault();
          seek(currentTime + 30);
          break;
        case 'ArrowDown':
          e.preventDefault();
          seek(currentTime - 30);
          break;
        case 'f':
        case 'F':
          e.preventDefault();
          toggleFullscreen();
          break;
        case 'm':
        case 'M':
          e.preventDefault();
          toggleMute();
          break;
        case 'c':
        case 'C':
          e.preventDefault();
          toggleColorMode();
          break;
        case '1':
          e.preventDefault();
          setDisplayMode('normal');
          break;
        case '2':
          e.preventDefault();
          setDisplayMode('hsbs');
          break;
        case '3':
          e.preventDefault();
          setDisplayMode('vsbs');
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [togglePlay, seek, currentTime, toggleMute, toggleFullscreen, toggleColorMode, setDisplayMode, isLoaded]);
}
