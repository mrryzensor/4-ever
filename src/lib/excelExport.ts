import type { GalleryPhoto, Guest, GuestStats, PhotoComment, WeddingSettings } from '../types.ts';
import { parseGuestCompanionNames } from './guestCompanions.ts';
import { parseCustomRsvpDetails, parseRsvpOptionalFields } from './rsvpOptionalFields.ts';

export type ExportableGalleryPhoto = GalleryPhoto & {
  driveFileId?: string;
};

export type ExportablePhotoComment = PhotoComment & {
  driveFileId?: string;
};

function sanitizeFileNamePart(value: string | null | undefined, fallback: string): string {
  const cleaned = (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return cleaned || fallback;
}

function getTodayDateStamp(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDateTime(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('es-PE', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatGuestStatus(status: Guest['status']): string {
  switch (status) {
    case 'confirmed':
      return 'Confirmado';
    case 'declined':
      return 'No asiste';
    default:
      return 'Pendiente';
  }
}

function formatFilterLabel(filterStatus?: string): string {
  switch (filterStatus) {
    case 'confirmed':
      return 'Solo confirmados';
    case 'pending':
      return 'Solo pendientes';
    case 'declined':
      return 'Solo declinados';
    default:
      return 'Todos los invitados';
  }
}

function computeColumnWidths(rows: Array<Record<string, unknown>>, headers: string[]): Array<{ wch: number }> {
  return headers.map((header) => {
    let maxLen = header.length;
    for (const row of rows) {
      const cell = row[header];
      if (cell === null || cell === undefined) continue;
      const text = String(cell);
      const longestLine = text
        .split(/\r?\n/)
        .reduce((acc, line) => Math.max(acc, line.length), 0);
      if (longestLine > maxLen) maxLen = longestLine;
    }
    return { wch: Math.min(55, Math.max(12, maxLen + 3)) };
  });
}

function buildSheetFromRows(
  XLSX: typeof import('xlsx'),
  rows: Array<Record<string, unknown>>,
  headers: string[],
) {
  const worksheet = rows.length > 0
    ? XLSX.utils.json_to_sheet(rows, { header: headers })
    : XLSX.utils.aoa_to_sheet([headers]);
  worksheet['!cols'] = computeColumnWidths(rows, headers);
  return worksheet;
}

export interface ExportGuestsToExcelOptions {
  guests: Guest[];
  settings: WeddingSettings;
  stats?: GuestStats;
  filterStatus?: string;
  search?: string;
  eventLabel?: string;
}

export async function exportGuestsToExcel({
  guests,
  settings,
  stats,
  filterStatus,
  search,
  eventLabel = 'evento',
}: ExportGuestsToExcelOptions): Promise<string> {
  const XLSX = await import('xlsx');

  const optionalFields = parseRsvpOptionalFields(settings.rsvpOptionalFields);
  const customFields = optionalFields.filter((field) => field.id.startsWith('custom_'));

  const baseHeaders = [
    'Nombre',
    'Código',
    'Grupo',
    'Estado',
    'Pases Asignados',
    'Pases Confirmados',
    'Acompañantes',
    'Asiste Ceremonia',
    'Asiste Recepción',
    'Teléfono',
    'Email',
    'Restricciones',
    'Canción DJ',
    'Mensaje / Dedicatoria',
    'Rama / Invitación',
    ...customFields.map((field) => field.label || field.id),
    'Confirmado el',
    'Visto el',
  ];

  const guestRows: Array<Record<string, unknown>> = guests.map((guest) => {
    const companions = parseGuestCompanionNames(
      guest.companionNames,
      guest.fullName,
      guest.confirmedPasses || guest.allocatedPasses || 1,
    );
    const customDetails = parseCustomRsvpDetails(guest.customRsvpDetails);

    const row: Record<string, unknown> = {
      'Nombre': guest.fullName || '',
      'Código': guest.accessCode || '',
      'Grupo': guest.groupName || '',
      'Estado': formatGuestStatus(guest.status),
      'Pases Asignados': Number(guest.allocatedPasses) || 0,
      'Pases Confirmados': Number(guest.confirmedPasses) || 0,
      'Acompañantes': companions.join(', '),
      'Asiste Ceremonia': guest.attendingCeremony ? 'Sí' : 'No',
      'Asiste Recepción': guest.attendingReception ? 'Sí' : 'No',
      'Teléfono': guest.phone || '',
      'Email': guest.email || '',
      'Restricciones': guest.dietaryRestrictions || '',
      'Canción DJ': guest.suggestedSong || '',
      'Mensaje / Dedicatoria': guest.message || '',
      'Rama / Invitación': guest.rsvpBranchName || guest.rsvpBranchSlug || '',
      'Confirmado el': formatDateTime(guest.confirmedAt),
      'Visto el': formatDateTime(guest.viewedAt),
    };

    for (const field of customFields) {
      row[field.label || field.id] = customDetails[field.id] || '';
    }

    return row;
  });

  const computedConfirmedCount = stats?.confirmedCount ?? guests.filter((g) => g.status === 'confirmed').length;
  const computedPendingCount = stats?.pendingGuests ?? guests.filter((g) => g.status === 'pending').length;
  const computedDeclinedCount = stats?.declinedGuests ?? guests.filter((g) => g.status === 'declined').length;
  const computedAllocatedPasses = stats?.totalAllocatedPasses ?? guests.reduce((acc, g) => acc + (Number(g.allocatedPasses) || 0), 0);
  const computedConfirmedPasses = stats?.totalConfirmedPasses ?? guests.reduce((acc, g) => acc + (Number(g.confirmedPasses) || 0), 0);

  const summaryHeaders = ['Métrica', 'Valor'];
  const summaryRows: Array<Record<string, unknown>> = [
    { 'Métrica': 'Evento', 'Valor': settings.coupleNames || '' },
    { 'Métrica': 'Fecha del evento', 'Valor': settings.eventDate || '' },
    { 'Métrica': 'Fecha de exportación', 'Valor': formatDateTime(new Date().toISOString()) },
    { 'Métrica': 'Filtro aplicado', 'Valor': formatFilterLabel(filterStatus) },
    ...(search?.trim() ? [{ 'Métrica': 'Búsqueda aplicada', 'Valor': search.trim() }] : []),
    { 'Métrica': 'Registros exportados', 'Valor': guests.length },
    { 'Métrica': 'Total invitados (evento)', 'Valor': stats?.totalGuests ?? guests.length },
    { 'Métrica': 'Invitados confirmados', 'Valor': computedConfirmedCount },
    { 'Métrica': 'Invitados pendientes', 'Valor': computedPendingCount },
    { 'Métrica': 'Invitados que no asisten', 'Valor': computedDeclinedCount },
    { 'Métrica': 'Total pases asignados', 'Valor': computedAllocatedPasses },
    { 'Métrica': 'Total pases confirmados', 'Valor': computedConfirmedPasses },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, buildSheetFromRows(XLSX, guestRows, baseHeaders), 'Invitados y RSVP');
  XLSX.utils.book_append_sheet(workbook, buildSheetFromRows(XLSX, summaryRows, summaryHeaders), 'Resumen');

  const slugPart = sanitizeFileNamePart(settings.slug || settings.coupleNames, eventLabel);
  const fileName = `invitados_rsvp_${slugPart}_${getTodayDateStamp()}.xlsx`;
  XLSX.writeFile(workbook, fileName);
  return fileName;
}

export interface ExportGalleryToExcelOptions {
  photos: ExportableGalleryPhoto[];
  comments: ExportablePhotoComment[];
  settings: WeddingSettings;
  eventLabel?: string;
}

export async function exportGalleryToExcel({
  photos,
  comments,
  settings,
  eventLabel = 'evento',
}: ExportGalleryToExcelOptions): Promise<string> {
  const XLSX = await import('xlsx');

  const photoById = new Map<number, ExportableGalleryPhoto>();
  const commentsCountByPhotoId = new Map<number, number>();
  for (const photo of photos) {
    photoById.set(photo.id, photo);
  }
  for (const comment of comments) {
    commentsCountByPhotoId.set(comment.photoId, (commentsCountByPhotoId.get(comment.photoId) || 0) + 1);
  }

  const totalLikes = photos.reduce((acc, p) => acc + (Number(p.likesCount) || 0), 0);
  const topLikedPhoto = [...photos].sort((a, b) => (b.likesCount || 0) - (a.likesCount || 0))[0];

  const summaryHeaders = ['Métrica', 'Valor'];
  const summaryRows: Array<Record<string, unknown>> = [
    { 'Métrica': 'Evento', 'Valor': settings.coupleNames || '' },
    { 'Métrica': 'Fecha del evento', 'Valor': settings.eventDate || '' },
    { 'Métrica': 'Fecha de exportación', 'Valor': formatDateTime(new Date().toISOString()) },
    { 'Métrica': 'Total fotos publicadas', 'Valor': photos.length },
    { 'Métrica': 'Total "Me Gusta"', 'Valor': totalLikes },
    { 'Métrica': 'Total comentarios', 'Valor': comments.length },
    {
      'Métrica': 'Foto más querida',
      'Valor': topLikedPhoto
        ? `${topLikedPhoto.caption || `Foto #${topLikedPhoto.id}`} (${topLikedPhoto.likesCount || 0} Me gusta)`
        : 'Sin fotos',
    },
  ];

  const photoHeaders = [
    '#',
    'Título / Descripción',
    'Origen',
    'Autor',
    'Categoría',
    'Me Gusta',
    'Comentarios',
    'Aprobada',
    'Fecha',
    'URL',
  ];

  const photoRows: Array<Record<string, unknown>> = photos.map((photo, index) => ({
    '#': index + 1,
    'Título / Descripción': photo.caption || `Foto #${photo.id}`,
    'Origen': photo.driveFileId ? 'Google Drive' : 'Galería subida',
    'Autor': photo.authorName || '',
    'Categoría': photo.category || '',
    'Me Gusta': Number(photo.likesCount) || 0,
    'Comentarios': commentsCountByPhotoId.get(photo.id) || 0,
    'Aprobada': photo.approved ? 'Sí' : 'No',
    'Fecha': formatDateTime(photo.createdAt),
    'URL': photo.url || '',
  }));

  const commentHeaders = [
    '#',
    'Invitado',
    'Código Invitado',
    'Comentario / Dedicatoria',
    'Foto',
    'Origen Foto',
    'Fecha',
  ];

  const commentRows: Array<Record<string, unknown>> = comments.map((comment, index) => {
    const matchedPhoto = photoById.get(comment.photoId);
    return {
      '#': index + 1,
      'Invitado': comment.guestName || '',
      'Código Invitado': comment.guestCode || '',
      'Comentario / Dedicatoria': comment.message || '',
      'Foto': matchedPhoto?.caption || `Foto #${comment.photoId}`,
      'Origen Foto': comment.driveFileId || matchedPhoto?.driveFileId ? 'Google Drive' : 'Galería subida',
      'Fecha': formatDateTime(comment.createdAt),
    };
  });

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, buildSheetFromRows(XLSX, summaryRows, summaryHeaders), 'Resumen');
  XLSX.utils.book_append_sheet(workbook, buildSheetFromRows(XLSX, photoRows, photoHeaders), 'Fotos y Métricas');
  XLSX.utils.book_append_sheet(workbook, buildSheetFromRows(XLSX, commentRows, commentHeaders), 'Comentarios');

  const slugPart = sanitizeFileNamePart(settings.slug || settings.coupleNames, eventLabel);
  const fileName = `galeria_interaccion_${slugPart}_${getTodayDateStamp()}.xlsx`;
  XLSX.writeFile(workbook, fileName);
  return fileName;
}
