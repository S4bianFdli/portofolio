export type GlassSoundType = 'tap' | 'hover' | 'open' | 'close' | 'toggle' | 'success';

const SOUND_PREF_KEY = 'ryhar_sound_enabled';

let audioCtx: AudioContext | null = null;
let hasUserInteracted = false;
let lastHoverSoundAt = 0;

if (typeof window !== 'undefined') {
  const unlockAudio = () => {
    hasUserInteracted = true;
    if (audioCtx && audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => {});
    }
  };
  window.addEventListener('pointerdown', unlockAudio, { passive: true });
  window.addEventListener('keydown', unlockAudio, { passive: true });
}

export function isSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  const saved = localStorage.getItem(SOUND_PREF_KEY);
  return saved === null ? true : saved === 'true';
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(SOUND_PREF_KEY, String(enabled));
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!audioCtx) {
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function scheduleTone(
  ctx: AudioContext,
  startTime: number,
  freqStart: number,
  freqEnd: number,
  duration: number,
  peakGain: number,
  type: OscillatorType = 'sine'
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, startTime);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);
  }

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.012, duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.015);
}

export function playGlassSound(sound: GlassSoundType, force = false): void {
  if (typeof window === 'undefined') return;
  if (!force && !isSoundEnabled()) return;
  if (sound === 'hover') {
    if (!hasUserInteracted) return;
    const nowMs = performance.now();
    if (nowMs - lastHoverSoundAt < 150) return;
    lastHoverSoundAt = nowMs;
  }

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    switch (sound) {
      case 'tap':
        scheduleTone(ctx, now, 920, 620, 0.048, 0.032, 'sine');
        break;
      case 'hover':
        scheduleTone(ctx, now, 1340, 1480, 0.035, 0.01, 'sine');
        break;
      case 'toggle':
        scheduleTone(ctx, now, 540, 810, 0.065, 0.03, 'triangle');
        scheduleTone(ctx, now + 0.025, 1080, 1220, 0.055, 0.016, 'sine');
        break;
      case 'open':
        scheduleTone(ctx, now, 587.33, 659.25, 0.085, 0.03, 'sine');
        scheduleTone(ctx, now + 0.035, 880, 1046.5, 0.11, 0.025, 'triangle');
        break;
      case 'close':
        scheduleTone(ctx, now, 740, 493.88, 0.08, 0.026, 'sine');
        break;
      case 'success':
        scheduleTone(ctx, now, 523.25, 523.25, 0.09, 0.028, 'sine');
        scheduleTone(ctx, now + 0.06, 659.25, 659.25, 0.1, 0.028, 'sine');
        scheduleTone(ctx, now + 0.12, 783.99, 1046.5, 0.18, 0.032, 'triangle');
        break;
    }
  } catch {
    // Ignore audio context blocks on restricted environments
  }
}
