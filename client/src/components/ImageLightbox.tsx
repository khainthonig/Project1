import {
  type PointerEvent,
  type WheelEvent,
  useEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface ImageLightboxProps {
  images: string[];
  currentIndex: number;
  altPrefix?: string;
  onClose: () => void;
  onChangeIndex?: (nextIndex: number) => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;

export function ImageLightbox({
  images,
  currentIndex,
  altPrefix = 'Ảnh',
  onClose,
  onChangeIndex,
}: ImageLightboxProps) {
  const safeIndex =
    currentIndex >= 0 && currentIndex < images.length ? currentIndex : 0;
  const src = images[safeIndex];

  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    moved: false,
  });

  const resetZoom = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const applyZoom = (next: number) => {
    const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(next.toFixed(2))));
    setZoom(clamped);
    if (clamped <= 1) {
      setOffset({ x: 0, y: 0 });
    }
  };

  const handlePrev = () => {
    if (!onChangeIndex || images.length <= 1) return;
    resetZoom();
    onChangeIndex((safeIndex - 1 + images.length) % images.length);
  };

  const handleNext = () => {
    if (!onChangeIndex || images.length <= 1) return;
    resetZoom();
    onChangeIndex((safeIndex + 1) % images.length);
  };

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') handlePrev();
      else if (e.key === 'ArrowRight') handleNext();
      else if (e.key === '+' || e.key === '=') applyZoom(zoom + 0.5);
      else if (e.key === '-') applyZoom(zoom - 0.5);
      else if (e.key === '0') resetZoom();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  });

  if (!src) return null;

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.35 : -0.35;
    applyZoom(zoom + delta);
  };

  const handlePointerDown = (e: PointerEvent<HTMLImageElement>) => {
    if (zoom <= 1) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: PointerEvent<HTMLImageElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      dragRef.current.moved = true;
    }
    setOffset({
      x: dragRef.current.origX + dx,
      y: dragRef.current.origY + dy,
    });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[9999] flex flex-col bg-black/92 backdrop-blur-xs select-none"
      onClick={onClose}
      onWheel={handleWheel}
    >
      {/* Thanh công cụ trên cùng: đếm ảnh, zoom +/-/reset và nút Đóng rõ ràng */}
      <div
        className="relative z-20 flex items-center justify-between gap-2 px-3 py-3 sm:px-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
          {images.length > 1 ? `${safeIndex + 1} / ${images.length}` : 'Xem ảnh'}
        </div>

        <div className="flex items-center gap-1.5 rounded-full bg-white/15 p-1 text-white backdrop-blur-md">
          <button
            type="button"
            onClick={() => applyZoom(zoom - 0.5)}
            disabled={zoom <= MIN_ZOOM}
            aria-label="Thu nhỏ"
            title="Thu nhỏ (-)"
            className="flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-white/20 disabled:opacity-40"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="min-w-[44px] text-center text-xs font-semibold tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => applyZoom(zoom + 0.5)}
            disabled={zoom >= MAX_ZOOM}
            aria-label="Phóng to"
            title="Phóng to (+)"
            className="flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-white/20 disabled:opacity-40"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          {zoom > 1 && (
            <button
              type="button"
              onClick={resetZoom}
              aria-label="Đặt lại kích thước"
              title="Về 100%"
              className="flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-white/20"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng xem ảnh"
          className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3.5 py-2 text-xs font-semibold text-white shadow-lg transition hover:bg-rose-600"
        >
          <X className="h-4 w-4" />
          <span>Đóng</span>
        </button>
      </div>

      {/* Khu vực ảnh chính */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden p-3 sm:p-6">
        {images.length > 1 && onChangeIndex && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handlePrev();
              }}
              aria-label="Ảnh trước"
              className="absolute left-3 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white ring-1 ring-white/20 transition hover:bg-black/80 sm:left-5 sm:h-11 sm:w-11"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleNext();
              }}
              aria-label="Ảnh tiếp theo"
              className="absolute right-3 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white ring-1 ring-white/20 transition hover:bg-black/80 sm:right-5 sm:h-11 sm:w-11"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </>
        )}

        <img
          src={src}
          alt={`${altPrefix} ${safeIndex + 1}`}
          draggable={false}
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => {
            e.stopPropagation();
            if (zoom > 1) resetZoom();
            else applyZoom(2);
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{
            transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${zoom})`,
            touchAction: zoom > 1 ? 'none' : 'manipulation',
          }}
          className={`max-h-[82vh] max-w-[92vw] rounded-xl object-contain transition-transform duration-150 ease-out ${
            zoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'
          }`}
        />
      </div>

      {/* Gợi ý thao tác nhanh */}
      <div className="pb-3 text-center text-[11px] text-white/60">
        Nhấn đúp hoặc cuộn chuột để phóng to · Bấm ra ngoài hoặc nhấn ESC để đóng
      </div>
    </div>,
    document.body
  );
}
