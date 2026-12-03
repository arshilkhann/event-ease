import React, { useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { CheckInPassModal, MaterialIcon } from '../components/SharedUI';
import { useEventEase } from '../store/EventEaseContext';
import { getWorkshopMetrics, normalizeCheckInPayload } from '../utils/eventEaseHelpers';

export const VenueCheckinScreen: React.FC = () => {
  const {
    workshops,
    registrations,
    currentUser,
    offlineMode,
    offlineCheckInQueue,
    navigate,
    checkInByCode,
    checkInRegistrationRow,
    unmarkCheckIn,
    setOfflineMode,
    syncOfflineQueue,
    exportAttendanceCsv,
  } = useEventEase();

  const publishedWorkshops = workshops.filter((w) => w.status === 'Published');
  const [selectedWsId, setSelectedWsId] = useState<string>('ws_esp32');
  const [codeInput, setCodeInput] = useState('');
  const [lookupSearch, setLookupSearch] = useState('');
  const [resultFeedback, setResultFeedback] = useState<{
    status: 'success' | 'already' | 'wrong_workshop' | 'invalid' | 'queued';
    title: string;
    desc: string;
  } | null>(null);

  // QR scanner state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [lastScannedPreview, setLastScannedPreview] = useState<string | null>(null);
  const [passModal, setPassModal] = useState<{
    title: string;
    code: string;
    holderName: string;
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastScanRef = useRef<{ value: string; ts: number }>({ value: '', ts: 0 });

  const selectedWs = workshops.find((w) => w.id === selectedWsId) || publishedWorkshops[0];
  const metrics = getWorkshopMetrics(selectedWs, registrations);

  const lookupRows = useMemo(() => {
    const q = lookupSearch.trim().toLowerCase();
    return registrations
      .filter((r) => r.workshopId === selectedWs.id && !r.isPast)
      .filter((r) => {
        if (!q) return true;
        return `${r.userName} ${r.userEmail} ${r.checkInCode}`.toLowerCase().includes(q);
      });
  }, [registrations, selectedWs.id, lookupSearch]);

  const stopCamera = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const handleDecodedQr = (rawData: string) => {
    const normalized = normalizeCheckInPayload(rawData).code;
    const now = Date.now();
    if (
      normalized &&
      lastScanRef.current.value === normalized &&
      now - lastScanRef.current.ts < 2500
    ) {
      return;
    }
    lastScanRef.current = { value: normalized, ts: now };
    setLastScannedPreview(normalized || rawData);
    const res = checkInByCode(selectedWs.id, rawData, 'qr');
    setResultFeedback(res);
  };

  const scanFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) return;

    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      const w = video.videoWidth;
      const h = video.videoHeight;
      if (w > 0 && h > 0) {
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0, w, h);
          const imageData = ctx.getImageData(0, 0, w, h);
          const code = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: 'attemptBoth',
          });
          if (code && code.data) {
            handleDecodedQr(code.data);
          }
        }
      }
    }
    rafRef.current = requestAnimationFrame(scanFrame);
  };

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Camera access is unavailable in this browser context. Use "Scan QR Image" or enter the backup code below.'
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
        rafRef.current = requestAnimationFrame(scanFrame);
      });
    } catch {
      setCameraError(
        'Camera permission was denied or no camera device was found. You can still upload a QR pass image or enter a backup code.'
      );
      stopCamera();
    }
  };

  const handleQrFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'attemptBoth',
        });
        if (decoded && decoded.data) {
          lastScanRef.current = { value: '', ts: 0 };
          handleDecodedQr(decoded.data);
        } else {
          setResultFeedback({
            status: 'invalid',
            title: 'No QR code detected in image',
            desc: 'Make sure the uploaded image clearly shows an Event Ease QR pass.',
          });
        }
      }
      URL.revokeObjectURL(objectUrl);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setResultFeedback({
        status: 'invalid',
        title: 'Could not read image file',
        desc: 'Please choose a PNG or JPG screenshot of a QR check-in pass.',
      });
    };
    img.src = objectUrl;
  };

  const handleVerifyCode = (e: React.FormEvent) => {
    e.preventDefault();
    const res = checkInByCode(selectedWs.id, codeInput, 'code');
    setResultFeedback(res);
    if (res.status === 'success' || res.status === 'queued') {
      setCodeInput('');
    }
  };

  const canOverride = currentUser?.role === 'organizer' || currentUser?.role === 'admin';

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => navigate({ screen: 'organizer-dashboard' })}
              className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
            >
              <span className="w-8 h-8 rounded bg-light-primary text-light-on-primary flex items-center justify-center">
                <MaterialIcon name="event_available" className="text-[18px]" />
              </span>
              <span className="font-headline text-[18px] font-semibold text-light-on-surface">
                Event Ease
              </span>
            </button>

            <nav aria-label="Organizer" className="hidden md:flex items-center gap-1">
              <button
                type="button"
                onClick={() => navigate({ screen: 'organizer-dashboard' })}
                className="px-3.5 py-2 rounded font-label text-[14px] font-semibold text-light-on-surface-variant hover:bg-light-surface-container-low whitespace-nowrap"
              >
                Overview
              </button>
              <button
                type="button"
                aria-current="page"
                className="px-3.5 py-2 rounded bg-light-surface-variant text-light-primary font-label text-[14px] font-semibold whitespace-nowrap"
              >
                Check-in
              </button>
              <button
                type="button"
                onClick={() => navigate({ screen: 'create-workshop' })}
                className="px-3.5 py-2 rounded font-label text-[14px] font-semibold text-light-on-surface-variant hover:bg-light-surface-container-low whitespace-nowrap"
              >
                Create Workshop
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => (offlineMode ? syncOfflineQueue() : setOfflineMode(true))}
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full border font-label text-[12px] font-semibold whitespace-nowrap ${
                offlineMode
                  ? 'bg-warning-container text-on-warning-container border-warning/30'
                  : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant'
              }`}
            >
              <MaterialIcon name={offlineMode ? 'cloud_off' : 'cloud_done'} className="text-[15px]" />
              {offlineMode ? `Offline (${offlineCheckInQueue.length} queued)` : 'Online Sync'}
            </button>
            <span className="font-label text-[12px] font-semibold px-3 py-1 rounded-full bg-success-container text-on-success-container tabular-nums whitespace-nowrap">
              {metrics.checkedInCount} / {metrics.seatsUsed} Checked In
            </span>
          </div>
        </div>
      </header>

      {offlineMode && (
        <div className="bg-warning-container text-on-warning-container border-b border-warning/30">
          <div className="max-w-4xl mx-auto px-4 md:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] font-medium">
              Connectivity lost — check-ins are queueing locally ({offlineCheckInQueue.length} pending sync).
            </span>
            <button
              type="button"
              onClick={syncOfflineQueue}
              className="px-3 py-1 rounded bg-light-primary text-light-on-primary font-label text-[12px] font-semibold"
            >
              Reconnect &amp; Sync
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 md:px-6 py-6 pb-20 flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <span className="font-label text-[12px] font-semibold text-light-primary">
              Volunteer Check-in Desk · {selectedWs.venue}
            </span>
            <h1 className="font-headline text-[30px] md:text-[36px] leading-[42px] font-bold text-light-on-surface">
              {selectedWs.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select workshop for check-in"
              value={selectedWs.id}
              onChange={(e) => {
                setSelectedWsId(e.target.value);
                setResultFeedback(null);
              }}
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-[13px] font-semibold"
            >
              {publishedWorkshops.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => exportAttendanceCsv(selectedWs.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-[12px] font-semibold whitespace-nowrap shrink-0"
            >
              <MaterialIcon name="download" className="text-[16px] text-light-primary" />
              Export Attendance
            </button>
          </div>
        </div>

        {/* QR Code Scanner & Manual Code Entry */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 md:p-6 flex flex-col gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-[22px] font-semibold text-light-on-surface">
                QR Code Check-in
              </h2>
              <p className="font-body text-[13px] text-light-on-surface-variant">
                Scan an attendee&apos;s Event Ease QR pass with your camera, upload a pass image, or enter their backup code.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {cameraActive ? (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded bg-light-error text-light-on-error hover:opacity-95 font-label text-[13px] font-semibold whitespace-nowrap"
                >
                  <MaterialIcon name="videocam_off" className="text-[17px]" />
                  Stop Camera
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-[13px] font-semibold whitespace-nowrap"
                >
                  <MaterialIcon name="qr_code_scanner" className="text-[17px]" />
                  Scan QR with Camera
                </button>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container font-label text-[13px] font-semibold whitespace-nowrap"
              >
                <MaterialIcon name="upload_file" className="text-[17px]" />
                Scan QR Image
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/*"
                onChange={handleQrFileChange}
                className="hidden"
                aria-label="Upload QR pass image to check in"
              />
            </div>
          </div>

          {cameraError && (
            <div className="p-3.5 rounded bg-warning-container text-on-warning-container flex items-start gap-2.5 text-[13px]">
              <MaterialIcon name="videocam_off" className="text-[18px] mt-0.5 shrink-0" />
              <span>{cameraError}</span>
            </div>
          )}

          {cameraActive && (
            <div className="relative rounded-md overflow-hidden border border-light-primary bg-light-inverse-surface flex flex-col items-center justify-center">
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full max-h-72 object-cover"
              />
              <canvas ref={canvasRef} className="hidden" />
              {/* Scanner reticle overlay */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="w-48 h-48 relative">
                  <span className="absolute top-0 left-0 w-7 h-7 border-t-4 border-l-4 border-light-on-primary-container rounded-tl" />
                  <span className="absolute top-0 right-0 w-7 h-7 border-t-4 border-r-4 border-light-on-primary-container rounded-tr" />
                  <span className="absolute bottom-0 left-0 w-7 h-7 border-b-4 border-l-4 border-light-on-primary-container rounded-bl" />
                  <span className="absolute bottom-0 right-0 w-7 h-7 border-b-4 border-r-4 border-light-on-primary-container rounded-br" />
                </div>
              </div>
              <div className="w-full px-4 py-2 bg-light-inverse-surface/90 text-light-inverse-on-surface flex items-center justify-between text-[12px]">
                <span>Point camera at an Event Ease QR pass</span>
                {lastScannedPreview && (
                  <span className="font-mono text-light-inverse-primary tabular-nums">
                    Last scanned: {lastScannedPreview}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Backup manual code entry */}
          <div className="pt-4 border-t border-light-surface-container flex flex-col gap-2">
            <label
              htmlFor="manual-checkin-code"
              className="font-label text-[12px] font-semibold text-light-on-surface-variant"
            >
              Or verify alphanumeric backup code
            </label>
            <form onSubmit={handleVerifyCode} className="flex flex-col sm:flex-row gap-2">
              <input
                id="manual-checkin-code"
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="Enter code (e.g. EE-3104C, EE-7721F, EE-4910B)"
                className="flex-1 rounded border border-light-outline-variant px-4 py-3 font-mono text-[14px] uppercase focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
              />
              <button
                type="submit"
                className="px-6 py-3 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-[14px] font-semibold whitespace-nowrap"
              >
                Check In Code
              </button>
            </form>
          </div>

          {resultFeedback && (
            <div
              className={`p-4 rounded flex items-center justify-between gap-4 ${
                resultFeedback.status === 'success'
                  ? 'bg-success-container text-on-success-container'
                  : resultFeedback.status === 'already' || resultFeedback.status === 'queued'
                    ? 'bg-warning-container text-on-warning-container'
                    : 'bg-light-error-container text-light-on-error-container'
              }`}
            >
              <div className="flex items-center gap-3">
                <MaterialIcon
                  name={
                    resultFeedback.status === 'success'
                      ? 'check_circle'
                      : resultFeedback.status === 'already' || resultFeedback.status === 'queued'
                        ? 'info'
                        : 'error'
                  }
                  className="text-[24px]"
                />
                <div>
                  <p className="font-title text-[16px] font-semibold">{resultFeedback.title}</p>
                  <p className="font-body text-[12px]">{resultFeedback.desc}</p>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Quick Attendee Lookup */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col">
          <div className="p-5 border-b border-light-surface-container flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-[22px] font-semibold text-light-on-surface">
                Attendee lookup
              </h2>
              <p className="font-body text-[12px] text-light-on-surface-variant tabular-nums">
                {metrics.checkedInCount} attended · {metrics.seatsUsed} confirmed seats
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={lookupSearch}
                onChange={(e) => setLookupSearch(e.target.value)}
                placeholder="Search name or code..."
                className="w-full sm:w-56 rounded border border-light-outline-variant px-3.5 py-2 text-[14px] focus:border-light-primary focus:outline-none"
              />
              <button
                type="button"
                onClick={() => exportAttendanceCsv(selectedWs.id, true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container font-label text-[12px] font-semibold whitespace-nowrap"
              >
                <MaterialIcon name="fact_check" className="text-[16px] text-success" />
                Export Checked-in Only
              </button>
            </div>
          </div>

          <div className="divide-y divide-light-surface-container">
            {lookupRows.length === 0 ? (
              <p className="p-6 text-center text-[14px] text-light-on-surface-variant">
                No attendees match your lookup.
              </p>
            ) : (
              lookupRows.map((row) => (
                <div
                  key={row.id}
                  className="p-4 px-5 flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <p className="font-title text-[14px] font-semibold text-light-on-surface">
                      {row.userName}
                    </p>
                    <p
                      className={`font-mono text-[12px] ${
                        row.status === 'Waitlisted'
                          ? 'text-warning'
                          : row.status === 'Attended'
                            ? 'text-success'
                            : 'text-light-on-surface-variant'
                      }`}
                    >
                      {row.status === 'Waitlisted'
                        ? `Waitlisted #${row.waitlistPosition || 1} · Not Confirmed`
                        : `${row.checkInCode} · ${row.status}${
                            row.checkedInAt ? ` (${row.checkedInAt})` : ''
                          }`}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {row.status !== 'Waitlisted' && row.status !== 'Cancelled' && (
                      <button
                        type="button"
                        onClick={() =>
                          setPassModal({
                            title: selectedWs.title,
                            code: row.checkInCode,
                            holderName: row.userName,
                          })
                        }
                        title="View or download attendee QR pass"
                        className="inline-flex items-center gap-1 px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container font-label text-[12px] font-semibold whitespace-nowrap"
                      >
                        <MaterialIcon name="qr_code_2" className="text-[15px]" />
                        QR Pass
                      </button>
                    )}

                    {row.status === 'Confirmed' && (
                      <button
                        type="button"
                        onClick={() => {
                          const res = checkInRegistrationRow(row.id);
                          if (res.ok) {
                            setResultFeedback({
                              status: 'success',
                              title: `Checked in: ${row.userName}`,
                              desc: 'Marked Attended at venue desk.',
                            });
                          }
                        }}
                        className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-[12px] font-semibold whitespace-nowrap"
                      >
                        Check In
                      </button>
                    )}
                    {row.status === 'Attended' && (
                      <>
                        <span className="px-3.5 py-2 rounded bg-success-container text-on-success-container font-label text-[12px] font-semibold whitespace-nowrap">
                          Attended
                        </span>
                        {canOverride && (
                          <button
                            type="button"
                            onClick={() => unmarkCheckIn(row.id)}
                            className="px-2.5 py-2 rounded border border-light-outline-variant text-light-on-surface-variant hover:text-light-error font-label text-[11px] font-semibold whitespace-nowrap"
                          >
                            Unmark
                          </button>
                        )}
                      </>
                    )}
                    {row.status === 'Waitlisted' && (
                      <div className="flex items-center gap-2">
                        <span className="px-4 py-2 rounded bg-warning-container text-on-warning-container font-label text-[12px] font-semibold whitespace-nowrap">
                          Waitlisted
                        </span>
                        {canOverride && (
                          <button
                            type="button"
                            onClick={() => checkInRegistrationRow(row.id, true)}
                            className="px-3 py-2 rounded border border-light-outline-variant text-light-primary font-label text-[11px] font-semibold whitespace-nowrap"
                          >
                            Override
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </main>

      {passModal && (
        <CheckInPassModal
          title={passModal.title}
          code={passModal.code}
          holderName={passModal.holderName}
          venue={selectedWs.venue}
          dateLabel={selectedWs.dateLabel}
          onClose={() => setPassModal(null)}
        />
      )}
    </div>
  );
};
