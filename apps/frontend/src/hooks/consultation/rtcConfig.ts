export type PeerConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'failed' | 'waiting';

export interface ConsultationChatMessage {
  id: string;
  sender: string;
  senderId?: string;
  senderRole: string;
  text: string;
  time: string;
  timestampMs: number;
  isSelf?: boolean;
}

export const MAX_ICE_RESTART_ATTEMPTS = 3;

export function buildRtcConfiguration(): RTCConfiguration {
  const defaultStun: RTCIceServer[] = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
    { urls: 'stun:stun4.l.google.com:19302' },
  ];

  const rawServers = import.meta.env.VITE_ICE_SERVERS as string | undefined;
  if (rawServers) {
    try {
      const parsed = JSON.parse(rawServers);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return { iceServers: parsed, iceCandidatePoolSize: 10 };
      }
    } catch (err) {
      console.warn('Invalid VITE_ICE_SERVERS JSON; falling back to default ICE config:', err);
    }
  }

  const iceServers: RTCIceServer[] = [...defaultStun];
  const turnUrls = (import.meta.env.VITE_TURN_URL || import.meta.env.VITE_TURN_URLS) as
    | string
    | undefined;
  const turnUsername = import.meta.env.VITE_TURN_USERNAME as string | undefined;
  const turnCredential = import.meta.env.VITE_TURN_CREDENTIAL as string | undefined;

  if (turnUrls) {
    const urls = turnUrls
      .split(',')
      .map((u) => u.trim())
      .filter(Boolean);
    if (urls.length > 0) {
      const turnServer: RTCIceServer = { urls };
      if (turnUsername) turnServer.username = turnUsername;
      if (turnCredential) turnServer.credential = turnCredential;
      iceServers.unshift(turnServer);
    }
  }

  return {
    iceServers,
    iceCandidatePoolSize: 10,
  };
}

export function generateConnectionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `conn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Creates an animated canvas fallback stream with a synthetic silent audio track.
 * Guarantees that even in environments without physical cameras or microphones,
 * WebRTC peer connection and SDP negotiation proceed smoothly without errors.
 */
export function createFallbackStream(
  label: string,
  role: string,
  options: { includeSilentAudio?: boolean } = {},
): MediaStream {
  const { includeSilentAudio = true } = options;
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');
  let frame = 0;
  let animId: number | null = null;
  let stopped = false;

  const trimmedLabel = (label || 'Consultation Participant').trim();
  const displayName = trimmedLabel.length > 26 ? `${trimmedLabel.slice(0, 24)}…` : trimmedLabel;
  const nameParts = trimmedLabel.split(/\s+/).filter(Boolean);
  const initials =
    nameParts.length >= 2
      ? (nameParts[0][0] + nameParts[nameParts.length - 1][0]).toUpperCase()
      : (trimmedLabel.slice(0, 2) || 'U').toUpperCase();

  const draw = () => {
    if (stopped || !ctx) return;
    frame++;

    // Calm studio theater background
    const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    gradient.addColorStop(0, '#0C0E0E');
    gradient.addColorStop(1, '#141818');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle botanical pulse line
    ctx.strokeStyle = 'rgba(15, 92, 82, 0.72)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let x = 0; x < canvas.width; x += 4) {
      const y =
        canvas.height / 2 + Math.sin((x + frame * 3) * 0.03) * 12 * Math.sin(frame * 0.02);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Central avatar circle
    ctx.fillStyle = '#0F5C52';
    ctx.beginPath();
    ctx.arc(canvas.width / 2, canvas.height / 2 - 28, 44, 0, Math.PI * 2);
    ctx.fill();

    // Avatar initials
    ctx.fillStyle = '#FAF9F6';
    ctx.font = '600 28px "Plus Jakarta Sans", "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initials, canvas.width / 2, canvas.height / 2 - 27);

    // Participant name
    ctx.font = '600 17px "Plus Jakarta Sans", "DM Sans", sans-serif';
    ctx.fillStyle = '#F4F5F4';
    ctx.fillText(displayName, canvas.width / 2, canvas.height / 2 + 44);

    // Status label
    ctx.font = '500 11px "JetBrains Mono", monospace';
    ctx.fillStyle = '#9BA5A2';
    ctx.fillText(`${role.toUpperCase()} · LIVE TELEHEALTH`, canvas.width / 2, canvas.height / 2 + 68);

    animId = requestAnimationFrame(draw);
  };

  animId = requestAnimationFrame(draw);
  const stream = canvas.captureStream(15);

  let audioCtx: AudioContext | null = null;
  let osc: OscillatorNode | null = null;
  let gain: GainNode | null = null;

  if (includeSilentAudio) {
    try {
      const AudioCtxClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtxClass) {
        audioCtx = new AudioCtxClass();
        osc = audioCtx.createOscillator();
        gain = audioCtx.createGain();
        gain.gain.value = 0.00001;
        osc.connect(gain);
        const dest = audioCtx.createMediaStreamDestination();
        gain.connect(dest);
        osc.start();
        const audioTrack = dest.stream.getAudioTracks()[0];
        if (audioTrack) {
          stream.addTrack(audioTrack);
        }
      }
    } catch (e) {
      console.warn('AudioContext fallback creation skipped:', e);
    }
  }

  let cleanedUp = false;
  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    stopped = true;
    if (animId !== null) {
      cancelAnimationFrame(animId);
      animId = null;
    }
    try {
      osc?.stop();
    } catch {
      // Ignore if oscillator is already stopped
    }
    try {
      osc?.disconnect();
      gain?.disconnect();
    } catch {
      // Ignore disconnect errors
    }
    if (audioCtx && audioCtx.state !== 'closed') {
      audioCtx.close().catch(() => {});
    }
  };

  const attachStopCleanup = (track: MediaStreamTrack | undefined) => {
    if (!track) return;
    track.addEventListener('ended', cleanup);
    const originalStop = track.stop.bind(track);
    track.stop = () => {
      cleanup();
      originalStop();
    };
  };

  attachStopCleanup(stream.getVideoTracks()[0]);
  attachStopCleanup(stream.getAudioTracks()[0]);

  return stream;
}
