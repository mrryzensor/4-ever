import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Folder,
  Loader2,
  RefreshCw,
  Video,
} from 'lucide-react';
import type { WeddingSettings } from '../types.ts';
import { parseDriveFolderUrl } from '../lib/driveFolder.ts';

export interface DriveFolderVideoItem {
  id: string;
  name: string;
  videoUrl: string;
}

type DriveFolder = { id: string; name: string; browseToken: string };
type BrowserResponse = {
  folderName?: string;
  folders?: DriveFolder[];
  videos?: DriveFolderVideoItem[];
  error?: string;
};

interface DriveVideoBrowserProps {
  settings?: WeddingSettings;
  weddingId?: number;
  onSelectVideo: (video: DriveFolderVideoItem) => void | Promise<void>;
  addedVideoUrls?: string[];
  className?: string;
}

export const normalizeDriveVideoUrl = (url: string) =>
  url.replace(/^https:\/\/relative\.invalid/, '');

export const DriveVideoBrowser: React.FC<DriveVideoBrowserProps> = ({
  settings,
  weddingId,
  onSelectVideo,
  addedVideoUrls = [],
  className = '',
}) => {
  const resolvedWeddingId = weddingId || settings?.id || 1;
  const folder = useMemo(
    () => parseDriveFolderUrl(settings?.galleryExternalAlbumUrl),
    [settings?.galleryExternalAlbumUrl],
  );
  const [trail, setTrail] = useState<Array<{ name: string; browseToken?: string }>>([
    { name: 'Carpeta principal' },
  ]);
  const [folders, setFolders] = useState<DriveFolder[]>([]);
  const [videos, setVideos] = useState<DriveFolderVideoItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [addingVideoId, setAddingVideoId] = useState<string | null>(null);

  const normalizedAddedUrls = useMemo(
    () => new Set(addedVideoUrls.map((url) => normalizeDriveVideoUrl(url))),
    [addedVideoUrls],
  );

  useEffect(() => {
    setTrail([{ name: 'Carpeta principal' }]);
    setFolders([]);
    setVideos([]);
    setError('');
  }, [folder?.folderId, folder?.resourceKey]);

  const currentToken = trail[trail.length - 1]?.browseToken;

  const loadFolder = useCallback(
    async (token: string | undefined) => {
      if (!folder) return;
      setLoading(true);
      setError('');
      try {
        const query = new URLSearchParams({ weddingId: String(resolvedWeddingId) });
        if (token) query.set('browseToken', token);
        else if (folder.resourceKey) query.set('resourceKey', folder.resourceKey);

        const response = await fetch(
          `/api/drive-folders/${encodeURIComponent(folder.folderId)}/browse?${query}`,
        );
        const result = (await response.json()) as BrowserResponse;
        if (!response.ok) {
          throw new Error(result.error || 'No se pudo abrir esta carpeta de Drive.');
        }
        setFolders(Array.isArray(result.folders) ? result.folders : []);
        setVideos(
          Array.isArray(result.videos)
            ? result.videos.map((video) => ({
                ...video,
                videoUrl: normalizeDriveVideoUrl(video.videoUrl),
              }))
            : [],
        );
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : 'No se pudo abrir esta carpeta de Drive.',
        );
      } finally {
        setLoading(false);
      }
    },
    [folder, resolvedWeddingId],
  );

  useEffect(() => {
    if (folder) {
      void loadFolder(currentToken);
    }
  }, [folder, currentToken, loadFolder]);

  const handleSelect = async (video: DriveFolderVideoItem) => {
    try {
      setAddingVideoId(video.id);
      setError('');
      await onSelectVideo({
        ...video,
        videoUrl: normalizeDriveVideoUrl(video.videoUrl),
      });
    } catch (selectError) {
      setError(
        selectError instanceof Error
          ? selectError.message
          : 'No se pudo agregar el video de Drive.',
      );
    } finally {
      setAddingVideoId(null);
    }
  };

  if (!folder) {
    return (
      <div
        className={`rounded-xl border border-amber-200 bg-amber-50/90 p-3.5 text-left text-xs text-amber-900 ${className}`}
      >
        Primero pega y guarda la URL de tu carpeta compartida de Google Drive en{' '}
        <strong>Galería de Fotos &amp; Álbumes en la Nube</strong> para poder elegir
        videos desde aquí.
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border border-[#E5E2D0] bg-white/95 text-left text-stone-800 shadow-2xs ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E2D0] px-3 py-2">
        <nav
          aria-label="Ruta de carpetas de Drive"
          className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto text-[11px]"
        >
          {trail.map((item, index) => (
            <React.Fragment key={`${item.name}-${index}`}>
              {index > 0 && (
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-stone-400" />
              )}
              <button
                type="button"
                onClick={() => {
                  if (index < trail.length - 1) {
                    setTrail(trail.slice(0, index + 1));
                  }
                }}
                className={`shrink-0 rounded-md px-1.5 py-1 cursor-pointer ${
                  index === trail.length - 1
                    ? 'font-semibold text-stone-900'
                    : 'text-stone-500 hover:bg-stone-100'
                }`}
              >
                {item.name}
              </button>
            </React.Fragment>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 shrink-0">
          {trail.length > 1 && (
            <button
              type="button"
              onClick={() => setTrail((prev) => prev.slice(0, -1))}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E2D0] bg-[#FAF9F0] px-2 py-1 text-[11px] font-semibold text-stone-600 hover:bg-stone-100 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Subir</span>
            </button>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadFolder(currentToken)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E5E2D0] bg-[#FAF9F0] px-2 py-1 text-[11px] font-semibold text-stone-600 hover:bg-stone-100 cursor-pointer disabled:opacity-50"
            title="Recargar carpeta de Drive"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Actualizar</span>
          </button>
        </div>
      </div>

      <div className="max-h-72 overflow-y-auto p-3 space-y-3">
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800"
          >
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex min-h-24 items-center justify-center gap-2 text-xs text-stone-500">
            <Loader2 className="h-4 w-4 animate-spin text-[#5A5A40]" />
            <span>Cargando videos de Google Drive…</span>
          </div>
        ) : (
          <>
            {folders.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                  Subcarpetas ({folders.length})
                </p>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {folders.map((child) => (
                    <button
                      type="button"
                      key={child.id}
                      onClick={() =>
                        setTrail((current) => [
                          ...current,
                          { name: child.name, browseToken: child.browseToken },
                        ])
                      }
                      className="flex min-w-0 items-center gap-2 rounded-xl border border-[#E5E2D0] bg-[#FAF9F0]/60 px-2.5 py-2 text-left text-xs text-stone-700 hover:border-[#5A5A40] hover:bg-[#FAF9F0] cursor-pointer"
                    >
                      <Folder className="h-3.5 w-3.5 shrink-0 text-[#9B7A37]" />
                      <span className="truncate flex-1">{child.name}</span>
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-stone-400" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {videos.length > 0 ? (
              <div className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                  Videos disponibles ({videos.length})
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {videos.map((video) => {
                    const isAlreadyAdded = normalizedAddedUrls.has(
                      normalizeDriveVideoUrl(video.videoUrl),
                    );
                    const isAddingThis = addingVideoId === video.id;
                    return (
                      <div
                        key={video.id}
                        className="flex min-w-0 items-center gap-2.5 rounded-xl border border-[#E5E2D0] bg-[#FAF9F0]/50 p-2.5"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#5A5A40]/10 text-[#5A5A40]">
                          <Video className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p
                            className="truncate text-xs font-medium text-stone-800"
                            title={video.name}
                          >
                            {video.name}
                          </p>
                          {isAlreadyAdded && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                              <Check className="h-3 w-3" /> Agregado
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={addingVideoId !== null}
                          onClick={() => void handleSelect(video)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#5A5A40] hover:bg-[#484833] px-2.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer disabled:opacity-50"
                        >
                          {isAddingThis ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Video className="h-3 w-3" />
                          )}
                          <span>{isAddingThis ? 'Agregando…' : 'Agregar'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex min-h-20 flex-col items-center justify-center gap-1.5 py-3 text-center text-stone-500">
                <Video className="h-6 w-6 text-stone-300" />
                <p className="text-xs">
                  {folders.length > 0
                    ? 'No hay videos en esta carpeta; abre una subcarpeta.'
                    : 'Esta carpeta de Drive no contiene videos ni subcarpetas.'}
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
