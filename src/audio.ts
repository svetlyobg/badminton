import * as THREE from 'three';
import { AUDIO, SURROUNDINGS, type ShotType } from './config';

const MUTE_STORAGE_KEY = 'badminton-muted';

type HitKind = ShotType | 'serve';

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function loadMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * All sounds are synthesised with the Web Audio API (no audio files):
 * racket hits, shuttle landing / net, point chimes, birds and a barking dog.
 * Positional sounds use PannerNodes; the listener follows the camera.
 */
export class GameAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private ambBus: GainNode | null = null;
  private noise: AudioBuffer | null = null;

  private muted = loadMuted();
  private nextBirdAt = 0;
  private nextDogAt = 0;

  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpUp = new THREE.Vector3();

  constructor() {
    const unlock = (): void => this.unlock();
    window.addEventListener('pointerdown', unlock, { capture: true });
    window.addEventListener('touchend', unlock, { capture: true });
    window.addEventListener('keydown', unlock, { capture: true });

    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) {
        void this.ctx.suspend();
      } else {
        void this.ctx.resume();
      }
    });
  }

  public get isMuted(): boolean {
    return this.muted;
  }

  public toggleMuted(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      window.localStorage.setItem(MUTE_STORAGE_KEY, muted ? '1' : '0');
    } catch {
      // ignore (private mode)
    }
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(
        muted ? 0 : AUDIO.masterVolume,
        this.ctx.currentTime,
        0.03,
      );
    }
  }

  /** Must run inside a user gesture (autoplay policy, iOS Safari). */
  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !document.hidden) {
        void this.ctx.resume();
      }
      return;
    }
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return;

    const ctx = new Ctor();
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : AUDIO.masterVolume;
    this.master.connect(ctx.destination);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = AUDIO.sfxVolume;
    this.sfxBus.connect(this.master);

    this.ambBus = ctx.createGain();
    this.ambBus.gain.value = AUDIO.ambienceVolume;
    this.ambBus.connect(this.master);

    // 1 s of white noise, reused by every noisy sound
    const len = ctx.sampleRate;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    // iOS: play a silent buffer inside the gesture to fully unlock output
    const silent = ctx.createBufferSource();
    silent.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
    silent.connect(ctx.destination);
    silent.start();
    void ctx.resume();

    this.nextBirdAt = ctx.currentTime + rand(1, 3);
    this.nextDogAt =
      ctx.currentTime + rand(AUDIO.dogFirstBarkMinSec, AUDIO.dogFirstBarkMaxSec);
  }

  /** Call once per rendered frame. */
  public update(camera: THREE.Camera): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    this.updateListener(ctx, camera);

    const now = ctx.currentTime;
    // After a long suspend don't fire a backlog of ambience
    if (now - this.nextBirdAt > 5) this.nextBirdAt = now + rand(1, 3);
    if (now - this.nextDogAt > 5) this.nextDogAt = now + rand(5, 15);

    if (this.muted) return;

    if (now >= this.nextBirdAt) {
      this.playBird();
      this.nextBirdAt =
        now + rand(AUDIO.birdMinIntervalSec, AUDIO.birdMaxIntervalSec);
    }
    if (now >= this.nextDogAt) {
      this.playDog();
      this.nextDogAt =
        now + rand(AUDIO.dogMinIntervalSec, AUDIO.dogMaxIntervalSec);
    }
  }

  // ---------------------------------------------------------------- SFX

  public playHit(pos: THREE.Vector3, kind: HitKind): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || this.muted) return;
    const out = this.createPanner(pos, this.sfxBus);
    const t = ctx.currentTime;

    const isSmash = kind === 'smash';
    const isSoft = kind === 'drop' || kind === 'net_shot' || kind === 'serve';
    const vol =
      (isSmash ? AUDIO.smashVolume : isSoft ? AUDIO.softShotVolume : 1) *
      AUDIO.hitVolume;

    // String "thwack": short bright noise burst
    this.noiseBurst(out, t, {
      type: 'bandpass',
      freq: isSmash ? 2600 : rand(3000, 3800),
      q: 1.4,
      gain: 0.9 * vol,
      dur: isSmash ? 0.07 : 0.04,
    });
    // String "ping": quick tonal decay
    const ping = ctx.createOscillator();
    ping.type = 'triangle';
    ping.frequency.setValueAtTime(rand(1150, 1450), t);
    ping.frequency.exponentialRampToValueAtTime(900, t + 0.08);
    this.envelope(ping, out, t, 0.002, 0.08, 0.25 * vol);
    // Frame / shuttle body thump
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(isSmash ? 220 : 180, t);
    thump.frequency.exponentialRampToValueAtTime(80, t + 0.06);
    this.envelope(thump, out, t, 0.002, 0.06, (isSmash ? 0.7 : 0.45) * vol);
  }

  public playLand(pos: THREE.Vector3): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || this.muted) return;
    const out = this.createPanner(pos, this.sfxBus);
    const t = ctx.currentTime;
    this.noiseBurst(out, t, {
      type: 'lowpass',
      freq: 500,
      q: 0.7,
      gain: 0.8 * AUDIO.landVolume,
      dur: 0.07,
    });
    const thud = ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(120, t);
    thud.frequency.exponentialRampToValueAtTime(55, t + 0.08);
    this.envelope(thud, out, t, 0.003, 0.08, 0.6 * AUDIO.landVolume);
  }

  public playNet(pos: THREE.Vector3): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || this.muted) return;
    const out = this.createPanner(pos, this.sfxBus);
    this.noiseBurst(out, ctx.currentTime, {
      type: 'bandpass',
      freq: 900,
      q: 0.8,
      gain: 0.7 * AUDIO.netVolume,
      dur: 0.18,
      attack: 0.01,
    });
  }

  public playPoint(playerWon: boolean): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || this.muted) return;
    const t = ctx.currentTime + 0.05;
    const notes = playerWon ? [523.25, 783.99] : [392.0, 293.66];
    notes.forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      this.envelope(o, this.sfxBus!, t + i * 0.13, 0.01, 0.28, AUDIO.pointChimeVolume);
    });
  }

  // ----------------------------------------------------------- Ambience

  private playBird(): void {
    const ctx = this.ctx;
    if (!ctx || !this.ambBus) return;
    const trees = SURROUNDINGS.trees;
    const tree = trees[Math.floor(Math.random() * trees.length)];
    const pos = new THREE.Vector3(
      tree.x + rand(-1, 1),
      AUDIO.birdHeight,
      tree.z + rand(-1, 1),
    );
    const out = this.createPanner(pos, this.ambBus);

    const base = rand(2600, 4200);
    const notes = 2 + Math.floor(Math.random() * 4);
    const trill = Math.random() < 0.3;
    let t = ctx.currentTime;
    for (let i = 0; i < notes; i++) {
      const dur = trill ? rand(0.04, 0.06) : rand(0.07, 0.13);
      const o = ctx.createOscillator();
      o.type = 'sine';
      const f0 = base * rand(0.85, 1.1);
      const up = Math.random() < 0.6;
      o.frequency.setValueAtTime(up ? f0 : f0 * 1.4, t);
      o.frequency.exponentialRampToValueAtTime(up ? f0 * 1.4 : f0, t + dur);
      this.envelope(o, out, t, 0.008, dur, AUDIO.birdVolume);
      t += dur + (trill ? 0.02 : rand(0.06, 0.16));
    }
  }

  private playDog(): void {
    const ctx = this.ctx;
    if (!ctx || !this.ambBus) return;
    const p = AUDIO.dogPos;
    const out = this.createPanner(new THREE.Vector3(p.x, p.y, p.z), this.ambBus);
    const barks = 1 + Math.floor(Math.random() * 3);
    let t = ctx.currentTime;
    for (let i = 0; i < barks; i++) {
      this.bark(out, t);
      t += rand(0.28, 0.45);
    }
  }

  private bark(out: AudioNode, t: number): void {
    const ctx = this.ctx!;
    const dur = rand(0.14, 0.2);
    const pitch = rand(0.9, 1.1);

    const formant = ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.value = 850 * pitch;
    formant.Q.value = 1.6;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2200;
    formant.connect(lp);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(AUDIO.dogVolume, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lp.connect(g);
    g.connect(out);

    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(330 * pitch, t);
    o.frequency.linearRampToValueAtTime(520 * pitch, t + dur * 0.3);
    o.frequency.exponentialRampToValueAtTime(220 * pitch, t + dur);
    o.connect(formant);
    o.start(t);
    o.stop(t + dur + 0.02);

    // Breathy rasp on top
    this.noiseBurst(formant, t, {
      type: 'bandpass',
      freq: 1300,
      q: 1,
      gain: 0.5,
      dur: dur * 0.8,
      attack: 0.01,
    });
  }

  // ------------------------------------------------------------ Helpers

  private updateListener(ctx: AudioContext, camera: THREE.Camera): void {
    const l = ctx.listener;
    const p = camera.position;
    camera.getWorldDirection(this.tmpDir);
    this.tmpUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    if (l.positionX) {
      const t = ctx.currentTime;
      l.positionX.setTargetAtTime(p.x, t, 0.02);
      l.positionY.setTargetAtTime(p.y, t, 0.02);
      l.positionZ.setTargetAtTime(p.z, t, 0.02);
      l.forwardX.setTargetAtTime(this.tmpDir.x, t, 0.02);
      l.forwardY.setTargetAtTime(this.tmpDir.y, t, 0.02);
      l.forwardZ.setTargetAtTime(this.tmpDir.z, t, 0.02);
      l.upX.setTargetAtTime(this.tmpUp.x, t, 0.02);
      l.upY.setTargetAtTime(this.tmpUp.y, t, 0.02);
      l.upZ.setTargetAtTime(this.tmpUp.z, t, 0.02);
    } else {
      // Older Safari / Firefox
      l.setPosition(p.x, p.y, p.z);
      l.setOrientation(
        this.tmpDir.x,
        this.tmpDir.y,
        this.tmpDir.z,
        this.tmpUp.x,
        this.tmpUp.y,
        this.tmpUp.z,
      );
    }
  }

  private createPanner(pos: THREE.Vector3, dest: AudioNode): PannerNode {
    const ctx = this.ctx!;
    const panner = ctx.createPanner();
    panner.panningModel = 'equalpower';
    panner.distanceModel = 'inverse';
    panner.refDistance = AUDIO.refDistance;
    panner.rolloffFactor = AUDIO.rolloffFactor;
    if (panner.positionX) {
      panner.positionX.value = pos.x;
      panner.positionY.value = pos.y;
      panner.positionZ.value = pos.z;
    } else {
      panner.setPosition(pos.x, pos.y, pos.z);
    }
    panner.connect(dest);
    // Disconnect after the sound tail to avoid piling up nodes
    window.setTimeout(() => panner.disconnect(), 3000);
    return panner;
  }

  private envelope(
    src: OscillatorNode,
    dest: AudioNode,
    t: number,
    attack: number,
    dur: number,
    peak: number,
  ): void {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(g);
    g.connect(dest);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  private noiseBurst(
    dest: AudioNode,
    t: number,
    opts: {
      type: BiquadFilterType;
      freq: number;
      q: number;
      gain: number;
      dur: number;
      attack?: number;
    },
  ): void {
    const ctx = this.ctx!;
    if (!this.noise) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = opts.type;
    filter.frequency.value = opts.freq;
    filter.Q.value = opts.q;
    const g = ctx.createGain();
    const attack = opts.attack ?? 0.002;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(opts.gain, 0.0002), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(t, Math.random() * 0.5);
    src.stop(t + opts.dur + 0.02);
  }
}
