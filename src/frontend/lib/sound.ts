"use client";

let audioCtx: AudioContext | null = null;
let unlockBound = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!unlockBound) {
    unlockBound = true;
    const unlock = () => {
      if (audioCtx && audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
    };
    window.addEventListener("pointerdown", unlock, { once: true, passive: true });
    window.addEventListener("keydown", unlock, { once: true, passive: true });
  }
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playToneSequence(
  notes: { freq: number; delay: number; duration: number; gain?: number }[],
  type: OscillatorType = "sine"
) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(n.freq, now + n.delay);
      const peak = n.gain ?? 0.14;
      g.gain.setValueAtTime(0.0001, now + n.delay);
      g.gain.exponentialRampToValueAtTime(peak, now + n.delay + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + n.delay + n.duration);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + n.delay);
      osc.stop(now + n.delay + n.duration + 0.02);
    }
  } catch {
    // ignore audio autoplay restrictions
  }
}

export function playNotificationChime() {
  playToneSequence(
    [
      { freq: 587.33, delay: 0, duration: 0.14, gain: 0.12 },
      { freq: 880, delay: 0.1, duration: 0.22, gain: 0.14 },
    ],
    "triangle"
  );
}

export function playPickupConfirmSound() {
  playToneSequence(
    [
      { freq: 523.25, delay: 0, duration: 0.11, gain: 0.14 },
      { freq: 659.25, delay: 0.09, duration: 0.14, gain: 0.15 },
      { freq: 783.99, delay: 0.18, duration: 0.24, gain: 0.16 },
    ],
    "sine"
  );
}

export function playDeliveredSound() {
  playToneSequence(
    [
      { freq: 587.33, delay: 0, duration: 0.11, gain: 0.14 },
      { freq: 783.99, delay: 0.09, duration: 0.12, gain: 0.15 },
      { freq: 987.77, delay: 0.18, duration: 0.14, gain: 0.16 },
      { freq: 1174.66, delay: 0.28, duration: 0.32, gain: 0.18 },
    ],
    "sine"
  );
}
