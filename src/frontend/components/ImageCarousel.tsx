"use client";

import { useEffect, useRef, useState } from "react";
import { ListingPhoto } from "./ListingPhoto";
import { ChevronLeft, ChevronRight, X, ZoomIn } from "lucide-react";
import { resolveProductImageUrl } from "@/backend/lib/phone-images";

function getTouchDistance(touches: React.TouchList): number {
  const dx = touches[0].clientX - touches[1].clientX;
  const dy = touches[0].clientY - touches[1].clientY;
  return Math.hypot(dx, dy);
}

export function ImageCarousel({
  images,
  videos = [],
  title,
  slug,
}: {
  images: { id: string; url: string }[];
  videos?: string[];
  title: string;
  slug?: string;
}) {
  const [index, setIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [failedPhotos, setFailedPhotos] = useState<string[]>([]);
  const [failedVideos, setFailedVideos] = useState<string[]>([]);
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  const swipeStartX = useRef<number | null>(null);
  const pinchStartDist = useRef<number | null>(null);
  const pinchStartScale = useRef<number>(1);
  const panStart = useRef<{ x: number; y: number; originX: number; originY: number } | null>(null);
  const lastTapRef = useRef<number>(0);
  const lightboxBackdropRef = useRef<HTMLDialogElement | null>(null);
  const lightboxViewportRef = useRef<HTMLDivElement | null>(null);
  const scaleRef = useRef<number>(1);

  useEffect(() => {
    scaleRef.current = scale;
  }, [scale]);

  const safeImages =
    images.length > 0
      ? images.map((img, i) => ({
          ...img,
          url: img.url ? resolveProductImageUrl(img.url, slug, i) : "",
        }))
      : [{ id: "fallback", url: "" }];
  const current = safeImages[index] ?? safeImages[0];

  const canZoom = Boolean(current.url) && !failedPhotos.includes(current.url);

  function goNext() {
    if (safeImages.length <= 1) return;
    setIndex((i) => (i + 1) % safeImages.length);
  }

  function goPrev() {
    if (safeImages.length <= 1) return;
    setIndex((i) => (i - 1 + safeImages.length) % safeImages.length);
  }

  function resetZoom() {
    setScale(1);
    setPan({ x: 0, y: 0 });
  }

  function handleDoubleToggle() {
    if (scale > 1.1) {
      resetZoom();
    } else {
      setScale(2.4);
      setPan({ x: 0, y: 0 });
    }
  }

  function handleInlineTouchStart(e: React.TouchEvent) {
    if (e.touches.length === 1) {
      swipeStartX.current = e.touches[0].clientX;
    }
  }

  function handleInlineTouchEnd(e: React.TouchEvent) {
    if (swipeStartX.current === null || e.changedTouches.length === 0) return;
    const dx = e.changedTouches[0].clientX - swipeStartX.current;
    swipeStartX.current = null;
    if (Math.abs(dx) > 40) {
      if (dx < 0) goNext();
      else goPrev();
    }
  }

  useEffect(() => {
    if (!lightboxOpen) return;

    const prevOverflow = document.body.style.overflow;
    const prevTouchAction = document.documentElement.style.touchAction;
    document.body.style.overflow = "hidden";
    document.documentElement.style.touchAction = "none";

    const handleNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();

      const viewport = lightboxViewportRef.current;
      if (!viewport || !viewport.contains(e.target as Node)) return;

      const sensitivity = e.ctrlKey ? 0.012 : 0.004;
      const delta = -e.deltaY * sensitivity;
      setScale((prev) => {
        const next = Math.min(4, Math.max(1, Number((prev + delta).toFixed(2))));
        if (next <= 1) setPan({ x: 0, y: 0 });
        return next;
      });
    };

    const handleNativeTouchMove = (e: TouchEvent) => {
      if (e.touches.length >= 2 || scaleRef.current > 1.05) {
        e.preventDefault();
      }
    };

    const handleNativeGesture = (e: Event) => {
      e.preventDefault();
    };

    const backdrop = lightboxBackdropRef.current;
    backdrop?.showModal();
    window.addEventListener("wheel", handleNativeWheel, { passive: false });
    window.addEventListener("touchmove", handleNativeTouchMove, { passive: false });
    window.addEventListener("gesturestart", handleNativeGesture, { passive: false });
    window.addEventListener("gesturechange", handleNativeGesture, { passive: false });
    window.addEventListener("gestureend", handleNativeGesture, { passive: false });
    if (backdrop) {
      backdrop.addEventListener("touchmove", handleNativeTouchMove, { passive: false });
    }

    return () => {
      backdrop?.close();
      document.body.style.overflow = prevOverflow;
      document.documentElement.style.touchAction = prevTouchAction;
      window.removeEventListener("wheel", handleNativeWheel);
      window.removeEventListener("touchmove", handleNativeTouchMove);
      window.removeEventListener("gesturestart", handleNativeGesture);
      window.removeEventListener("gesturechange", handleNativeGesture);
      window.removeEventListener("gestureend", handleNativeGesture);
      if (backdrop) {
        backdrop.removeEventListener("touchmove", handleNativeTouchMove);
      }
    };
  }, [lightboxOpen]);

  function handleMouseDown(e: React.MouseEvent) {
    if (scale <= 1.05) return;
    e.preventDefault();
    panStart.current = {
      x: e.clientX,
      y: e.clientY,
      originX: pan.x,
      originY: pan.y,
    };
  }

  function handleMouseMove(e: React.MouseEvent) {
    if (!panStart.current || scale <= 1.05) return;
    const dx = e.clientX - panStart.current.x;
    const dy = e.clientY - panStart.current.y;
    setPan({ x: panStart.current.originX + dx, y: panStart.current.originY + dy });
  }

  function handleMouseUp() {
    panStart.current = null;
  }

  function handleLightboxTouchStart(e: React.TouchEvent) {
    if (e.touches.length === 2) {
      pinchStartDist.current = getTouchDistance(e.touches);
      pinchStartScale.current = scale;
      swipeStartX.current = null;
    } else if (e.touches.length === 1) {
      const now = Date.now();
      if (now - lastTapRef.current < 280) {
        handleDoubleToggle();
      }
      lastTapRef.current = now;

      if (scale > 1.05) {
        panStart.current = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
          originX: pan.x,
          originY: pan.y,
        };
      } else {
        swipeStartX.current = e.touches[0].clientX;
      }
    }
  }

  function handleLightboxTouchMove(e: React.TouchEvent) {
    if (e.touches.length === 2 && pinchStartDist.current) {
      const dist = getTouchDistance(e.touches);
      const next = Math.min(
        4,
        Math.max(1, Number((pinchStartScale.current * (dist / pinchStartDist.current)).toFixed(2)))
      );
      setScale(next);
      if (next <= 1) setPan({ x: 0, y: 0 });
    } else if (e.touches.length === 1 && scale > 1.05 && panStart.current) {
      const dx = e.touches[0].clientX - panStart.current.x;
      const dy = e.touches[0].clientY - panStart.current.y;
      setPan({ x: panStart.current.originX + dx, y: panStart.current.originY + dy });
    }
  }

  function handleLightboxTouchEnd(e: React.TouchEvent) {
    pinchStartDist.current = null;
    panStart.current = null;
    if (scale <= 1.05 && swipeStartX.current !== null && e.changedTouches.length > 0) {
      const dx = e.changedTouches[0].clientX - swipeStartX.current;
      swipeStartX.current = null;
      if (Math.abs(dx) > 45) {
        if (dx < 0) goNext();
        else goPrev();
      }
    }
  }

  return (
    <div className="space-y-3">
      <div
        className="group relative aspect-square w-full touch-pan-y overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100 select-none"
        onTouchStart={handleInlineTouchStart}
        onTouchEnd={handleInlineTouchEnd}
      >
        <ListingPhoto
          src={current.url}
          alt={title}
          width={600}
          height={600}
          fetchPriority="high"
          onError={() => setFailedPhotos(previous => [...previous, current.url])}
          decoding="async"
          onClick={() => {
            resetZoom();
            setLightboxOpen(true);
          }}
          className="h-full w-full cursor-zoom-in object-contain"
        />

        <span className="absolute bottom-3 left-3 rounded-full bg-black/70 px-3 py-1.5 text-xs font-semibold text-white" aria-live="polite">
          {index + 1} / {safeImages.length}
        </span>
        {canZoom && <button
          type="button"
          onClick={() => {
            resetZoom();
            setLightboxOpen(true);
          }}
          aria-label="Zoom image"
          className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold text-zinc-800 shadow hover:bg-white"
        >
          <ZoomIn className="h-3.5 w-3.5 text-emerald-600" />
          Zoom
        </button>}

        {safeImages.length > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous image"
              className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 text-zinc-800 shadow hover:bg-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next image"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 text-zinc-800 shadow hover:bg-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      {safeImages.length > 1 && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {safeImages.map((img, i) => (
            <button
              key={img.id}
              type="button"
              aria-label={`Show photo ${i + 1}`}
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
              className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                i === index
                  ? "border-emerald-600"
                  : "border-zinc-200 opacity-75 hover:opacity-100"
              }`}
            >
              <ListingPhoto
                compact
                src={img.url}
                alt={`${title} ${i + 1}`}
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}

      {(() => {
        const visibleVideos = (videos || [])
          .map((v) => v.trim())
          .filter((v) => Boolean(v) && !failedVideos.includes(v));
        if (visibleVideos.length === 0) return null;
        return (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-zinc-700">
              Device Inspection Video{visibleVideos.length > 1 ? "s" : ""} (
              {visibleVideos.length})
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {visibleVideos.map((vUrl, idx) => (
                <div
                  key={`${vUrl}-${idx}`}
                  className="overflow-hidden rounded-2xl border border-zinc-200 bg-black"
                >
                  <video
                    src={vUrl}
                    controls
                    playsInline
                    preload="metadata"
                    onError={() =>
                      setFailedVideos((prev) =>
                        prev.includes(vUrl) ? prev : [...prev, vUrl]
                      )
                    }
                    className="aspect-video w-full object-contain"
                  />
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {lightboxOpen && (
        <dialog
          aria-label={`Photos of ${title}`}
          onCancel={() => setLightboxOpen(false)}
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft") { resetZoom(); goPrev(); }
            if (event.key === "ArrowRight") { resetZoom(); goNext(); }
            if (event.key === "+" || event.key === "=") setScale(value => Math.min(4, value + 0.5));
            if (event.key === "-") resetZoom();
          }}
          ref={lightboxBackdropRef}
          className="fixed inset-0 z-50 m-0 flex h-dvh max-h-none w-full max-w-none touch-none overscroll-contain items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={() => setLightboxOpen(false)}
        >
          <div
            className="relative flex max-h-[92vh] w-full max-w-4xl flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex w-full items-start justify-between gap-3 text-white sm:items-center">
              <div className="min-w-0 flex-1 text-center sm:text-left">
                <p className="truncate text-sm font-semibold text-white">{title}</p>
                <p className="text-[11px] text-zinc-400">
                  {index + 1}/{safeImages.length} • Pinch, scroll or press + to zoom ({Math.round(scale * 100)}%)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                aria-label="Close zoom"
                className="hidden shrink-0 rounded-full bg-white/15 p-1.5 text-white hover:bg-white/25 sm:inline-flex"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div
              ref={lightboxViewportRef}
              className="relative flex h-[68vh] w-full touch-none items-center justify-center overflow-hidden rounded-2xl bg-zinc-900 sm:h-[78vh]"
              onTouchStart={handleLightboxTouchStart}
              onTouchMove={handleLightboxTouchMove}
              onTouchEnd={handleLightboxTouchEnd}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              onDoubleClick={handleDoubleToggle}
            >
              <ListingPhoto
                src={current.url}
                alt={title}
                draggable={false}
                style={{
                  transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${scale})`,
                }}
                className="max-h-full max-w-full select-none object-contain motion-safe:transition-transform motion-safe:duration-75"
              />

              {safeImages.length > 1 && scale <= 1.05 && (
                <>
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label="Previous image"
                    className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/20 p-2 text-white hover:bg-white/30"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label="Next image"
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/20 p-2 text-white hover:bg-white/30"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="Close zoom"
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-white/15 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-white/25 active:scale-95 sm:hidden"
            >
              <X className="h-4 w-4" />
              Close
            </button>
          </div>
        </dialog>
      )}
    </div>
  );
}
