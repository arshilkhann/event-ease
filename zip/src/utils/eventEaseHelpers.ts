import QRCode from 'qrcode';
import { Registration, Workshop } from '../types/eventEase';

export function generateCheckInCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `EE-${suffix}`;
}

export function normalizeCheckInPayload(raw: string): {
  code: string;
  workshopIdHint?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { code: '' };

  // JSON payload support
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed.code === 'string') {
        return {
          code: parsed.code.trim().toUpperCase(),
          workshopIdHint:
            typeof parsed.workshopId === 'string' ? parsed.workshopId : undefined,
        };
      }
    } catch {
      // fall through
    }
  }

  // URL query param support
  const urlMatch = trimmed.match(/[?&]code=([A-Za-z0-9-]+)/i);
  if (urlMatch) {
    return { code: urlMatch[1].toUpperCase() };
  }

  // Pipe-delimited Event Ease QR payload: EVENTEASE|workshopId|EE-XXXX
  if (trimmed.toUpperCase().startsWith('EVENTEASE|')) {
    const parts = trimmed.split('|');
    if (parts.length >= 3) {
      return {
        workshopIdHint: parts[1].trim(),
        code: parts[2].trim().toUpperCase(),
      };
    }
  }

  // Colon-prefixed Event Ease QR payload: EVENTEASE:EE-XXXX
  if (trimmed.toUpperCase().startsWith('EVENTEASE:')) {
    return { code: trimmed.slice('EVENTEASE:'.length).trim().toUpperCase() };
  }

  return { code: trimmed.toUpperCase() };
}

export function getQrMatrix(payload: string): { size: number; isDark: (r: number, c: number) => boolean } {
  const qr = QRCode.create(payload, { errorCorrectionLevel: 'M' });
  const size = qr.modules.size;
  const data = qr.modules.data;
  return {
    size,
    isDark: (r: number, c: number) => Boolean(data[r * size + c]),
  };
}

export function downloadQrPassPng(code: string, title: string, holderName: string) {
  const normalized = code.trim().toUpperCase();
  const qr = getQrMatrix(`EVENTEASE:${normalized}`);
  const width = 640;
  const height = 800;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Card background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Subtle card border
  ctx.strokeStyle = '#BDC9C6';
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 12, width - 24, height - 24);

  // Header band
  ctx.fillStyle = '#005C55';
  ctx.fillRect(12, 12, width - 24, 96);

  ctx.fillStyle = '#A3FAEF';
  ctx.font = '600 18px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('EVENT EASE · VENUE CHECK-IN PASS', 42, 52);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 24px sans-serif';
  const truncatedTitle = title.length > 36 ? title.slice(0, 35) + '…' : title;
  ctx.fillText(truncatedTitle, 42, 86);

  // QR matrix centered with generous quiet zone
  const qrDisplaySize = 380;
  const quietModules = 3;
  const totalModules = qr.size + quietModules * 2;
  const cell = qrDisplaySize / totalModules;
  const startX = (width - qrDisplaySize) / 2;
  const startY = 148;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(startX, startY, qrDisplaySize, qrDisplaySize);

  const isFinderCell = (r: number, c: number) =>
    (r < 7 && c < 7) ||
    (r < 7 && c >= qr.size - 7) ||
    (r >= qr.size - 7 && c < 7);

  // Draw rounded data modules
  ctx.fillStyle = '#181C1C';
  for (let r = 0; r < qr.size; r++) {
    for (let c = 0; c < qr.size; c++) {
      if (isFinderCell(r, c) || !qr.isDark(r, c)) continue;
      const x = startX + (c + quietModules) * cell;
      const y = startY + (r + quietModules) * cell;
      const pad = cell * 0.06;
      const s = cell - pad * 2;
      ctx.beginPath();
      ctx.roundRect(x + pad, y + pad, s, s, s * 0.24);
      ctx.fill();
    }
  }

  // Draw 3 precision teal finder patterns
  const drawFinder = (originR: number, originC: number) => {
    const fx = startX + (originC + quietModules) * cell;
    const fy = startY + (originR + quietModules) * cell;
    const outer = 7 * cell;
    const innerCut = 5 * cell;
    const pupil = 3 * cell;

    ctx.fillStyle = '#005C55';
    ctx.beginPath();
    ctx.roundRect(fx, fy, outer, outer, cell * 1.4);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(fx + cell, fy + cell, innerCut, innerCut, cell * 0.9);
    ctx.fill();

    ctx.fillStyle = '#005C55';
    ctx.beginPath();
    ctx.roundRect(fx + 2 * cell, fy + 2 * cell, pupil, pupil, cell * 0.65);
    ctx.fill();
  };

  drawFinder(0, 0);
  drawFinder(0, qr.size - 7);
  drawFinder(qr.size - 7, 0);

  // Divider line
  ctx.strokeStyle = '#D9E5E2';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(42, 566);
  ctx.lineTo(width - 42, 566);
  ctx.stroke();
  ctx.setLineDash([]);

  // Backup code & holder name
  ctx.textAlign = 'center';
  ctx.fillStyle = '#3E4947';
  ctx.font = '600 16px sans-serif';
  ctx.fillText('CHECK-IN CODE', width / 2, 612);

  ctx.fillStyle = '#005C55';
  ctx.font = '700 44px monospace';
  ctx.fillText(normalized, width / 2, 668);

  ctx.fillStyle = '#181C1C';
  ctx.font = '600 20px sans-serif';
  ctx.fillText(`Attendee: ${holderName}`, width / 2, 724);

  ctx.fillStyle = '#6E7977';
  ctx.font = '400 14px sans-serif';
  ctx.fillText('Present this QR code at the Event Ease venue desk', width / 2, 756);

  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = `event-ease-pass-${normalized}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function getWorkshopMetrics(workshop: Workshop, registrations: Registration[]) {
  const wsRegs = registrations.filter((r) => r.workshopId === workshop.id && !r.isPast);
  const occupiedRows = wsRegs.filter(
    (r) => r.status === 'Confirmed' || r.status === 'Offered' || r.status === 'Attended'
  ).length;
  const waitlistRows = wsRegs.filter((r) => r.status === 'Waitlisted').length;
  const attendedRows = wsRegs.filter((r) => r.status === 'Attended').length;

  const seatsUsed = Math.min(workshop.capacity, workshop.baseOccupiedCount + occupiedRows);
  const seatsLeft = Math.max(0, workshop.capacity - seatsUsed);
  const waitlistCount = workshop.baseWaitlistCount + waitlistRows;
  const checkedInCount = workshop.baseCheckedInCount + attendedRows;
  const fillPercent = workshop.capacity > 0 ? Math.min(100, Math.round((seatsUsed / workshop.capacity) * 1000) / 10) : 0;

  return {
    seatsUsed,
    seatsLeft,
    waitlistCount,
    checkedInCount,
    fillPercent,
    isFull: seatsLeft === 0,
  };
}

export function downloadWorkshopIcs(workshop: Workshop) {
  const formatIcsDate = (iso: string) => {
    const d = new Date(iso);
    return d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  };
  const url = `${window.location.origin}/#workshop/${workshop.id}`;
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Event Ease//Workshop Platform//EN',
    'BEGIN:VEVENT',
    `UID:${workshop.id}@eventease.in`,
    `DTSTAMP:${formatIcsDate(new Date().toISOString())}`,
    `DTSTART:${formatIcsDate(workshop.startIso)}`,
    `DTEND:${formatIcsDate(workshop.endIso)}`,
    `SUMMARY:${workshop.title}`,
    `LOCATION:${workshop.venue} (${workshop.venueDetail})`,
    `DESCRIPTION:${workshop.description.replace(/\n/g, ' ')} — Details: ${url}`,
    `URL:${url}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${workshop.id}-event-ease.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
}

export function downloadRegistrationsCsv(workshop: Workshop, registrations: Registration[]) {
  const wsRegs = registrations.filter((r) => r.workshopId === workshop.id && !r.isPast);
  const headers = [
    'Name',
    'Email',
    'Affiliation',
    'Status',
    'Check-in Code',
    'Registered At',
    'Checked In At',
    'Source',
  ];
  const escape = (val: string) => `"${(val || '').replace(/"/g, '""')}"`;
  const rows = wsRegs.map((r) => [
    escape(r.userName),
    escape(r.userEmail),
    escape(r.affiliation),
    escape(r.status),
    escape(r.checkInCode),
    escape(r.registeredAt),
    escape(r.checkedInAt || ''),
    escape(r.source || 'self'),
  ]);

  const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${workshop.id}-registrations.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
}

export function downloadAttendanceCsv(
  workshop: Workshop,
  registrations: Registration[],
  onlyPresent = false
): { totalCount: number; presentCount: number } {
  const seatHolders = registrations
    .filter(
      (r) =>
        r.workshopId === workshop.id &&
        !r.isPast &&
        (r.status === 'Attended' ||
          r.status === 'Confirmed' ||
          r.status === 'Offered' ||
          r.status === 'No-show')
    )
    .sort((a, b) => {
      const rank = (s: Registration['status']) =>
        s === 'Attended' ? 0 : s === 'Confirmed' ? 1 : s === 'Offered' ? 2 : 3;
      return rank(a.status) - rank(b.status);
    });

  const exportRows = onlyPresent
    ? seatHolders.filter((r) => r.status === 'Attended')
    : seatHolders;
  const presentCount = seatHolders.filter((r) => r.status === 'Attended').length;

  const headers = [
    'Workshop',
    'Date',
    'Venue',
    'Participant Name',
    'Email',
    'Affiliation',
    'Check-in Code',
    'Attendance Status',
    'Checked In At',
    'Checked In By',
  ];
  const escape = (val: string) => `"${(val || '').replace(/"/g, '""')}"`;

  const attendanceLabel = (status: Registration['status']) => {
    if (status === 'Attended') return 'Present';
    if (status === 'No-show') return 'No-show';
    if (status === 'Offered') return 'Offer Pending';
    return 'Absent (Not Checked In)';
  };

  const rows = exportRows.map((r) => [
    escape(workshop.title),
    escape(workshop.dateLabel),
    escape(workshop.venue),
    escape(r.userName),
    escape(r.userEmail),
    escape(r.affiliation),
    escape(r.checkInCode),
    escape(attendanceLabel(r.status)),
    escape(r.checkedInAt || '—'),
    escape(r.checkedInBy || (r.status === 'Attended' ? 'Venue Desk' : '—')),
  ]);

  const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${workshop.id}-attendance${onlyPresent ? '-present' : ''}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);

  return { totalCount: seatHolders.length, presentCount };
}

export function formatUtcTimestamp(): string {
  return new Date().toISOString().split('.')[0] + 'Z';
}

export function isWorkshopOverlapping(a: Workshop, b: Workshop): boolean {
  if (a.id === b.id) return false;
  const aStart = new Date(a.startIso).getTime();
  const aEnd = new Date(a.endIso).getTime();
  const bStart = new Date(b.startIso).getTime();
  const bEnd = new Date(b.endIso).getTime();
  return aStart < bEnd && bStart < aEnd;
}
