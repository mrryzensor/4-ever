import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ExternalLink,
  Film,
  Folder,
  Link as LinkIcon,
  Loader2,
  Plus,
  Trash2,
  Video,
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

  const fetchVideos = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/videos?weddingId=${weddingId}`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setVideos(data);
      }
    } catch (err) {
      console.error('Error fetching videos:', err);
    } finally {
      setLoading(false);
    }
  }, [weddingId]);

  useEffect(() => {
    void fetchVideos();
  }, [fetchVideos]);

  useEffect(() => {
    const handleCustomRefresh = (event: Event) => {
      const targetWeddingId = (event as CustomEvent<{ weddingId?: number }>).detail?.weddingId;
      if (targetWeddingId !== undefined && Number(targetWeddingId) !== Number(weddingId)) return;
      void fetchVideos();
    };
    const handlePostMessage = (event: MessageEvent) => {
      if (event.data?.type !== 'ATELIER_REFRESH_VIDEOS') return;
      if (
        event.data?.weddingId !== undefined &&
        Number(event.data.weddingId) !== Number(weddingId)
      ) {
        return;
      }
      void fetchVideos();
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

  const renderEmbed = (video: WeddingVideo) => {
    if (video.platform === 'youtube' && video.embedId) {
      return (
        <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-black shadow-lg">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${video.embedId}?rel=0`}
            title={video.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="w-full h-full border-0"
          />
        </div>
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

    const playbackUrl = normalizeDriveVideoUrl(video.videoUrl);
    return (
      <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-black shadow-lg">
        <video
          src={playbackUrl}
          controls
          preload="metadata"
          className="w-full h-full object-cover"
        />
      </div>
    );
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

  return (
    <section
      className="w-full px-4 sm:px-8 md:px-12 lg:px-16 py-10 sm:py-14 bg-transparent"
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

      <div className="max-w-7xl mx-auto pt-4">
        {loading ? (
          <div
            data-typography-role="body"
            className="py-12 text-center text-sm text-stone-400"
          >
            Cargando videos...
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
          <div
            className={`grid grid-cols-1 gap-6 ${
              isAdmin ? 'mx-auto max-w-3xl' : 'md:grid-cols-2 lg:grid-cols-3 lg:gap-8'
            }`}
          >
            {videos.map((video) => (
              <motion.div
                layout
                key={video.id}
                className={`min-w-0 w-full backdrop-blur-sm rounded-3xl p-5 border shadow-sm hover:shadow-md transition-all flex flex-col justify-between ${
                  isDark
                    ? `${activeTheme.cardBgClass} text-[#FDFCF0]`
                    : activeTheme.cardBgClass
                }`}
              >
                {renderEmbed(video)}

                <div className="mt-4 flex min-w-0 items-start justify-between gap-3">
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
                        {video.platform}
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
