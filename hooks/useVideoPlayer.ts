'use client';

import { useRef, useState, useCallback, useEffect } from 'react';

export interface VideoPlayerState {
  isPlaying: boolean;
  isLoaded: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  playbackRate: number;
  buffered: number;   // 0–1
  error: string | null;
}

export interface VideoPlayerControls {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  seek: (time: number) => void;
  setVolume: (v: number) => void;
  toggleMute: () => void;
  setPlaybackRate: (r: number) => void;
  loadFile: (url: string) => void;
}

export function useVideoPlayer(): [VideoPlayerState, VideoPlayerControls] {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [state, setState] = useState<VideoPlayerState>({
    isPlaying: false,
    isLoaded: false,
    currentTime: 0,
    duration: 0,
    volume: 1,
    muted: false,
    playbackRate: 1,
    buffered: 0,
    error: null,
  });

  const patch = useCallback((p: Partial<VideoPlayerState>) => {
    setState(s => ({ ...s, ...p }));
  }, []);

  // Wire up video element events
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const onPlay = () => patch({ isPlaying: true });
    const onPause = () => patch({ isPlaying: false });
    const onEnded = () => patch({ isPlaying: false });
    const onLoadedMetadata = () => {
      patch({ duration: video.duration, isLoaded: true, error: null });
    };
    const onTimeUpdate = () => {
      let buffered = 0;
      if (video.buffered.length > 0 && video.duration > 0) {
        buffered = video.buffered.end(video.buffered.length - 1) / video.duration;
      }
      patch({ currentTime: video.currentTime, buffered });
    };
    const onSeeked = () => {
      patch({ currentTime: video.currentTime });
    };
    const onVolumeChange = () => {
      patch({ volume: video.volume, muted: video.muted });
    };
    const onError = () => {
      const err = video.error;
      let msg = 'Playback error';
      if (err) {
        switch (err.code) {
          case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
            msg = 'Format not supported by this browser. Try MP4 or WebM.';
            break;
          case MediaError.MEDIA_ERR_DECODE:
            msg = 'Codec decode error. File may be corrupted.';
            break;
          default:
            msg = err.message || msg;
        }
      }
      patch({ error: msg, isPlaying: false, isLoaded: false });
    };

    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPause);
    video.addEventListener('ended', onEnded);
    video.addEventListener('loadedmetadata', onLoadedMetadata);
    video.addEventListener('timeupdate', onTimeUpdate);
    video.addEventListener('seeked', onSeeked);
    video.addEventListener('seeking', onSeeked);
    video.addEventListener('volumechange', onVolumeChange);
    video.addEventListener('error', onError);

    return () => {
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('ended', onEnded);
      video.removeEventListener('loadedmetadata', onLoadedMetadata);
      video.removeEventListener('timeupdate', onTimeUpdate);
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('seeking', onSeeked);
      video.removeEventListener('volumechange', onVolumeChange);
      video.removeEventListener('error', onError);
    };
  }, [patch]);

  const play = useCallback(() => {
    videoRef.current?.play().catch(() => {});
  }, []);

  const pause = useCallback(() => {
    videoRef.current?.pause();
  }, []);

  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    v.paused ? v.play().catch(() => {}) : v.pause();
  }, []);

  const seek = useCallback((time: number) => {
    const v = videoRef.current;
    if (!v) return;
    const target = Math.max(0, Math.min(time, v.duration || 0));
    v.currentTime = target;
    patch({ currentTime: target });
  }, [patch]);

  const setVolume = useCallback((vol: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.volume = Math.max(0, Math.min(1, vol));
    v.muted = vol === 0;
  }, []);

  const toggleMute = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
  }, []);

  const setPlaybackRate = useCallback((rate: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.playbackRate = rate;
    patch({ playbackRate: rate });
  }, [patch]);

  const loadFile = useCallback((url: string) => {
    const v = videoRef.current;
    if (!v) return;
    v.src = url;
    v.load();
    patch({ isLoaded: false, currentTime: 0, duration: 0, error: null, isPlaying: false });
  }, [patch]);

  const controls: VideoPlayerControls = {
    videoRef,
    play, pause, togglePlay, seek,
    setVolume, toggleMute, setPlaybackRate, loadFile,
  };

  return [state, controls];
}
