import { useEffect, useState } from 'react';

interface UseMicLevelOptions {
  callActive: boolean;
  localStream: MediaStream | null;
  isMuted: boolean;
}

const IDLE_LEVELS = [0.12, 0.12, 0.12, 0.12, 0.12];

export function useMicLevel({ callActive, localStream, isMuted }: UseMicLevelOptions): number[] {
  const [micLevels, setMicLevels] = useState<number[]>([0.18, 0.24, 0.2, 0.28, 0.16]);

  useEffect(() => {
    if (!callActive || !localStream || isMuted) {
      setMicLevels(IDLE_LEVELS);
      return;
    }

    const audioTracks = localStream.getAudioTracks();
    const AudioCtxClass =
      typeof window !== 'undefined'
        ? window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        : null;

    if (!audioTracks.length || !AudioCtxClass) {
      return;
    }

    let ctx: AudioContext | null = null;
    let analyser: AnalyserNode | null = null;
    let source: MediaStreamAudioSourceNode | null = null;
    let rafId: number | null = null;
    let lastUpdate = 0;

    try {
      ctx = new AudioCtxClass();
      analyser = ctx.createAnalyser();
      analyser.fftSize = 32;
      source = ctx.createMediaStreamSource(localStream);
      source.connect(analyser);
      const bins = new Uint8Array(analyser.frequencyBinCount);

      const tick = (ts: number) => {
        if (!analyser) return;
        if (ts - lastUpdate > 90) {
          lastUpdate = ts;
          analyser.getByteFrequencyData(bins);
          const next = [0, 1, 2, 3, 4].map((i) => {
            const raw = (bins[i + 1] ?? 0) / 255;
            return Math.max(0.14, Math.min(1, raw * 1.35 + 0.12));
          });
          setMicLevels(next);
        }
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    } catch {
      // Ignore Web Audio restrictions in headless/sandboxed environments
    }

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      try {
        source?.disconnect();
        analyser?.disconnect();
      } catch {
        // ignore disconnect cleanup errors
      }
      if (ctx && ctx.state !== 'closed') {
        ctx.close().catch(() => {});
      }
    };
  }, [callActive, localStream, isMuted]);

  return micLevels;
}
