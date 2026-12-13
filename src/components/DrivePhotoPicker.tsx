import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Folder,
  Images,
  Video,
  Loader2,
  X,
} from 'lucide-react';
import type { WeddingSettings } from '../types.ts';
import { parseDriveFolderUrl } from '../lib/driveFolder.ts';
import { getDrivePhotoFallbackTitle, parseDrivePhotoTitles } from '../lib/galleryPhotoTitles.ts';
import type { DriveGalleryPhoto } from './DriveFolderPhotos.tsx';
import { DriveVideoBrowser } from './DriveVideoBrowser.tsx';

type Destination = 'gallery' | 'hero' | 'video';
type DriveFolder = { id: string; name: string; browseToken: string };
type BrowserResponse = {
  folderName?: string;
  folders?: DriveFolder[];
  photos?: DriveGalleryPhoto[];
  videos?: Array<{ id: string; name: string; videoUrl: string }>;
  nextPageToken?: string;
  error?: string;
};

interface DrivePhotoPickerProps {
  settings: WeddingSettings;
  onChange: (updated: Partial<WeddingSettings>) => void;
  defaultDestination?: Destination;
  className?: string;
  inline?: boolean;
  addedVideoUrls?: string[];
  onSelectVideo?: (video: { id: string; name: string; videoUrl: string }) => void | Promise<void>;
}

const parsePhotoIds = (value?: string): string[] => {
  try {
    const parsed = JSON.parse(value || '[]');
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
};

const parseHeroPhotos = (settings: WeddingSettings): string[] => {
  try {
    const parsed = JSON.parse(settings.heroPhotos || '[]');
    if (Array.isArray(parsed)) return parsed.filter((url): url is string => typeof url === 'string' && Boolean(url));
  } catch {
    if (settings.heroPhotos?.includes(',')) {
      return settings.heroPhotos.split(',').map((url) => url.trim()).filter(Boolean);
    }
  }
  return settings.coverPhoto ? [settings.coverPhoto] : [];
};

const isDrivePhotoUrl = (url: string) => url.startsWith('/api/drive-folders/') && /\/photos\/[^/]+\/thumbnail/.test(url);

export const DrivePhotoPicker: React.FC<DrivePhotoPickerProps> = ({
  settings,
  onChange,
  defaultDestination = 'gallery',
  className = '',
  inline = defaultDestination === 'video',
  addedVideoUrls = [],
  onSelectVideo,
}) => {
  const folder = useMemo(() => parseDriveFolderUrl(settings.galleryExternalAlbumUrl), [settings.galleryExternalAlbumUrl]);
  const [isOpen, setIsOpen] = useState(false);
  const [isInlineOpen, setIsInlineOpen] = useState(false);
  const [destination, setDestination] = useState<Destination>(defaultDestination);
  const [trail, setTrail] = useState<Array<{ name: string; browseToken?: string }>>([{ name: 'Carpeta principal' }]);
  const [folders, setFolders] = useState<DriveFolder[]>([]);
  const [photos, setPhotos] = useState<DriveGalleryPhoto[]>([]);
  const [videos, setVideos] = useState<NonNullable<BrowserResponse['videos']>>([]);
  const [nextPageToken, setNextPageToken] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [drivePhotoTitleDrafts, setDrivePhotoTitleDrafts] = useState<Record<string, string>>(() => parseDrivePhotoTitles(settings.galleryDrivePhotoTitles));
  const [pendingDrivePhotoTitleIds, setPendingDrivePhotoTitleIds] = useState<Set<string>>(() => new Set());

  const selectionMode = settings.galleryDrivePhotoSelectionMode === 'selected' ? 'selected' : 'all';
  const maxDrivePhotos = settings.planAccess?.maxDrivePhotos ?? 'unlimited';
  const usesDrivePhotoLimit = typeof maxDrivePhotos === 'number';
  const effectiveSelectionMode = usesDrivePhotoLimit ? 'selected' : selectionMode;
  const galleryPhotoIds = useMemo(() => new Set(parsePhotoIds(settings.galleryDrivePhotoIds)), [settings.galleryDrivePhotoIds]);
  const galleryPhotoTitles = drivePhotoTitleDrafts;
  const heroPhotoUrls = useMemo(() => new Set(parseHeroPhotos(settings)), [settings.heroPhotos, settings.coverPhoto]);

  useEffect(() => {
    const savedTitles = parseDrivePhotoTitles(settings.galleryDrivePhotoTitles);
    setDrivePhotoTitleDrafts((current) => ({
      ...savedTitles,
      ...Object.fromEntries([...pendingDrivePhotoTitleIds].filter((id) => id in current).map((id) => [id, current[id]])),
    }));
  }, [settings.galleryDrivePhotoTitles, pendingDrivePhotoTitleIds]);

  const loadFolder = useCallback(async (token: string | undefined, pageToken?: string, append = false) => {
    if (!folder) return;
    append ? setLoadingMore(true) : setLoading(true);
    setError('');
    try {
      const query = new URLSearchParams({ weddingId: String(settings.id || 1) });
      if (token) query.set('browseToken', token);
      else if (folder.resourceKey) query.set('resourceKey', folder.resourceKey);
      if (pageToken) query.set('pageToken', pageToken);
      const response = await fetch(`/api/drive-folders/${encodeURIComponent(folder.folderId)}/browse?${query}`);
      const result = await response.json() as BrowserResponse;
      if (!response.ok) throw new Error(result.error || 'No se pudo abrir esta carpeta de Drive.');
      setFolders(Array.isArray(result.folders) ? result.folders : []);
      setPhotos((current) => append ? [...current, ...(result.photos || [])] : (result.photos || []));
      setVideos(result.videos || []);
      setNextPageToken(result.nextPageToken);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'No se pudo abrir esta carpeta de Drive.');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [folder, settings.id]);

  const currentToken = trail[trail.length - 1]?.browseToken;
  useEffect(() => {
    if (isOpen && folder) void loadFolder(currentToken);
  }, [isOpen, folder, currentToken, loadFolder]);

  const openPicker = () => {
    setDestination(defaultDestination);
    setTrail([{ name: 'Carpeta principal' }]);
    setIsOpen(true);
  };

  const isPhotoSelected = (photo: DriveGalleryPhoto) => destination === 'gallery'
    ? effectiveSelectionMode === 'all' ? !galleryPhotoIds.has(photo.id) : galleryPhotoIds.has(photo.id)
    : heroPhotoUrls.has(photo.fullUrl || photo.thumbnailUrl);
  const mediaDestination: Destination = defaultDestination === 'video' ? 'video' : destination;

  const heroDriveIds = new Set([...heroPhotoUrls].map((url) => url.match(/\/photos\/([^/]+)\/thumbnail/)?.[1]).filter((id): id is string => Boolean(id)));
  const selectedGalleryDriveIds = effectiveSelectionMode === 'selected'
    ? galleryPhotoIds
    : new Set(photos.filter((photo) => !galleryPhotoIds.has(photo.id)).map((photo) => photo.id));
  const totalSelectedDriveCount = new Set([...heroDriveIds, ...selectedGalleryDriveIds]).size;
  const selectionLimitReached = usesDrivePhotoLimit && totalSelectedDriveCount >= maxDrivePhotos;

  const toggleGalleryPhoto = (photoId: string) => {
    const alreadySelected = effectiveSelectionMode === 'all' ? !galleryPhotoIds.has(photoId) : galleryPhotoIds.has(photoId);
    if (!alreadySelected && usesDrivePhotoLimit && totalSelectedDriveCount >= maxDrivePhotos) return;
    const nextIds = new Set(galleryPhotoIds);
    if (effectiveSelectionMode === 'all') {
      if (nextIds.has(photoId)) nextIds.delete(photoId);
      else nextIds.add(photoId);
    } else if (nextIds.has(photoId)) {
      nextIds.delete(photoId);
    } else {
      nextIds.add(photoId);
    }
    onChange({
      galleryDrivePhotoSelectionMode: effectiveSelectionMode,
      galleryDrivePhotoIds: JSON.stringify([...nextIds]),
    });
  };

  const toggleHeroPhoto = (photo: DriveGalleryPhoto) => {
    const current = parseHeroPhotos(settings);
    const editableCurrent = usesDrivePhotoLimit ? current.filter(isDrivePhotoUrl) : current;
    const imageUrl = photo.fullUrl || photo.thumbnailUrl;
    const exists = editableCurrent.includes(imageUrl);
    if (!exists && usesDrivePhotoLimit && totalSelectedDriveCount >= maxDrivePhotos) return;
    if (exists && editableCurrent.length <= 1 && !usesDrivePhotoLimit) return;
    const updated = exists
      ? editableCurrent.filter((url) => url !== imageUrl)
      : [...editableCurrent, imageUrl];
    const currentCover = usesDrivePhotoLimit && !isDrivePhotoUrl(String(settings.coverPhoto || ''))
      ? ''
      : String(settings.coverPhoto || '');
    const nextCover = currentCover === imageUrl
      ? (updated[0] || '')
      : (currentCover || updated[0] || '');
    onChange({
      heroPhotos: JSON.stringify(updated),
      ...(usesDrivePhotoLimit ? { coverPhoto: nextCover } : nextCover ? { coverPhoto: nextCover } : {}),
    });
  };

  const handleDrivePhotoTitleChange = (photoId: string, title: string) => {
    setDrivePhotoTitleDrafts((current) => ({ ...current, [photoId]: title }));
    setPendingDrivePhotoTitleIds((current) => new Set(current).add(photoId));
  };

  const saveDrivePhotoTitleDraft = (photoId: string) => {
    if (!pendingDrivePhotoTitleIds.has(photoId)) return;
    onChange({ galleryDrivePhotoTitles: JSON.stringify({ ...parseDrivePhotoTitles(settings.galleryDrivePhotoTitles), ...drivePhotoTitleDrafts }) });
    setPendingDrivePhotoTitleIds((current) => {
      const next = new Set(current);
      next.delete(photoId);
      return next;
    });
  };

  const setVisibleGalleryPhotos = (select: boolean) => {
    if (usesDrivePhotoLimit && select) return;
    const nextIds = new Set(galleryPhotoIds);
    for (const photo of photos) {
      if (selectionMode === 'all') {
        if (select) nextIds.delete(photo.id);
        else nextIds.add(photo.id);
      } else if (select) {
        nextIds.add(photo.id);
      } else {
        nextIds.delete(photo.id);
      }
    }
    onChange({ galleryDrivePhotoSelectionMode: selectionMode, galleryDrivePhotoIds: JSON.stringify([...nextIds]) });
  };

  const activeGalleryCount = selectionMode === 'all'
    ? (usesDrivePhotoLimit ? `${galleryPhotoIds.size} seleccionadas` : galleryPhotoIds.size ? `Todas, menos ${galleryPhotoIds.size}` : 'Todas las fotos')
    : `${galleryPhotoIds.size} seleccionadas`;
  const activeHeroCount = `${heroPhotoUrls.size} en portada`;

  const modal = isOpen && typeof document !== 'undefined' ? createPortal(
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-stone-950/60 p-3 backdrop-blur-sm" onMouseDown={(event) => {
      if (event.target === event.currentTarget) setIsOpen(false);
    }}>
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#E5E2D0] bg-[#FFFEF9] shadow-2xl">
        <header className="flex items-center justify-between gap-4 border-b border-[#E5E2D0] px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#5A5A40]/10 text-[#5A5A40]"><Images className="h-5 w-5" /></span>
            <div className="min-w-0">
              <h3 className="font-serif text-lg font-bold text-stone-900">Elegir contenido de Google Drive</h3>
              <p className="truncate text-xs text-stone-500">Explora carpetas y subcarpetas del álbum compartido.</p>
            </div>
          </div>
          <button type="button" onClick={() => setIsOpen(false)} className="rounded-lg p-2 text-stone-500 hover:bg-stone-100" aria-label="Cerrar selector"><X className="h-5 w-5" /></button>
        </header>

        {defaultDestination !== 'video' && <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E2D0] px-4 py-3 sm:px-6">
          <div className="inline-flex rounded-xl border border-[#E5E2D0] bg-white p-1">
            <button type="button" onClick={() => setDestination('gallery')} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${destination === 'gallery' ? 'bg-[#5A5A40] text-white' : 'text-stone-600'}`}>
              Galería · {activeGalleryCount}
            </button>
            <button type="button" onClick={() => setDestination('hero')} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${destination === 'hero' ? 'bg-[#5A5A40] text-white' : 'text-stone-600'}`}>
              Hero · {activeHeroCount}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {destination === 'gallery' && !usesDrivePhotoLimit ? <>
              <button type="button" onClick={() => onChange({ galleryDrivePhotoSelectionMode: 'all', galleryDrivePhotoIds: '[]' })} className="rounded-lg border border-[#E5E2D0] bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50">Marcar todas del álbum</button>
              <button type="button" onClick={() => onChange({ galleryDrivePhotoSelectionMode: 'selected', galleryDrivePhotoIds: '[]' })} className="rounded-lg border border-[#E5E2D0] bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50">Desmarcar todas</button>
              {photos.length > 0 && <button type="button" onClick={() => setVisibleGalleryPhotos(!photos.every((photo) => isPhotoSelected(photo)))} className="rounded-lg border border-[#E5E2D0] bg-white px-3 py-1.5 text-xs text-stone-600 hover:bg-stone-50">{photos.every((photo) => isPhotoSelected(photo)) ? 'Desmarcar esta carpeta' : 'Marcar esta carpeta'}</button>}
            </> : <p className="self-center text-xs text-stone-500">{usesDrivePhotoLimit ? `Selecciona hasta ${maxDrivePhotos} fotos entre la galería y el hero (${Math.min(totalSelectedDriveCount, maxDrivePhotos)} elegidas).` : 'Las fotos marcadas se agregan al pase automático de portada.'}</p>}
          </div>
        </div>}

        <nav aria-label="Ruta de carpetas" className="flex items-center gap-1 overflow-x-auto border-b border-[#E5E2D0] px-4 py-2 text-xs sm:px-6">
          {trail.map((item, index) => <React.Fragment key={`${item.name}-${index}`}>
            {index > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-stone-400" />}
            <button type="button" onClick={() => {
              if (index < trail.length - 1) {
                setTrail(trail.slice(0, index + 1));
                void loadFolder(item.browseToken);
              }
            }} className={`shrink-0 rounded-md px-1.5 py-1 ${index === trail.length - 1 ? 'font-semibold text-stone-900' : 'text-stone-500 hover:bg-stone-100'}`}>{item.name}</button>
          </React.Fragment>)}
        </nav>

        <main className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          {!folder ? <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Primero pega y guarda una URL de carpeta de Google Drive en la configuración del álbum.</div> : <>
            {error && <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>}
            {loading ? <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-stone-500"><Loader2 className="h-5 w-5 animate-spin" />Cargando carpeta…</div> : <>
              {folders.length > 0 && <section className="mb-6">
                <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-stone-500">Carpetas ({folders.length})</h4>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {folders.map((child) => <button type="button" key={child.id} onClick={() => {
                    setTrail((current) => [...current, { name: child.name, browseToken: child.browseToken }]);
                  }} className="flex min-w-0 items-center gap-2 rounded-xl border border-[#E5E2D0] bg-white px-3 py-2.5 text-left text-sm text-stone-700 hover:border-[#5A5A40] hover:bg-[#FAF9F0]">
                    <Folder className="h-4 w-4 shrink-0 text-[#9B7A37]" /><span className="truncate">{child.name}</span><ChevronRight className="ml-auto h-4 w-4 shrink-0 text-stone-400" />
                  </button>)}
                </div>
              </section>}
              {videos.length > 0 && <section className="mb-6">
                <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-stone-500">Videos de esta carpeta ({videos.length})</h4>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {videos.map((video) => <div key={video.id} className="flex min-w-0 items-center gap-3 rounded-xl border border-[#E5E2D0] bg-white p-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#5A5A40]/10 text-[#5A5A40]"><Video className="h-5 w-5" /></span>
                    <span className="min-w-0 flex-1 truncate text-xs font-medium text-stone-700" title={video.name}>{video.name}</span>
                    <button type="button" onClick={async () => {
                      await onSelectVideo?.(video);
                      setIsOpen(false);
                    }} className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#5A5A40] px-2.5 py-2 text-[11px] font-semibold text-white"><Video className="h-3 w-3" />Agregar a Video</button>
                  </div>)}
                </div>
              </section>}
              {mediaDestination !== 'video' && photos.length > 0 ? <section>
                <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-stone-500">Fotos de esta carpeta ({photos.length}{nextPageToken ? '+' : ''})</h4>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {photos.map((photo) => {
                    const selected = isPhotoSelected(photo);
                    const fallbackTitle = getDrivePhotoFallbackTitle(photo.name);
                    const photoTitle = galleryPhotoTitles[photo.id] ?? fallbackTitle;
                    return <div key={photo.id} className="min-w-0 space-y-1.5">
                      <button type="button" onClick={() => destination === 'gallery' ? toggleGalleryPhoto(photo.id) : toggleHeroPhoto(photo)} disabled={!selected && selectionLimitReached} className={`group relative aspect-square w-full overflow-hidden rounded-xl border-2 text-left transition disabled:cursor-not-allowed disabled:opacity-45 ${selected ? 'border-[#5A5A40] ring-2 ring-[#5A5A40]/15' : 'border-transparent hover:border-stone-300'}`} aria-pressed={selected} title={photoTitle}>
                        <img src={photo.thumbnailUrl} alt={photoTitle} loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                        <span className={`absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-md shadow ${selected ? 'bg-[#5A5A40] text-white' : 'bg-white/90 text-stone-500'}`}><Check className="h-4 w-4" /></span>
                        <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/75 to-transparent px-2 pb-2 pt-6 text-[10px] text-white">{photoTitle}</span>
                      </button>
                      {destination === 'gallery' && <label className="block text-[10px] font-medium text-stone-600">
                        <span className="mb-1 block">Título de la foto</span>
                        <input type="text" maxLength={120} value={photoTitle} onChange={(event) => handleDrivePhotoTitleChange(photo.id, event.target.value)} onBlur={() => saveDrivePhotoTitleDraft(photo.id)} className="w-full rounded-lg border border-[#E5E2D0] bg-white px-2 py-1.5 text-[11px] text-stone-800 focus:border-[#5A5A40] focus:outline-none focus:ring-1 focus:ring-[#5A5A40]" aria-label={`Título para ${photo.name}`} />
                      </label>}
                    </div>;
                  })}
                </div>
                {nextPageToken && <div className="mt-4 text-center"><button type="button" disabled={loadingMore} onClick={() => void loadFolder(currentToken, nextPageToken, true)} className="inline-flex items-center gap-2 rounded-xl border border-[#E5E2D0] bg-white px-4 py-2 text-xs font-semibold text-stone-700 disabled:opacity-50">{loadingMore && <Loader2 className="h-4 w-4 animate-spin" />}Cargar más fotos</button></div>}
              </section> : mediaDestination === 'video' && videos.length === 0 && folders.length === 0 ? <div className="flex min-h-40 flex-col items-center justify-center gap-2 text-center text-stone-500"><Video className="h-8 w-8 text-stone-300" /><p className="text-sm">Esta carpeta no contiene videos ni subcarpetas.</p></div> : null}
            </>}
          </>}
        </main>
        <footer className="flex items-center justify-between gap-3 border-t border-[#E5E2D0] px-4 py-3 sm:px-6">
          <button type="button" disabled={trail.length <= 1} onClick={() => {
            const parentTrail = trail.slice(0, -1);
            setTrail(parentTrail);
            void loadFolder(parentTrail[parentTrail.length - 1]?.browseToken);
          }} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 disabled:opacity-40"><ChevronLeft className="h-4 w-4" />Carpeta anterior</button>
          <span className="text-[11px] text-stone-500">La configuración se guarda con “Guardar todo”.</span>
          <button type="button" onClick={() => setIsOpen(false)} className="rounded-lg bg-[#5A5A40] px-4 py-2 text-xs font-bold text-white">Listo</button>
        </footer>
      </div>
    </div>,
    document.body,
  ) : null;

  if (inline && defaultDestination === 'video') {
    return (
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={() => setIsInlineOpen((prev) => !prev)}
          aria-expanded={isInlineOpen}
          className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[#5A5A40]/20 bg-white px-3.5 py-2 text-xs font-semibold text-[#484833] shadow-xs hover:bg-[#FAF9F0] cursor-pointer ${className}`}
        >
          <Video className="h-4 w-4" />
          <span>{isInlineOpen ? 'Ocultar videos de Drive' : 'Elegir video de Drive'}</span>
        </button>
        {isInlineOpen && (
          <DriveVideoBrowser
            settings={settings}
            weddingId={settings.id}
            addedVideoUrls={addedVideoUrls}
            onSelectVideo={async (video) => {
              await onSelectVideo?.(video);
            }}
          />
        )}
      </div>
    );
  }

  return <>
    <button type="button" onClick={openPicker} className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[#5A5A40]/20 bg-white px-3.5 py-2 text-xs font-semibold text-[#484833] shadow-xs hover:bg-[#FAF9F0] ${className}`}>
      {defaultDestination === 'video' ? <Video className="h-4 w-4" /> : <Images className="h-4 w-4" />}{defaultDestination === 'hero' ? 'Elegir fotos de Drive para el hero' : defaultDestination === 'video' ? 'Elegir video de Drive' : 'Elegir fotos de Drive'}
    </button>
    {modal}
  </>;
};
