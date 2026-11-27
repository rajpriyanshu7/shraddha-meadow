/**
 * Web Audio engine combining real public-domain birdsong loops with procedural
 * meadow breeze and an evolving celestial harmonic pad that crossfades smoothly
 * as the camera ascends from the flower field to the moonlit peaks.
 */
export class MeadowAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private birdsGain: GainNode | null = null;
  private breezeGain: GainNode | null = null;
  private breezeFilter: BiquadFilterNode | null = null;
  private padGain: GainNode | null = null;
  private birdSource: AudioBufferSourceNode | null = null;
  private isStarted = false;
  private isMuted = false;
  private progress = 0;

  async toggle(): Promise<boolean> {
    if (!this.isStarted) {
      await this.start();
      return !this.isMuted;
    }
    this.isMuted = !this.isMuted;
    if (this.ctx && this.masterGain) {
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.isMuted ? 0 : 0.88, now, 0.28);
    }
    return !this.isMuted;
  }

  async ensureStarted(): Promise<boolean> {
    if (!this.isStarted) {
      await this.start();
      return true;
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    return !this.isMuted;
  }

  getActive(): boolean {
    return this.isStarted && !this.isMuted;
  }

  updateProgress(t: number): void {
    this.progress = Math.max(0, Math.min(1, t));
    if (!this.ctx || !this.birdsGain || !this.breezeGain || !this.padGain || !this.breezeFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    // Birdsong vivid in the meadow & drone valley, tapering softly as we enter high twilight sky
    const birdsLevel = 0.72 * Math.max(0.16, 1 - Math.pow(Math.max(0, (this.progress - 0.52) / 0.48), 1.4));
    // Gentle breeze swells as the drone climbs over the mountains
    const mountainPeak = Math.exp(-Math.pow((this.progress - 0.65) / 0.25, 2));
    const breezeLevel = 0.08 + 0.12 * mountainPeak;
    const filterFreq = 320 + 280 * mountainPeak;
    // Romantic celestial harmonic pad blooms from mountain ridge into Moon + text reveal
    const padLevel = 0.04 + 0.22 * Math.pow(Math.max(0, (this.progress - 0.28) / 0.72), 1.2);

    this.birdsGain.gain.setTargetAtTime(birdsLevel, now, 0.35);
    this.breezeGain.gain.setTargetAtTime(breezeLevel, now, 0.45);
    this.breezeFilter.frequency.setTargetAtTime(filterFreq, now, 0.45);
    this.padGain.gain.setTargetAtTime(padLevel, now, 0.5);
  }

  private async start(): Promise<void> {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.001;
    this.masterGain.connect(this.ctx.destination);

    this.birdsGain = this.ctx.createGain();
    this.birdsGain.gain.value = 0.72;
    this.birdsGain.connect(this.masterGain);

    this.breezeGain = this.ctx.createGain();
    this.breezeGain.gain.value = 0.09;
    this.breezeGain.connect(this.masterGain);

    this.padGain = this.ctx.createGain();
    this.padGain.gain.value = 0.05;
    this.padGain.connect(this.masterGain);

    this.setupBreeze();
    this.setupRomanticPad();
    void this.loadBirdsongLoop();

    this.isStarted = true;
    this.isMuted = false;
    this.masterGain.gain.setTargetAtTime(0.88, this.ctx.currentTime, 0.6);
    this.updateProgress(this.progress);
  }

  private async loadBirdsongLoop(): Promise<void> {
    if (!this.ctx || !this.birdsGain) return;
    const urls = ['/assets/audio/birdsong.mp3', '/assets/audio/birdsong.ogg'];

    for (const url of urls) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const buf = await res.arrayBuffer();
        const decoded = await this.ctx.decodeAudioData(buf);
        const src = this.ctx.createBufferSource();
        src.buffer = decoded;
        src.loop = true;
        src.connect(this.birdsGain);
        src.start(0);
        this.birdSource = src;
        return;
      } catch {
        // Try fallback audio format
      }
    }
  }

  private setupBreeze(): void {
    if (!this.ctx || !this.breezeGain) return;
    const sr = this.ctx.sampleRate;
    const len = sr * 4;
    const buffer = this.ctx.createBuffer(1, len, sr);
    const data = buffer.getChannelData(0);

    // Pink-ish noise for silky meadow breeze
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.96300 * b1 + white * 0.2965164;
      b2 = 0.57000 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.08;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    this.breezeFilter = this.ctx.createBiquadFilter();
    this.breezeFilter.type = 'bandpass';
    this.breezeFilter.frequency.value = 340;
    this.breezeFilter.Q.value = 0.9;

    noise.connect(this.breezeFilter);
    this.breezeFilter.connect(this.breezeGain);
    noise.start(0);
  }

  private setupRomanticPad(): void {
    if (!this.ctx || !this.padGain) return;
    // Warm, lush Fmaj9 / Cmaj7 acoustic-like harmonic voicing
    const freqs = [174.61, 220.0, 261.63, 329.63, 392.0];
    const padFilter = this.ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 680;
    padFilter.connect(this.padGain);

    freqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = f;
      osc.detune.value = (idx - 2) * 4.5;
      oscGain.gain.value = 0.14 / freqs.length;
      osc.connect(oscGain);
      oscGain.connect(padFilter);
      osc.start(0);
    });
  }

  dispose(): void {
    try {
      this.birdSource?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
  }
}
