import type { WeddingVideo } from '../types.ts';

/**
 * Precarga de vídeos de la invitación.
 *
 * La carta/puerta de entrada bloquea el montaje de la sección de vídeo hasta
 * que el invitado abre, así que sin esto ese tiempo de lectura se desperdicia
 * y el búfer empieza recién al pulsar play. Aquí se pide la lista de vídeos
 * en cuanto cargan los ajustes y se calientan el póster y los primeros MB
 * del primer vídeo servido por el proxy de Drive: eso llena la caché del
 * navegador y, sobre todo, la del borde de Cloudflare, para que el
 * reproductor (y los siguientes invitados) reciban los primeros trozos sin
 * esperar a Drive.
 */

const DRIVE_PROXY_VIDEO = /^\/api\/drive-folders\/[^/]+\/videos\/[^/?#]+/;
const WARM_BYTES_FAST = 8 * 1024 * 1024;
const WARM_BYTES_SLOW = 2 * 1024 * 1024;

const videosCache = new Map<number, Promise<WeddingVideo[]>>();
const warmedWeddings = new Set<number>();

export const normalizeVideoUrl = (url: string): string =>
  url.replace(/^https:\/\/relative\.invalid/, '');

export const isDriveProxyVideoUrl = (url: string): boolean =>
  DRIVE_PROXY_VIDEO.test(normalizeVideoUrl(url.trim()));

export const deriveDrivePosterUrl = (url: string): string | undefined => {
  const match = /^(\/api\/drive-folders\/[^/]+\/videos\/[^/?#]+)(\?.*)?$/.exec(
    normalizeVideoUrl(url.trim()),
  );
  if (!match) return undefined;
  return `${match[1]}/poster${match[2] || ''}`;
};

/** Lista de vídeos compartida entre la precarga y la sección visible. */
export function fetchWeddingVideos(
  weddingId: number,
  forceRefresh = false,
): Promise<WeddingVideo[]> {
  if (!forceRefresh) {
    const cached = videosCache.get(weddingId);
    if (cached) return cached;
  }
  const request = (async () => {
    const res = await fetch(`/api/videos?weddingId=${weddingId}`);
    const data = await res.json().catch(() => []);
    return Array.isArray(data) ? (data as WeddingVideo[]) : [];
  })();
  videosCache.set(weddingId, request);
  // Un fallo no debe envenenar la caché: la sección reintentará al montarse.
  request.catch(() => {
    if (videosCache.get(weddingId) === request) videosCache.delete(weddingId);
  });
  return request;
}

export function invalidateWeddingVideos(weddingId?: number): void {
  if (weddingId === undefined) {
    videosCache.clear();
    warmedWeddings.clear();
    return;
  }
  videosCache.delete(weddingId);
  warmedWeddings.delete(weddingId);
}

type NetworkInformationLike = {
  saveData?: boolean;
  effectiveType?: string;
};

/** Bytes a calentar según la conexión; 0 = no gastar datos del invitado. */
function warmBudgetBytes(): number {
  const connection = (navigator as Navigator & { connection?: NetworkInformationLike })
    .connection;
  if (!connection) return WARM_BYTES_FAST;
  if (connection.saveData) return 0;
  const type = connection.effectiveType || '';
  if (type === 'slow-2g' || type === '2g') return 0;
  if (type === '3g') return WARM_BYTES_SLOW;
  return WARM_BYTES_FAST;
}

async function warmVideoBytes(url: string, bytes: number): Promise<void> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 30_000);
  try {
    const res = await fetch(url, {
      headers: { Range: `bytes=0-${bytes - 1}` },
      credentials: 'same-origin',
      // Sin guardar el 206 parcial en la caché HTTP del navegador: el
      // elemento <video> puede fallar al reutilizar una respuesta parcial
      // guardada por fetch. La petición igual calienta el borde de
      // Cloudflare, que es donde interesa que quede el vídeo.
      cache: 'no-store',
      signal: controller.signal,
      // La precarga nunca debe competir con la carta ni con la música.
      priority: 'low',
    } as RequestInit);
    if (!res.ok || !res.body) return;
    const reader = res.body.getReader();
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value?.byteLength || 0;
      if (received >= bytes) {
        await reader.cancel().catch(() => {});
        break;
      }
    }
  } catch {
    // Precarga oportunista: si falla, el reproductor carga como siempre.
  } finally {
    window.clearTimeout(timeout);
  }
}

function scheduleIdle(task: () => void): void {
  const idle = (
    window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    }
  ).requestIdleCallback;
  if (idle) {
    idle(task, { timeout: 2500 });
  } else {
    window.setTimeout(task, 900);
  }
}

/**
 * Calienta lista, póster y primeros MB del primer vídeo de Drive.
 * Se llama al cargar la invitación, mientras se ve la carta/puerta.
 */
export function preloadInvitationVideos(weddingId: number): void {
  if (!weddingId || warmedWeddings.has(weddingId)) return;
  warmedWeddings.add(weddingId);

  scheduleIdle(() => {
    void (async () => {
      try {
        const videos = await fetchWeddingVideos(weddingId);
        const first = videos.find(
          (video) => video.platform === 'direct' && isDriveProxyVideoUrl(video.videoUrl),
        );
        if (!first) return;

        const posterUrl = deriveDrivePosterUrl(first.videoUrl);
        if (posterUrl) {
          const image = new Image();
          image.src = posterUrl;
        }

        const budget = warmBudgetBytes();
        if (budget > 0) {
          await warmVideoBytes(normalizeVideoUrl(first.videoUrl), budget);
        }
      } catch {
        // Sin precarga se sigue como antes; nunca romper la invitación.
      }
    })();
  });
}
