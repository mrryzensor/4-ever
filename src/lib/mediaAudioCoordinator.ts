import { useCallback, useEffect, useRef } from 'react';
import type React from 'react';

const activeAudibleVideoKeys = new Set<string>();

export const VIDEO_AUDIO_CHANGE_EVENT = 'atelier:video-audio-change';
export const VIDEO_EXCLUSIVE_PLAY_EVENT = 'atelier:video-exclusive-play';
export const PRESENTATION_AUDIO_MANUAL_PLAY_EVENT = 'atelier:presentation-audio-manual-play';

export const hasActiveAudibleVideo = () => activeAudibleVideoKeys.size > 0;

export const reportVideoAudioState = (videoKey: string, isPlayingWithAudio: boolean) => {
  const prevActive = activeAudibleVideoKeys.size > 0;
  if (isPlayingWithAudio) {
    activeAudibleVideoKeys.add(videoKey);
  } else {
    activeAudibleVideoKeys.delete(videoKey);
  }
  const nextActive = activeAudibleVideoKeys.size > 0;
  if (prevActive !== nextActive && typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<{ hasActiveAudibleVideo: boolean }>(VIDEO_AUDIO_CHANGE_EVENT, {
        detail: { hasActiveAudibleVideo: nextActive },
      }),
    );
  }
};

export const notifyExclusiveVideoPlay = (videoKey: string) => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<{ videoKey: string }>(VIDEO_EXCLUSIVE_PLAY_EVENT, {
      detail: { videoKey },
    }),
  );
};

export const notifyPresentationAudioManualPlay = () => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(PRESENTATION_AUDIO_MANUAL_PLAY_EVENT));
};

export function usePresentationAudioCoordination({
  audioRef,
  playbackRequestRef,
  requestPlayback,
  setIsPlaying,
}: {
  audioRef: React.RefObject<HTMLAudioElement | null>;
  playbackRequestRef: React.MutableRefObject<Promise<void> | null>;
  requestPlayback: (allowMutedAutoplayFallback?: boolean) => Promise<void>;
  setIsPlaying: React.Dispatch<React.SetStateAction<boolean>>;
}) {
  const manuallyPausedRef = useRef(false);
  const pausedByVideoRef = useRef(false);
  const requestPlaybackRef = useRef(requestPlayback);
  requestPlaybackRef.current = requestPlayback;

  useEffect(() => {
    const handleVideoAudioChange = (event: Event) => {
      const hasAudibleVideo = Boolean(
        (event as CustomEvent<{ hasActiveAudibleVideo?: boolean }>).detail?.hasActiveAudibleVideo ??
          hasActiveAudibleVideo(),
      );
      const audio = audioRef.current;
      if (!audio) return;

      if (hasAudibleVideo) {
        if (!audio.paused && !audio.ended && !audio.muted) {
          pausedByVideoRef.current = true;
          audio.pause();
          playbackRequestRef.current = null;
          setIsPlaying(false);
        }
      } else if (pausedByVideoRef.current && !manuallyPausedRef.current) {
        pausedByVideoRef.current = false;
        void requestPlaybackRef.current().catch(() => {});
      }
    };

    window.addEventListener(VIDEO_AUDIO_CHANGE_EVENT, handleVideoAudioChange);
    return () => window.removeEventListener(VIDEO_AUDIO_CHANGE_EVENT, handleVideoAudioChange);
  }, [audioRef, playbackRequestRef, setIsPlaying]);

  const markManualPause = useCallback(() => {
    manuallyPausedRef.current = true;
    pausedByVideoRef.current = false;
  }, []);

  const markManualPlay = useCallback(() => {
    manuallyPausedRef.current = false;
    pausedByVideoRef.current = false;
    notifyPresentationAudioManualPlay();
  }, []);

  return { markManualPause, markManualPlay };
}
