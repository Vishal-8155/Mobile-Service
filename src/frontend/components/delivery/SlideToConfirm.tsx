"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronRight } from "lucide-react";

export function SlideToConfirm({
  onConfirm,
  disabled = false,
  label = "Slide To Confirm",
  confirmedLabel = "Confirmed!",
}: {
  onConfirm: () => Promise<void> | void;
  disabled?: boolean;
  label?: string;
  confirmedLabel?: string;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const startXRef = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [maxTravel, setMaxTravel] = useState(220);
  const [progress, setProgress] = useState(0);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);

  const knobSize = 48;

  useEffect(() => {
    function measure() {
      const w = trackRef.current?.clientWidth ?? 280;
      setMaxTravel(Math.max(120, w - knobSize - 8));
    }
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  function handlePointerDown(e: React.PointerEvent) {
    if (disabled || confirmed || busy) return;
    const w = trackRef.current?.clientWidth ?? 280;
    const travel = Math.max(120, w - knobSize - 8);
    setMaxTravel(travel);
    draggingRef.current = true;
    setDragging(true);
    startXRef.current = e.clientX - progress * travel;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent) {
    if (!draggingRef.current || confirmed || busy) return;
    const dx = Math.max(0, Math.min(maxTravel, e.clientX - startXRef.current));
    setProgress(dx / maxTravel);
  }

  async function finishSlide() {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setDragging(false);
    if (progress >= 0.78) {
      setProgress(1);
      setConfirmed(true);
      setBusy(true);
      try {
        await onConfirm();
      } catch {
        setConfirmed(false);
        setProgress(0);
      } finally {
        setBusy(false);
      }
    } else {
      setProgress(0);
    }
  }

  async function handleKeyDown(e: React.KeyboardEvent) {
    if (disabled || confirmed || busy) return;
    if (e.key === "Enter" || e.key === " " || e.key === "ArrowRight") {
      e.preventDefault();
      setProgress(1);
      setConfirmed(true);
      setBusy(true);
      try {
        await onConfirm();
      } catch {
        setConfirmed(false);
        setProgress(0);
      } finally {
        setBusy(false);
      }
    }
  }

  const translateX = progress * maxTravel;
  const readyToRelease = progress >= 0.78 && !confirmed;

  return (
    <div
      ref={trackRef}
      className={`relative flex h-14 w-full select-none items-center rounded-full p-1 transition-colors touch-none ${
        confirmed
          ? "bg-emerald-500 text-white"
          : "bg-zinc-200 text-zinc-700"
      }`}
    >
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm font-semibold">
        {confirmed ? confirmedLabel : readyToRelease ? "Release" : label}
      </div>

      <div
        role="slider"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishSlide}
        onPointerCancel={finishSlide}
        onKeyDown={handleKeyDown}
        style={{ transform: `translateX(${translateX}px)` }}
        className={`relative z-10 flex h-12 w-12 cursor-grab items-center justify-center rounded-full bg-white shadow-md transition-transform active:cursor-grabbing ${
          dragging ? "duration-0" : "duration-200"
        }`}
      >
        {confirmed ? (
          <Check className="h-5 w-5 text-emerald-600 stroke-[3]" />
        ) : (
          <ChevronRight className="h-5 w-5 text-zinc-800 stroke-[2.5]" />
        )}
      </div>
    </div>
  );
}
