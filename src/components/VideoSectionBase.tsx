import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ExternalLink,
  Film,
  Folder,
  Link as LinkIcon,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  CardStyleId,
  CardThemeConfig,
  WeddingSettings,
  WeddingVideo,
} from '../types.ts';
import { toast } from '../lib/toast.ts';
import { resolveInvitationTheme } from '../lib/invitationTheme.ts';
import { getContrastTextColor } from '../lib/colorUtils.ts';
import { parseDriveFolderUrl } from '../lib/driveFolder.ts';
import { fetchWeddingVideos } from '../lib/videoPreload.ts';
import {
  notifyExclusiveVideoPlay,
  PRESENTATION_AUDIO_MANUAL_PLAY_EVENT,
  reportVideoAudioState,
  VIDEO_EXCLUSIVE_PLAY_EVENT,
} from '../lib/mediaAudioCoordinator.ts';
import {
  DriveFolderVideoItem,
  DriveVideoBrowser,
  normalizeDriveVideoUrl,
} from './DriveVideoBrowser.tsx';

export interface VideoSectionProps {
  weddingId?: number;
  isAdmin?: boolean;
  cardStyle?: string;
  dividerStyle?: string;
  settings?: WeddingSettings;
  onChange?: (updated: Partial<WeddingSettings>) => void;
}

export interface VideoSectionConfig {
  themes: Record<CardStyleId, CardThemeConfig>;
  fallbackStyle: CardStyleId;
  heading: string;
  subtitle: string;
  formTitle: string;
  defaultAuthor: string;
  authorPlaceholder: string;
  renderFilmReel: (color?: string) => React.ReactNode;
  renderDivider: (props: {
    cardStyle?: string;
    dividerStyle?: string;
    color?: string;
  }) => React.ReactNode;
}

interface VideoSectionBaseProps extends VideoSectionProps {
  config: VideoSectionConfig;
}

const deriveDrivePosterUrl = (videoUrl: string): string | undefined => {
  const normalized = normalizeDriveVideoUrl(videoUrl);
  const match = /^(\/api\/drive-folders\/[^/]+\/videos\/[^/?#]+)(\?.*)?$/.exec(normalized);
  if (!match) return undefined;
  return `${match[1]}/poster${match[2] || ''}`;
};

const getDriveEmbedUrl = (videoUrl: string): string | null => {
  const normalized = normalizeDriveVideoUrl(videoUrl.trim());
  const proxyMatch = /^\/api\/drive-folders\/[^/]+\/videos\/([A-Za-z0-9_-]+)(?:\?(.*))?$/.exec(normalized);
  if (proxyMatch) {
    const fileId = proxyMatch[1];
    const params = new URLSearchParams(proxyMatch[2] || '');
    const resourceKey = params.get('resourceKey') || params.get('resourcekey') || '';
    const embed = new URL(`https://drive.google.com/file/d/${encodeURIComponent(fileId)}/preview`);
    if (resourceKey) embed.searchParams.set('resourcekey', resourceKey);
    return embed.toString();
  }

  try {
    const parsed = new URL(normalized);
    if (!['drive.google.com', 'www.drive.google.com'].includes(parsed.hostname)) {
      return null;
    }
    const fileMatch = /^\/file\/d\/([A-Za-z0-9_-]+)/.exec(parsed.pathname);
    const idParam = parsed.searchParams.get('id');
    const fileId = fileMatch?.[1] || (idParam && /^[A-Za-z0-9_-]+$/.test(idParam) ? idParam : '');
    if (!fileId) return null;
    const resourceKey = parsed.searchParams.get('resourcekey') || parsed.searchParams.get('resourceKey') || '';
    const embed = new URL(`https://drive.google.com/file/d/${encodeURIComponent(fileId)}/preview`);
    if (resourceKey) embed.searchParams.set('resourcekey', resourceKey);
    return embed.toString();
  } catch {
    return null;
  }
};

const isDriveFolderProxyVideoUrl = (videoUrl: string): boolean => {
  const normalized = normalizeDriveVideoUrl(videoUrl.trim());
  return /^\/api\/drive-folders\/[^/]+\/videos\/[A-Za-z0-9_-]+/.test(normalized);
};

const formatVideoTime = (seconds: number): string => {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
};

const DirectVideoPlayer: React.FC<{
  videoUrl: string;
  title: string;
  accentColorHex: string;
  fallbackDriveEmbedUrl?: string | null;
  /** Primer vídeo de la sección: bufferiza desde que se monta. */
  eager?: boolean;
}> = ({ videoUrl, title, accentColorHex, fallbackDriveEmbedUrl = null, eager = false }) => {
  const playbackUrl = useMemo(() => normalizeDriveVideoUrl(videoUrl), [videoUrl]);
  const posterUrl = useMemo(() => deriveDrivePosterUrl(videoUrl), [videoUrl]);
  const videoKey = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hideTimerRef = useRef<number | null>(null);
  const lastPointerTypeRef = useRef<string>('mouse');

  const [isInitialLoading, setIsInitialLoading] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [bufferedPercent, setBufferedPercent] = useState(0);
  const [hasError, setHasError] = useState(false);
  const [useIframeFallback, setUseIframeFallback] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  // Bufferizar en serio cuando la sección se acerca a la pantalla, no recién
  // al pulsar play: el invitado tarda unos segundos bajando hasta el vídeo.
  const [nearViewport, setNearViewport] = useState(eager);
  const preloadMode = eager || nearViewport ? 'auto' : 'metadata';

  useEffect(() => {
    if (nearViewport) return;
    const container = containerRef.current;
    if (!container || typeof IntersectionObserver === 'undefined') {
      setNearViewport(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNearViewport(true);
          observer.disconnect();
        }
      },
      { rootMargin: '1200px 0px' },
    );
    observer.observe(container);
    return () => observer.disconnect();
  }, [nearViewport]);

  const [hasStarted, setHasStarted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    if (!nearViewport || hasStarted) return;
    const el = videoRef.current;
    if (el && el.preload !== 'auto') {
      el.preload = 'auto';
      if (el.readyState < 3) el.load();
    }
    // hasStarted se lee al activarse la precarga; no reaccionar a su cambio.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nearViewport]);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const scheduleHideControls = useCallback(() => {
    clearHideTimer();
    hideTimerRef.current = window.setTimeout(() => {
      const el = videoRef.current;
      if (el && !el.paused && !el.ended) {
        setControlsVisible(false);
      }
    }, 2200);
  }, [clearHideTimer]);

  const revealControlsTemporarily = useCallback(() => {
    setControlsVisible(true);
    const el = videoRef.current;
    if (el && !el.paused && !el.ended) {
      scheduleHideControls();
    } else {
      clearHideTimer();
    }
  }, [clearHideTimer, scheduleHideControls]);

  useEffect(() => {
    setIsInitialLoading(false);
    setIsBuffering(false);
    setBufferedPercent(0);
    setHasError(false);
    setHasStarted(false);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setControlsVisible(true);
    clearHideTimer();
  }, [playbackUrl, retryCount, clearHideTimer]);

  useEffect(() => {
    reportVideoAudioState(videoKey, isPlaying && !isMuted);
    return () => {
      reportVideoAudioState(videoKey, false);
    };
  }, [videoKey, isPlaying, isMuted]);

  useEffect(() => () => clearHideTimer(), [clearHideTimer]);

  useEffect(() => {
    const handleOtherVideoPlay = (event: Event) => {
      const otherKey = (event as CustomEvent<{ videoKey?: string }>).detail?.videoKey;
      if (otherKey === videoKey) return;
      const el = videoRef.current;
      if (el && !el.paused) {
        el.pause();
      }
    };
    const handlePresentationAudioPlay = () => {
      const el = videoRef.current;
      if (el && !el.paused) {
        el.pause();
      }
    };
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement && containerRef.current?.contains(document.fullscreenElement) || document.fullscreenElement === containerRef.current));
    };

    window.addEventListener(VIDEO_EXCLUSIVE_PLAY_EVENT, handleOtherVideoPlay);
    window.addEventListener(PRESENTATION_AUDIO_MANUAL_PLAY_EVENT, handlePresentationAudioPlay);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      window.removeEventListener(VIDEO_EXCLUSIVE_PLAY_EVENT, handleOtherVideoPlay);
      window.removeEventListener(PRESENTATION_AUDIO_MANUAL_PLAY_EVENT, handlePresentationAudioPlay);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [videoKey]);

  const updateBuffered = useCallback(() => {
    const el = videoRef.current;
    if (!el || !el.duration || !Number.isFinite(el.duration) || el.buffered.length === 0) {
      return;
    }
    const end = el.buffered.end(el.buffered.length - 1);
    const pct = Math.min(100, Math.max(0, Math.round((end / el.duration) * 100)));
    setBufferedPercent(pct);
  }, []);

  const togglePlay = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused || el.ended) {
      setHasStarted(true);
      setIsInitialLoading(el.readyState < 2);
      void el.play().catch(() => {
        setIsInitialLoading(false);
        setIsBuffering(false);
      });
    } else {
      el.pause();
    }
  }, []);

  const toggleMute = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = !el.muted;
    if (!el.muted && el.volume === 0) {
      el.volume = 1;
    }
    setIsMuted(el.muted || el.volume === 0);
    revealControlsTemporarily();
  }, [revealControlsTemporarily]);

  const toggleFullscreen = useCallback(() => {
    const container = containerRef.current;
    const videoEl = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {});
      return;
    }
    if (container?.requestFullscreen) {
      void container.requestFullscreen().catch(() => {
        videoEl?.webkitEnterFullscreen?.();
      });
    } else {
      videoEl?.webkitEnterFullscreen?.();
    }
    revealControlsTemporarily();
  }, [revealControlsTemporarily]);

  const handleSurfaceClick = useCallback(() => {
    if (!hasStarted || !isPlaying) {
      togglePlay();
      return;
    }
    if (lastPointerTypeRef.current !== 'mouse') {
      if (controlsVisible) {
        setControlsVisible(false);
        clearHideTimer();
      } else {
        revealControlsTemporarily();
      }
      return;
    }
    togglePlay();
  }, [hasStarted, isPlaying, controlsVisible, togglePlay, clearHideTimer, revealControlsTemporarily]);

  if (useIframeFallback && fallbackDriveEmbedUrl) {
    return (
      <IframeVideoPlayer
        src={fallbackDriveEmbedUrl}
        title={title}
        accentColorHex={accentColorHex}
        tallOnMobile
      />
    );
  }

  const showOverlayLoader = !hasError && (isInitialLoading || isBuffering);
  const showControlsBar = !hasError && hasStarted && (!isPlaying || controlsVisible);
  const progressPercent = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  return (
    <div
      ref={containerRef}
      data-video-player="true"
      onPointerDown={(event) => {
        lastPointerTypeRef.current = event.pointerType || 'mouse';
      }}
      onMouseEnter={() => {
        if (hasStarted) revealControlsTemporarily();
      }}
      onMouseMove={() => {
        if (hasStarted) revealControlsTemporarily();
      }}
      onMouseLeave={() => {
        if (isPlaying) {
          clearHideTimer();
          setControlsVisible(false);
        }
      }}
      className={`relative w-full overflow-hidden bg-black shadow-lg select-none ${
        isFullscreen ? 'h-full w-full rounded-none' : 'aspect-video rounded-2xl'
      }`}
    >
      <video
        key={`${playbackUrl}-${retryCount}`}
        ref={videoRef}
        src={playbackUrl}
        poster={posterUrl}
        playsInline
        preload={preloadMode}
        aria-label={title}
        onClick={handleSurfaceClick}
        onLoadedMetadata={(event) => {
          const el = event.currentTarget;
          setDuration(Number.isFinite(el.duration) ? el.duration : 0);
          setIsInitialLoading(false);
          updateBuffered();
        }}
        onDurationChange={(event) => {
          const el = event.currentTarget;
          setDuration(Number.isFinite(el.duration) ? el.duration : 0);
        }}
        onTimeUpdate={(event) => {
          setCurrentTime(event.currentTarget.currentTime);
        }}
        onLoadedData={() => {
          setIsInitialLoading(false);
          setIsBuffering(false);
          updateBuffered();
        }}
        onCanPlay={() => {
          setIsInitialLoading(false);
          setIsBuffering(false);
          updateBuffered();
        }}
        onWaiting={() => {
          if (hasStarted) setIsBuffering(true);
          updateBuffered();
        }}
        onStalled={() => {
          if (hasStarted) setIsBuffering(true);
        }}
        onPlay={() => {
          setHasStarted(true);
          setIsPlaying(true);
          notifyExclusiveVideoPlay(videoKey);
          scheduleHideControls();
        }}
        onPlaying={() => {
          setHasStarted(true);
          setIsPlaying(true);
          setIsInitialLoading(false);
          setIsBuffering(false);
          scheduleHideControls();
        }}
        onPause={() => {
          setIsPlaying(false);
          setIsBuffering(false);
          clearHideTimer();
          setControlsVisible(true);
        }}
        onEnded={() => {
          setIsPlaying(false);
          setIsBuffering(false);
          clearHideTimer();
          setControlsVisible(true);
        }}
        onVolumeChange={(event) => {
          const el = event.currentTarget;
          setIsMuted(el.muted || el.volume === 0);
        }}
        onProgress={updateBuffered}
        onError={() => {
          setIsInitialLoading(false);
          setIsBuffering(false);
          setIsPlaying(false);
          setHasError(true);
        }}
        className="block w-full h-full object-contain bg-black cursor-pointer"
      />

      {/* Initial poster play overlay before first play (no dark wash while playing) */}
      {!hasStarted && !hasError && !showOverlayLoader && (
        <button
          type="button"
          onClick={togglePlay}
          aria-label={`Reproducir ${title}`}
          className="absolute inset-0 z-10 flex items-center justify-center bg-black/15 hover:bg-black/25 transition-colors cursor-pointer focus:outline-none"
        >
          <span
            className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full shadow-xl ring-4 ring-white/30 transition-transform duration-200 hover:scale-105"
            style={{
              backgroundColor: accentColorHex,
              color: getContrastTextColor(accentColorHex),
            }}
          >
            <Play className="h-6 w-6 sm:h-7 sm:w-7 fill-current translate-x-0.5" />
          </span>
        </button>
      )}

      {/* Buffering spinner only when actively loading/buffering */}
      {showOverlayLoader && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center px-4">
          <div className="flex flex-col items-center gap-2 rounded-2xl bg-stone-950/75 border border-white/10 px-4 py-3 text-center text-white shadow-xl">
            <div className="relative flex items-center justify-center">
              <div
                className="h-10 w-10 sm:h-11 sm:w-11 rounded-full border-2 border-white/15 animate-spin"
                style={{ borderTopColor: accentColorHex }}
              />
              <Film className="absolute h-4 w-4 text-white/85" />
            </div>
            <p className="text-xs font-medium text-white">
              {isBuffering ? 'Cargando búfer...' : 'Conectando video...'}
              {bufferedPercent > 0 ? ` (${bufferedPercent}%)` : ''}
            </p>
          </div>
        </div>
      )}

      {/* Clean bottom control bar: hidden during playback until hover/tap */}
      <div
        onClick={(event) => event.stopPropagation()}
        className={`absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-3 pt-8 pb-2.5 transition-opacity duration-200 ${
          showControlsBar ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="flex items-center gap-2.5 text-white">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pausar video' : 'Reproducir video'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 transition-colors cursor-pointer"
          >
            {isPlaying ? (
              <Pause className="h-4 w-4 fill-current" />
            ) : (
              <Play className="h-4 w-4 fill-current translate-x-0.5" />
            )}
          </button>

          <span className="shrink-0 text-[11px] font-mono text-white/90 tabular-nums">
            {formatVideoTime(currentTime)} / {formatVideoTime(duration)}
          </span>

          <div className="relative flex-1 flex items-center h-6">
            <div className="absolute inset-x-0 h-1.5 rounded-full bg-white/25 overflow-hidden pointer-events-none">
              <div
                className="h-full bg-white/35 transition-all"
                style={{ width: `${bufferedPercent}%` }}
              />
              <div
                className="h-full -mt-1.5 transition-all"
                style={{ width: `${progressPercent}%`, backgroundColor: accentColorHex }}
              />
            </div>
            <input
              type="range"
              data-typography-role="control"
              min={0}
              max={duration || 0}
              step={0.1}
              value={Math.min(currentTime, duration || 0)}
              aria-label="Progreso del video"
              onChange={(event) => {
                const nextTime = Number(event.target.value);
                if (videoRef.current && Number.isFinite(nextTime)) {
                  videoRef.current.currentTime = nextTime;
                  setCurrentTime(nextTime);
                }
                revealControlsTemporarily();
              }}
              className="relative z-10 w-full h-5 opacity-0 cursor-pointer"
            />
          </div>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={isMuted ? 'Activar sonido' : 'Silenciar video'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 transition-colors cursor-pointer"
          >
            {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 transition-colors cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {hasError && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-stone-950/90 p-5 text-center text-stone-200">
          <Film className="h-9 w-9 text-stone-400" />
          <p className="text-xs sm:text-sm font-medium">
            No se pudo cargar la transmisión del video.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setRetryCount((count) => count + 1)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 px-4 py-2 text-xs font-semibold text-white cursor-pointer transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Reintentar</span>
            </button>
            {fallbackDriveEmbedUrl && (
              <button
                type="button"
                onClick={() => setUseIframeFallback(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/20 px-4 py-2 text-xs font-semibold text-white cursor-pointer transition-colors"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Reproductor Drive</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const IframeVideoPlayer: React.FC<{
  src: string;
  title: string;
  accentColorHex: string;
  tallOnMobile?: boolean;
  isYouTube?: boolean;
}> = ({ src, title, accentColorHex, tallOnMobile = false, isYouTube = false }) => {
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const videoKey = useId();
  const ytStateRef = useRef<{ playing: boolean; muted: boolean }>({ playing: false, muted: false });

  useEffect(() => {
    setIframeLoaded(false);
    ytStateRef.current = { playing: false, muted: false };
    reportVideoAudioState(videoKey, false);
  }, [src, videoKey]);

  useEffect(() => {
    if (!isYouTube) return;
    const handleMessage = (event: MessageEvent) => {
      if (!event.origin.includes('youtube')) return;
      if (iframeRef.current?.contentWindow && event.source !== iframeRef.current.contentWindow) return;
      try {
        const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (data?.event === 'infoDelivery' && data.info) {
          if (typeof data.info.playerState === 'number') {
            ytStateRef.current.playing = data.info.playerState === 1;
          }
          if (typeof data.info.muted === 'boolean') {
            ytStateRef.current.muted = data.info.muted;
          }
          const isAudible = ytStateRef.current.playing && !ytStateRef.current.muted;
          if (isAudible) notifyExclusiveVideoPlay(videoKey);
          reportVideoAudioState(videoKey, isAudible);
        }
      } catch {
        // Ignore non-JSON YouTube messages
      }
    };
    const handlePauseRequest = () => {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }),
        '*',
      );
    };
    const handleOtherVideoPlay = (event: Event) => {
      const otherKey = (event as CustomEvent<{ videoKey?: string }>).detail?.videoKey;
      if (otherKey !== videoKey) handlePauseRequest();
    };
    window.addEventListener('message', handleMessage);
    window.addEventListener(VIDEO_EXCLUSIVE_PLAY_EVENT, handleOtherVideoPlay);
    window.addEventListener(PRESENTATION_AUDIO_MANUAL_PLAY_EVENT, handlePauseRequest);
    return () => {
      window.removeEventListener('message', handleMessage);
      window.removeEventListener(VIDEO_EXCLUSIVE_PLAY_EVENT, handleOtherVideoPlay);
      window.removeEventListener(PRESENTATION_AUDIO_MANUAL_PLAY_EVENT, handlePauseRequest);
      reportVideoAudioState(videoKey, false);
    };
  }, [isYouTube, videoKey]);

  return (
    <div
      data-video-player="true"
      className={`relative w-full rounded-2xl overflow-hidden bg-black shadow-lg ${
        tallOnMobile ? 'h-[260px] sm:h-auto sm:aspect-video' : 'aspect-video'
      }`}
    >
      {!iframeLoaded && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 bg-stone-950 text-white">
          <div
            className="h-11 w-11 sm:h-12 sm:w-12 rounded-full border-2 border-white/15 animate-spin"
            style={{ borderTopColor: accentColorHex }}
          />
          <p className="text-xs sm:text-sm text-stone-300">Cargando reproductor...</p>
        </div>
      )}
      <iframe
        ref={iframeRef}
        src={src}
        title={title}
        loading="lazy"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        allowFullScreen
        onLoad={() => {
          setIframeLoaded(true);
          if (isYouTube) {
            iframeRef.current?.contentWindow?.postMessage(
              JSON.stringify({ event: 'listening' }),
              '*',
            );
          }
        }}
        className="relative z-0 block w-full h-full border-0"
      />
    </div>
  );
};

export const VideoSectionBase: React.FC<VideoSectionBaseProps> = ({
  weddingId = 1,
  isAdmin = false,
  cardStyle = 'classic-gold',
  dividerStyle,
  settings,
  onChange,
  config,
}) => {
  const [videos, setVideos] = useState<WeddingVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAddPanelOpen, setIsAddPanelOpen] = useState(false);
  const [addTab, setAddTab] = useState<'url' | 'drive'>('url');

  // Add form state
  const [title, setTitle] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [description, setDescription] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Inline delete confirmation state (no modal)
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [isDeletingVideo, setIsDeletingVideo] = useState(false);

  const driveFolder = useMemo(
    () => parseDriveFolderUrl(settings?.galleryExternalAlbumUrl),
    [settings?.galleryExternalAlbumUrl],
  );

  const fetchVideos = useCallback(
    async (forceRefresh = false) => {
      try {
        setLoading(true);
        // Reusa la lista que la precarga pidió desde la carta/puerta.
        const data = await fetchWeddingVideos(weddingId, forceRefresh);
        setVideos(data);
      } catch (err) {
        console.error('Error fetching videos:', err);
      } finally {
        setLoading(false);
      }
    },
    [weddingId],
  );

  useEffect(() => {
    void fetchVideos();
  }, [fetchVideos]);

  useEffect(() => {
    const handleCustomRefresh = (event: Event) => {
      const targetWeddingId = (event as CustomEvent<{ weddingId?: number }>).detail?.weddingId;
      if (targetWeddingId !== undefined && Number(targetWeddingId) !== Number(weddingId)) return;
      void fetchVideos(true);
    };
    const handlePostMessage = (event: MessageEvent) => {
      if (event.data?.type !== 'ATELIER_REFRESH_VIDEOS') return;
      if (
        event.data?.weddingId !== undefined &&
        Number(event.data.weddingId) !== Number(weddingId)
      ) {
        return;
      }
      void fetchVideos(true);
    };
    window.addEventListener('atelier:videos-refresh', handleCustomRefresh);
    window.addEventListener('message', handlePostMessage);
    return () => {
      window.removeEventListener('atelier:videos-refresh', handleCustomRefresh);
      window.removeEventListener('message', handlePostMessage);
    };
  }, [fetchVideos, weddingId]);

  const notifyVideosChanged = useCallback(() => {
    window.dispatchEvent(
      new CustomEvent('atelier:videos-refresh', { detail: { weddingId } }),
    );
  }, [weddingId]);

  const handleAddVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedUrl = videoUrl.trim();
    if (!trimmedUrl || !trimmedTitle) return;

    setSubmitting(true);
    try {
      const res = await fetch('/api/videos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          weddingId,
          title: trimmedTitle,
          videoUrl: trimmedUrl,
          description: description.trim(),
          authorName: authorName.trim() || settings?.coupleNames || config.defaultAuthor,
        }),
      });

      if (!res.ok) {
        const result = await res.json().catch(() => ({}));
        throw new Error(result.error || 'Error al agregar video');
      }
      const newVideo = (await res.json()) as WeddingVideo;
      setVideos((prev) => [newVideo, ...prev]);
      setIsAddPanelOpen(false);
      setTitle('');
      setVideoUrl('');
      setDescription('');
      onChange?.({ showVideoMemories: true });
      notifyVideosChanged();
      toast.success('Video agregado con éxito', 'Video Publicado');
    } catch (err: any) {
      toast.error(err.message || 'Error al agregar video', 'Error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddDriveVideo = async (driveVideo: DriveFolderVideoItem) => {
    const cleanTitle =
      driveVideo.name.replace(/\.[^.]+$/, '').trim() || 'Video de nuestra historia';
    const res = await fetch('/api/videos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        weddingId,
        title: cleanTitle,
        videoUrl: normalizeDriveVideoUrl(driveVideo.videoUrl),
        platform: 'direct',
        authorName: authorName.trim() || settings?.coupleNames || config.defaultAuthor,
      }),
    });
    if (!res.ok) {
      const result = await res.json().catch(() => ({}));
      throw new Error(result.error || 'No se pudo agregar el video de Drive.');
    }
    const created = (await res.json()) as WeddingVideo;
    setVideos((prev) => [
      created,
      ...prev.filter((entry) => entry.videoUrl !== created.videoUrl),
    ]);
    onChange?.({ showVideoMemories: true });
    notifyVideosChanged();
    toast.success(`"${cleanTitle}" agregado desde Google Drive`, 'Video Publicado');
  };

  const confirmDeleteVideo = async (video: WeddingVideo) => {
    setIsDeletingVideo(true);
    try {
      const res = await fetch(`/api/videos/${video.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const result = await res.json().catch(() => ({}));
        throw new Error(result.error || 'Error al eliminar el video');
      }
      setVideos((prev) => prev.filter((v) => v.id !== video.id));
      setConfirmDeleteId(null);
      notifyVideosChanged();
      toast.success(`Video "${video.title}" eliminado`, 'Eliminado');
    } catch (err: any) {
      console.error('Error deleting video:', err);
      toast.error(err.message || 'Error al eliminar el video', 'Error');
    } finally {
      setIsDeletingVideo(false);
    }
  };

  const activeTheme = resolveInvitationTheme(
    settings ? { ...settings, cardStyle: settings.cardStyle || cardStyle } : { cardStyle },
    config.themes,
    config.fallbackStyle,
  );
  const isDark = activeTheme.isDark;
  const secondaryTextClass = activeTheme.textSecondaryClass.startsWith('#')
    ? ''
    : activeTheme.textSecondaryClass;
  const secondaryTextStyle = activeTheme.textSecondaryClass.startsWith('#')
    ? { color: activeTheme.textSecondaryClass }
    : undefined;

  const renderEmbed = (video: WeddingVideo, index: number) => {
    if (video.platform === 'youtube' && video.embedId) {
      return (
        <IframeVideoPlayer
          src={`https://www.youtube-nocookie.com/embed/${video.embedId}?rel=0&enablejsapi=1`}
          title={video.title}
          accentColorHex={activeTheme.accentColorHex}
          isYouTube
        />
      );
    }

    const driveEmbedUrl = getDriveEmbedUrl(video.videoUrl);
    if (driveEmbedUrl && !isDriveFolderProxyVideoUrl(video.videoUrl)) {
      return (
        <IframeVideoPlayer
          src={driveEmbedUrl}
          title={video.title}
          accentColorHex={activeTheme.accentColorHex}
          tallOnMobile
        />
      );
    }

    if (video.platform === 'instagram') {
      return (
        <div className="relative w-full aspect-[9/16] max-w-sm mx-auto rounded-2xl overflow-hidden bg-stone-900 border border-stone-800 shadow-lg flex flex-col items-center justify-center p-6 text-center text-stone-300">
          <Film className="w-12 h-12 text-rose-400 mb-3 shrink-0" />
          <p className="text-sm font-semibold text-white mb-2">{video.title}</p>
          <p className="text-xs text-stone-400 mb-4">
            {video.description || 'Video de Instagram Reels'}
          </p>
          <a
            href={video.videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2 rounded-full bg-gradient-to-r from-purple-600 via-pink-600 to-rose-500 text-white text-xs font-semibold flex items-center gap-2 hover:brightness-110 shadow"
          >
            <ExternalLink className="w-4 h-4 shrink-0" /> Ver en Instagram
          </a>
        </div>
      );
    }

    if (video.platform === 'facebook') {
      return (
        <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-stone-900 border border-stone-800 shadow-lg flex flex-col items-center justify-center p-6 text-center text-stone-300">
          <Film className="w-12 h-12 text-blue-400 mb-3 shrink-0" />
          <p className="text-sm font-semibold text-white mb-2">{video.title}</p>
          <p className="text-xs text-stone-400 mb-4">
            {video.description || 'Video de Facebook'}
          </p>
          <a
            href={video.videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-2 shadow"
          >
            <ExternalLink className="w-4 h-4 shrink-0" /> Ver en Facebook
          </a>
        </div>
      );
    }

    return (
      <DirectVideoPlayer
        videoUrl={video.videoUrl}
        title={video.title}
        accentColorHex={activeTheme.accentColorHex}
        fallbackDriveEmbedUrl={driveEmbedUrl}
        eager={index === 0}
      />
    );
  };

  const videoGridClass =
    videos.length === 1
      ? 'grid grid-cols-1 mx-auto w-full max-w-4xl xl:max-w-5xl gap-6'
      : isAdmin
        ? 'grid grid-cols-1 mx-auto w-full max-w-4xl gap-6'
        : videos.length === 2
          ? 'grid grid-cols-1 md:grid-cols-2 mx-auto w-full max-w-6xl gap-6 lg:gap-8'
          : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8';

  return (
    <section
      className="w-full px-1.5 sm:px-8 md:px-12 lg:px-16 py-10 sm:py-14 bg-transparent"
      id="videos"
    >
      <div className="max-w-4xl mx-auto text-center mb-8 sm:mb-10">
        <div
          className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-3 border shadow-xs"
          style={{
            color: activeTheme.accentColorHex,
            backgroundColor: `${activeTheme.accentColorHex}1A`,
            borderColor: `${activeTheme.accentColorHex}66`,
          }}
        >
          {config.renderFilmReel(activeTheme?.accentColorHex)}
        </div>
        <span
          data-typography-role="detail"
          className="text-xs uppercase tracking-[0.3em] font-semibold block mb-2"
          style={{ color: activeTheme.accentColorHex }}
        >
          Momentos en Video
        </span>
        <h2
          className="text-3xl sm:text-5xl font-serif font-normal"
          style={{ color: activeTheme.primaryColorHex }}
        >
          {config.heading}
        </h2>
        {config.renderDivider({
          cardStyle,
          dividerStyle,
          color: activeTheme?.accentColorHex,
        })}
        <p
          className={`text-sm max-w-xl mx-auto mt-1 leading-relaxed font-serif italic ${secondaryTextClass}`}
          style={secondaryTextStyle}
        >
          {config.subtitle}
        </p>

        {isAdmin && (
          <div className="mt-6 flex flex-col items-center gap-4">
            <button
              type="button"
              onClick={() => setIsAddPanelOpen((open) => !open)}
              aria-expanded={isAddPanelOpen}
              className={`px-6 py-3 rounded-full text-xs font-serif font-semibold shadow-md flex items-center gap-2 cursor-pointer transition-colors ${
                isDark
                  ? 'bg-[#C5A059] text-stone-950 hover:bg-[#d8b46d] font-bold'
                  : 'bg-[#5A5A40] text-[#FDFCF0] hover:bg-[#484833]'
              }`}
              style={{
                backgroundColor: activeTheme.accentColorHex,
                color: getContrastTextColor(activeTheme.accentColorHex),
              }}
              id="btn-add-video"
            >
              {isAddPanelOpen ? (
                <X className="w-4 h-4 shrink-0" />
              ) : (
                <Plus
                  className={`w-4 h-4 shrink-0 ${isDark ? 'text-stone-950' : 'text-amber-300'}`}
                />
              )}
              <span>
                {isAddPanelOpen
                  ? 'Cerrar editor de video'
                  : 'Agregar Video (YouTube, Instagram, Drive...)'}
              </span>
            </button>

            {isAddPanelOpen && (
              <div className="w-full max-w-2xl rounded-3xl border border-[#E5E2D0] bg-[#FAF9F0] p-4 sm:p-6 text-left text-stone-800 shadow-sm space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5E2D0] pb-3">
                  <div>
                    <h3 className="text-base sm:text-lg font-serif font-bold text-stone-900 flex items-center gap-2">
                      <Video className="w-4 h-4 text-[#5A5A40] shrink-0" />
                      <span>{config.formTitle}</span>
                    </h3>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      Agrega un enlace de YouTube, Instagram, Facebook, TikTok o elige un video de tu carpeta de Google Drive.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsAddPanelOpen(false)}
                    className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-200/70 hover:text-stone-800 cursor-pointer"
                    aria-label="Cerrar panel de video"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Inline source switcher: Enlace vs Carpeta de Drive */}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setAddTab('url')}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                      addTab === 'url'
                        ? 'bg-[#5A5A40] text-white shadow-2xs'
                        : 'bg-white border border-[#E5E2D0] text-stone-700 hover:bg-stone-50'
                    }`}
                  >
                    <LinkIcon className="w-3.5 h-3.5" />
                    <span>Enlace (YouTube, IG, FB...)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddTab('drive')}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                      addTab === 'drive'
                        ? 'bg-[#5A5A40] text-white shadow-2xs'
                        : 'bg-white border border-[#E5E2D0] text-stone-700 hover:bg-stone-50'
                    }`}
                  >
                    <Folder className="w-3.5 h-3.5" />
                    <span>Carpeta de Drive</span>
                    {driveFolder && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          addTab === 'drive'
                            ? 'bg-white/20 text-white'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        Configurada
                      </span>
                    )}
                  </button>
                </div>

                {addTab === 'drive' ? (
                  <DriveVideoBrowser
                    settings={settings}
                    weddingId={weddingId}
                    addedVideoUrls={videos.map((v) => normalizeDriveVideoUrl(v.videoUrl))}
                    onSelectVideo={handleAddDriveVideo}
                  />
                ) : (
                  <form onSubmit={handleAddVideo} className="space-y-3.5">
                    <div>
                      <label className="text-xs font-semibold text-stone-700 block mb-1">
                        Título del Video:
                      </label>
                      <input
                        type="text"
                        placeholder="Ej. Save The Date Oficial o Baile Sorpresa"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="w-full bg-white border border-[#E5E2D0] rounded-xl px-3 py-2 text-xs text-stone-900 focus:outline-none focus:border-[#5A5A40]"
                        required
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-stone-700 block mb-1">
                        Enlace o URL del Video:
                      </label>
                      <input
                        type="text"
                        placeholder="https://www.youtube.com/watch?v=... o https://instagram.com/reel/..."
                        value={videoUrl}
                        onChange={(e) => setVideoUrl(e.target.value)}
                        className="w-full bg-white border border-[#E5E2D0] rounded-xl px-3 py-2 text-xs text-stone-900 font-mono focus:outline-none focus:border-[#5A5A40]"
                        required
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-stone-700 block mb-1">
                        Descripción (opcional):
                      </label>
                      <textarea
                        rows={2}
                        placeholder="Breve reseña del video..."
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        className="w-full bg-white border border-[#E5E2D0] rounded-xl p-2.5 text-xs text-stone-900 focus:outline-none focus:border-[#5A5A40] resize-none"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-stone-700 block mb-1">
                        Publicado por:
                      </label>
                      <input
                        type="text"
                        placeholder={config.authorPlaceholder}
                        value={authorName}
                        onChange={(e) => setAuthorName(e.target.value)}
                        className="w-full bg-white border border-[#E5E2D0] rounded-xl px-3 py-2 text-xs text-stone-900 focus:outline-none focus:border-[#5A5A40]"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setIsAddPanelOpen(false)}
                        className="px-4 py-2 rounded-xl border border-[#E5E2D0] bg-white text-xs font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={submitting || !title.trim() || !videoUrl.trim()}
                        className="px-5 py-2 rounded-xl bg-[#5A5A40] hover:bg-[#484833] text-white text-xs font-semibold shadow-sm disabled:opacity-50 transition-all cursor-pointer inline-flex items-center gap-1.5"
                      >
                        {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>{submitting ? 'Guardando...' : 'Guardar Video'}</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="w-full max-w-[1440px] mx-auto pt-4">
        {loading ? (
          <div className="mx-auto w-full max-w-4xl xl:max-w-5xl">
            <div
              className={`rounded-3xl p-5 border shadow-sm space-y-4 ${
                isDark
                  ? `${activeTheme.cardBgClass} text-[#FDFCF0]`
                  : activeTheme.cardBgClass
              }`}
            >
              <div className="relative w-full aspect-video rounded-2xl bg-stone-900/80 flex flex-col items-center justify-center gap-3 text-white">
                <div
                  className="h-12 w-12 rounded-full border-2 border-white/15 animate-spin"
                  style={{ borderTopColor: activeTheme.accentColorHex }}
                />
                <p data-typography-role="body" className="text-xs sm:text-sm text-stone-200">
                  Cargando momentos en video...
                </p>
              </div>
            </div>
          </div>
        ) : videos.length === 0 ? (
          <div
            className={`py-12 text-center backdrop-blur-sm border border-dashed rounded-3xl p-8 max-w-md mx-auto ${
              isDark
                ? `${activeTheme.cardBgClass} text-stone-200`
                : activeTheme.cardBgClass
            }`}
          >
            <Film
              className={`w-10 h-10 mx-auto mb-2 ${
                isDark ? 'text-[#C5A059]' : 'text-[#7D8C7A]/70'
              }`}
            />
            <h4
              className={`text-sm font-semibold ${
                isDark ? 'text-[#FDFCF0]' : 'text-stone-800'
              }`}
            >
              No hay videos agregados todavía
            </h4>
            <p
              className={`text-xs mt-1 ${
                isDark ? 'text-stone-400' : 'text-stone-500'
              }`}
            >
              Puedes agregar enlaces de YouTube, Instagram Reels, Facebook o videos desde Drive.
            </p>
          </div>
        ) : (
          <div className={videoGridClass}>
            {videos.map((video, index) => (
              <motion.div
                layout
                key={video.id}
                className={`min-w-0 w-full backdrop-blur-sm rounded-2xl sm:rounded-3xl p-1.5 sm:p-5 border shadow-sm hover:shadow-md transition-all flex flex-col justify-between ${
                  isDark
                    ? `${activeTheme.cardBgClass} text-[#FDFCF0]`
                    : activeTheme.cardBgClass
                }`}
              >
                {renderEmbed(video, index)}

                <div className="mt-3 sm:mt-4 px-2 pb-1.5 sm:px-0 sm:pb-0 flex min-w-0 items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        data-typography-role="badge"
                        className={`text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded-full border ${
                          isDark
                            ? 'bg-[#1F211D] text-[#C5A059] border-[#5A5A40]'
                            : 'bg-[#FAF9F0] text-[#5A5A40] border-[#E5E2D0]'
                        }`}
                      >
                        {video.platform === 'direct' && getDriveEmbedUrl(video.videoUrl)
                          ? 'Google Drive'
                          : video.platform}
                      </span>
                      <span
                        data-typography-role="detail"
                        className={`text-[11px] ${
                          isDark ? 'text-stone-400' : 'text-stone-500'
                        }`}
                      >
                        Por: {video.authorName || config.defaultAuthor}
                      </span>
                    </div>
                    <h3
                      className="mt-1.5 break-words text-base font-serif font-bold"
                      style={{ color: activeTheme.primaryColorHex }}
                    >
                      {video.title}
                    </h3>
                    {video.description && (
                      <p
                        className={`mt-1 break-words text-xs leading-relaxed ${secondaryTextClass}`}
                        style={secondaryTextStyle}
                      >
                        {video.description}
                      </p>
                    )}
                  </div>

                  {isAdmin && confirmDeleteId !== video.id && (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(video.id)}
                      className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer transition-colors shrink-0"
                      title="Eliminar video"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {isAdmin && confirmDeleteId === video.id && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
                    <span className="font-medium">¿Eliminar este video?</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isDeletingVideo}
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer disabled:opacity-50"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={isDeletingVideo}
                        onClick={() => void confirmDeleteVideo(video)}
                        className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 cursor-pointer disabled:opacity-50"
                      >
                        {isDeletingVideo ? 'Eliminando...' : 'Eliminar'}
                      </button>
                    </div>
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
