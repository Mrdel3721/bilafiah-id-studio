import { useState, useRef, useEffect } from 'react';
import { GlassCard, GlassButton } from '@/components/ui/GlassComponents';

export interface CropResult {
  blob: Blob;
  width: number;
  height: number;
}

interface ImageCropModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (result: CropResult) => Promise<void>;
  src: string;
  aspectRatio: number; // width / height
  title?: string;
}

export function ImageCropModal({ isOpen, onClose, onConfirm, src, aspectRatio, title = 'Atur Foto' }: ImageCropModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [confirmStatus, setConfirmStatus] = useState('');
  const [confirmError, setConfirmError] = useState('');
  const [removeBg, setRemoveBg] = useState(true);

  const containerSize = 320;
  const cropSize = 280;
  const cropWidth = cropSize;
  const cropHeight = cropSize / aspectRatio;

  // Reset when src changes
  useEffect(() => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
  }, [src]);

  useEffect(() => {
    const preview = previewRef.current;
    if (!isOpen || !preview) return;

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const delta = event.deltaY > 0 ? -0.02 : 0.02;
      setScale((previous) => Math.min(Math.max(previous + delta, 0.2), 2));
    };

    preview.addEventListener('wheel', handleWheel, { passive: false });
    return () => preview.removeEventListener('wheel', handleWheel);
  }, [isOpen]);

  function handleImageLoad() {
    const img = imageRef.current;
    if (!img) return;
    const naturalRatio = img.naturalWidth / img.naturalHeight;
    if (naturalRatio > aspectRatio) {
      // Image is wider than crop - fit height
      setScale(cropHeight / img.naturalHeight * (containerSize / cropSize));
    } else {
      // Image is taller than crop - fit width
      setScale(cropWidth / img.naturalWidth * (containerSize / cropSize));
    }
    setPosition({ x: 0, y: 0 });
  }

  function handleMouseDown(e: React.MouseEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX, y: e.clientY });
    e.preventDefault();
  }

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (!isDragging || !dragStart) return;
    const dx = (e.clientX - dragStart.x) / scale;
    const dy = (e.clientY - dragStart.y) / scale;
    setPosition((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
    setDragStart({ x: e.clientX, y: e.clientY });
  }

  function handleMouseUp() {
    setIsDragging(false);
    setDragStart(null);
  }

  function handleTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    const touch = e.touches[0];
    if (!touch || e.touches.length !== 1) return;
    setIsDragging(true);
    setDragStart({ x: touch.clientX, y: touch.clientY });
  }

  function handleTouchMove(e: React.TouchEvent<HTMLDivElement>) {
    const touch = e.touches[0];
    if (!touch || !isDragging || !dragStart || e.touches.length !== 1) return;
    const dx = (touch.clientX - dragStart.x) / scale;
    const dy = (touch.clientY - dragStart.y) / scale;
    setPosition((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
    setDragStart({ x: touch.clientX, y: touch.clientY });
  }

  async function handleConfirm() {
    if (isConfirming) return;
    const canvas = canvasRef.current;
    const img = imageRef.current;
    if (!canvas || !img || !img.complete || !img.naturalWidth || !img.naturalHeight) {
      setConfirmError('Foto belum siap dipotong. Tunggu hingga pratinjau selesai dimuat.');
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setConfirmError('Browser tidak dapat memproses foto. Silakan coba browser lain.');
      return;
    }

    setIsConfirming(true);
    setConfirmStatus('Memotong foto...');
    setConfirmError('');
    try {
      const outputWidth = 800;
      const outputHeight = Math.round(outputWidth / aspectRatio);
      canvas.width = outputWidth;
      canvas.height = outputHeight;

      const sourceWidth = Math.min(cropWidth / scale, img.naturalWidth);
      const sourceHeight = Math.min(cropHeight / scale, img.naturalHeight);
      const cropX = img.naturalWidth / 2 - cropWidth / (2 * scale) - position.x;
      const cropY = img.naturalHeight / 2 - cropHeight / (2 * scale) - position.y;
      const sx = Math.max(0, Math.min(cropX, img.naturalWidth - sourceWidth));
      const sy = Math.max(0, Math.min(cropY, img.naturalHeight - sourceHeight));
      const sWidth = Math.min(sourceWidth, img.naturalWidth - sx);
      const sHeight = Math.min(sourceHeight, img.naturalHeight - sy);
      if (![sx, sy, sWidth, sHeight].every(Number.isFinite) || sWidth <= 0 || sHeight <= 0) {
        throw new Error('Area crop foto tidak valid. Atur ulang posisi foto lalu coba lagi.');
      }

      ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, outputWidth, outputHeight);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => {
          if (result) resolve(result);
          else reject(new Error('Browser gagal menghasilkan file foto hasil crop.'));
        }, 'image/png');
      });
      if (blob.size === 0 || blob.type !== 'image/png') {
        throw new Error('Hasil crop foto kosong atau bukan PNG yang valid.');
      }

      let finalBlob = blob;
      if (removeBg) {
        setConfirmStatus('Menghapus latar belakang foto...');
        try {
          const { removeBackground } = await import('@imgly/background-removal');
          const timeoutPromise = new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('Waktu proses AI habis (15 detik). Menggunakan foto asli.')), 15000)
          );
          finalBlob = await Promise.race([
            removeBackground(blob, {
              model: 'isnet_quint8',
              output: { format: 'image/png' },
            }),
            timeoutPromise,
          ]);
        } catch {
          // Fallback aman ke foto hasil crop asli jika AI timeout atau gagal mengunduh model
          finalBlob = blob;
        }
      }

      setConfirmStatus('Mengunggah foto...');
      await onConfirm({ blob: finalBlob, width: outputWidth, height: outputHeight });
    } catch (error) {
      setConfirmError(error instanceof Error ? error.message : 'Gagal menyiapkan atau menyimpan foto.');
    } finally {
      setIsConfirming(false);
      setConfirmStatus('');
    }
  }

  const handleMouseMoveWrapper = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    handleMouseMove(e);
  };

  const handleMouseUpWrapper = () => handleMouseUp();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="crop-title">
      <div className="absolute inset-0 bg-navy-deep/55" onClick={() => !isConfirming && onClose()} aria-hidden="true" />
      <GlassCard strong className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] p-0 animate-in fade-in zoom-in-95 duration-200 sm:rounded-[28px]">
        <div className="flex shrink-0 items-center justify-between border-b border-white/20 p-4">
          <h2 id="crop-title" className="text-lg font-bold text-navy-deep">{title}</h2>
          <button onClick={onClose} disabled={isConfirming} className="p-1.5 rounded-xl text-navy-slate/50 hover:text-navy-deep hover:bg-white/50 transition-colors disabled:opacity-50" aria-label="Tutup">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div
            className="relative mx-auto h-[240px] w-[240px] touch-none select-none sm:h-[320px] sm:w-[320px]"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMoveWrapper}
            onMouseUp={handleMouseUpWrapper}
            onMouseLeave={handleMouseUpWrapper}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleMouseUpWrapper}
            ref={previewRef}
          >
            {/* Preview area */}
            <div className="absolute inset-0 rounded-2xl overflow-hidden" style={{ background: 'linear-gradient(45deg, #f0f0f0 25%, transparent 25%), linear-gradient(-45deg, #f0f0f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #f0f0f0 75%), linear-gradient(-45deg, transparent 75%, #f0f0f0 75%)', backgroundSize: '20px 20px', backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px' }}>
              <img
                ref={imageRef}
                src={src}
                alt="Preview"
                onLoad={handleImageLoad}
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  transform: `translate(-50%, -50%) scale(${scale}) translate(${position.x}px, ${position.y}px)`,
                  transformOrigin: 'center center',
                  maxWidth: 'none',
                  maxHeight: 'none',
                  userSelect: 'none',
                }}
                draggable={false}
              />
            </div>
            {/* Crop overlay */}
            <div
              className="absolute border-2 border-champagne/80"
              style={{
                left: '50%',
                top: '50%',
                transform: 'translate(-50%, -50%)',
                width: cropWidth,
                height: cropHeight,
                borderRadius: '16px',
                boxShadow: '0 0 0 9999px rgba(11, 25, 44, 0.5)',
                pointerEvents: 'none',
              }}
            />
          </div>
          <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
          <div className="flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setScale((s) => Math.max(s - 0.1, 0.2))}
              className="rounded-xl bg-white/70 p-2 text-navy-deep transition-colors hover:bg-white/90"
              aria-label="Zoom out"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 12H6" /></svg>
            </button>
            <input
              type="range"
              min={0.2}
              max={2}
              step={0.02}
              value={Math.min(Math.max(scale, 0.2), 2)}
              onChange={(e) => setScale(Number(e.target.value))}
              className="h-2 flex-1 cursor-pointer accent-[#0B192C]"
              aria-label="Zoom slider"
            />
            <span className="w-12 text-center text-xs font-semibold text-navy-slate">{Math.round(scale * 100)}%</span>
            <button
              type="button"
              onClick={() => setScale((s) => Math.min(s + 0.1, 2))}
              className="rounded-xl bg-white/70 p-2 text-navy-deep transition-colors hover:bg-white/90"
              aria-label="Zoom in"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 6v12M6 12h12" /></svg>
            </button>
          </div>
          <p className="text-xs text-center text-navy-slate/60">Seret foto untuk mengatur posisi. Scroll untuk zoom.</p>
          <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-navy-deep/10 bg-navy-deep/[0.03] px-4 py-3 text-sm">
            <div>
              <span className="font-semibold text-navy-deep">Hapus Background Otomatis</span>
              <p className="text-xs text-navy-slate">Hasilkan foto PNG transparan agar menyatu dengan kartu</p>
            </div>
            <input
              type="checkbox"
              checked={removeBg}
              onChange={(e) => setRemoveBg(e.target.checked)}
              disabled={isConfirming}
              className="h-4 w-4 accent-[#0B192C]"
            />
          </label>
          {confirmError && <p role="alert" className="w-full rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{confirmError}</p>}
        </div>
        <div className="flex shrink-0 gap-3 border-t border-navy-deep/10 bg-white/95 px-5 py-4">
          <GlassButton variant="ghost" className="flex-1" onClick={onClose} disabled={isConfirming}>Batal</GlassButton>
          <GlassButton variant="primary" className="flex-1" onClick={handleConfirm} loading={isConfirming}>
            {isConfirming ? (confirmStatus || 'Menyimpan foto...') : 'Gunakan Foto Ini'}
          </GlassButton>
        </div>
      </GlassCard>
    </div>
  );
}
