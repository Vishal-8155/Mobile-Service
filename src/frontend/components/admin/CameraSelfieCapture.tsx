"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, RefreshCw, Upload, X } from "lucide-react";

export function CameraSelfieCapture({
  value,
  onChange,
  title = "Real-Time Face Photo (No Mask)",
  subtitle = "Capture live photo via camera with face clearly visible",
  facingMode = "user",
}: {
  value: string;
  onChange: (url: string) => void;
  title?: string;
  subtitle?: string;
  facingMode?: "user" | "environment";
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      stopStream();
    };
  }, []);

  function stopStream() {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
  }

  async function startCamera() {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Camera API unavailable in this browser. Use photo upload instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode, width: { ideal: 640 }, height: { ideal: 640 } },
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch {
      setError("Could not access camera. Allow camera permission or upload photo.");
    }
  }

  async function uploadBlob(blob: Blob, filename: string) {
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", new File([blob], filename, { type: "image/jpeg" }));
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Upload failed");
        return;
      }
      onChange(json.url);
    } catch {
      setError("Failed to upload photo");
    } finally {
      setUploading(false);
    }
  }

  async function handleCaptureSnapshot() {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 640;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    stopStream();
    setCameraOpen(false);
    canvas.toBlob(
      (blob) => {
        if (blob) {
          uploadBlob(blob, `rider-selfie-${Date.now()}.jpg`);
        }
      },
      "image/jpeg",
      0.85
    );
  }

  return (
    <div className="space-y-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-zinc-800">
            {title}
          </p>
          <p className="text-[11px] text-zinc-500">
            {subtitle}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={uploading}
            onClick={startCamera}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <Camera className="h-3.5 w-3.5" />
            {value ? "Retake Photo" : "Open Camera"}
          </button>
          <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-100">
            <Upload className="h-3.5 w-3.5" />
            Upload
            <input
              type="file"
              accept="image/*"
              capture={facingMode}
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) uploadBlob(file, file.name);
              }}
            />
          </label>
        </div>
      </div>

      {error && (
        <p className="text-[11px] font-medium text-rose-600">{error}</p>
      )}

      {cameraOpen && (
        <div className="space-y-2 rounded-xl border border-zinc-200 bg-white p-3">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="mx-auto aspect-square w-56 rounded-xl bg-zinc-900 object-cover"
          />
          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={handleCaptureSnapshot}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <Camera className="h-3.5 w-3.5" />
              Click Photo
            </button>
            <button
              type="button"
              onClick={() => {
                stopStream();
                setCameraOpen(false);
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-600"
            >
              <X className="h-3.5 w-3.5" />
              Cancel
            </button>
          </div>
        </div>
      )}

      {value && !cameraOpen && (
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={value}
            alt="Delivery partner live face photo"
            className="h-14 w-14 rounded-xl border border-emerald-300 object-cover"
          />
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
            <RefreshCw className="h-3 w-3" />
            Live photo captured
          </span>
        </div>
      )}
    </div>
  );
}
