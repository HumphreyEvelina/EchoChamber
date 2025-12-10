export class AudioManager {
  private audioContext: AudioContext | null = null;
  private pannerNode: PannerNode | null = null;

  constructor() {
    if (typeof window !== "undefined") {
      try {
        this.audioContext = new AudioContext();
        // Create a panner node for 3D spatial audio
        if (this.audioContext) {
          this.pannerNode = this.audioContext.createPanner();
          this.pannerNode.panningModel = "HRTF";
          this.pannerNode.distanceModel = "inverse";
          this.pannerNode.refDistance = 1;
          this.pannerNode.maxDistance = 50;
          this.pannerNode.rolloffFactor = 1;
          this.pannerNode.coneInnerAngle = 360;
          this.pannerNode.coneOuterAngle = 0;
          this.pannerNode.coneOuterGain = 0;
          this.pannerNode.connect(this.audioContext.destination);
        }
      } catch (e) {
        console.warn("AudioContext not supported:", e);
      }
    }
  }

  // Resume audio context (required by browser autoplay policy)
  async resume() {
    if (this.audioContext && this.audioContext.state === "suspended") {
      await this.audioContext.resume();
    }
  }

  // Generate a tone with specific frequency, duration, and envelope
  private generateTone(
    frequency: number,
    duration: number,
    type: OscillatorType = "sine",
    envelope: { attack: number; decay: number; sustain: number; release: number } = {
      attack: 0.01,
      decay: 0.1,
      sustain: 0.5,
      release: 0.2,
    }
  ): OscillatorNode {
    if (!this.audioContext) {
      throw new Error("AudioContext not initialized");
    }

    const oscillator = this.audioContext.createOscillator();
    const gainNode = this.audioContext.createGain();

    oscillator.type = type;
    oscillator.frequency.value = frequency;

    const now = this.audioContext.currentTime;
    const attackEnd = now + envelope.attack;
    const decayEnd = attackEnd + envelope.decay;
    const releaseStart = now + duration - envelope.release;

    // Envelope: attack -> decay -> sustain -> release
    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(1, attackEnd);
    gainNode.gain.linearRampToValueAtTime(envelope.sustain, decayEnd);
    gainNode.gain.setValueAtTime(envelope.sustain, releaseStart);
    gainNode.gain.linearRampToValueAtTime(0, now + duration);

    oscillator.connect(gainNode);
    gainNode.connect(this.pannerNode || this.audioContext.destination);

    oscillator.start(now);
    oscillator.stop(now + duration);

    return oscillator;
  }

  // Generate a noise burst
  private generateNoise(duration: number, filterFreq: number = 1000): AudioBufferSourceNode {
    if (!this.audioContext) {
      throw new Error("AudioContext not initialized");
    }

    const bufferSize = this.audioContext.sampleRate * duration;
    const buffer = this.audioContext.createBuffer(1, bufferSize, this.audioContext.sampleRate);
    const data = buffer.getChannelData(0);

    // Generate white noise
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const source = this.audioContext.createBufferSource();
    const gainNode = this.audioContext.createGain();
    const filter = this.audioContext.createBiquadFilter();

    filter.type = "lowpass";
    filter.frequency.value = filterFreq;
    filter.Q.value = 1;

    gainNode.gain.setValueAtTime(0.3, this.audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + duration);

    source.buffer = buffer;
    source.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(this.pannerNode || this.audioContext.destination);

    source.start();
    source.stop(this.audioContext.currentTime + duration);

    return source;
  }

  // Play sound based on status
  async playSound(status: number, position?: { x: number; y: number; z: number }) {
    await this.resume();

    if (!this.audioContext) {
      console.warn("AudioContext not available");
      return;
    }

    // Update panner position if provided
    if (this.pannerNode && position) {
      this.pannerNode.positionX.value = position.x;
      this.pannerNode.positionY.value = position.y;
      this.pannerNode.positionZ.value = position.z;
    }

    try {
      switch (status) {
        case 0: // Wall hit - low thud
          this.generateTone(80, 0.15, "sine", {
            attack: 0.01,
            decay: 0.05,
            sustain: 0.3,
            release: 0.1,
          });
          this.generateNoise(0.1, 200);
          break;

        case 1: // Move - soft step sound
          this.generateTone(200, 0.1, "sine", {
            attack: 0.01,
            decay: 0.03,
            sustain: 0.2,
            release: 0.06,
          });
          break;

        case 2: // Treasure - shimmering sound
          this.generateTone(440, 0.2, "sine", {
            attack: 0.02,
            decay: 0.05,
            sustain: 0.6,
            release: 0.13,
          });
          this.generateTone(554.37, 0.2, "sine", {
            attack: 0.02,
            decay: 0.05,
            sustain: 0.6,
            release: 0.13,
          }); // Perfect fifth
          break;

        case 3: // Key - metallic click
          this.generateTone(800, 0.08, "square", {
            attack: 0.005,
            decay: 0.02,
            sustain: 0.1,
            release: 0.055,
          });
          this.generateTone(1200, 0.08, "square", {
            attack: 0.005,
            decay: 0.02,
            sustain: 0.1,
            release: 0.055,
          });
          break;

        case 4: // Exit - victory fanfare
          this.generateTone(523.25, 0.3, "sine", {
            attack: 0.05,
            decay: 0.1,
            sustain: 0.7,
            release: 0.15,
          }); // C5
          setTimeout(() => {
            this.generateTone(659.25, 0.3, "sine", {
              attack: 0.05,
              decay: 0.1,
              sustain: 0.7,
              release: 0.15,
            }); // E5
          }, 100);
          setTimeout(() => {
            this.generateTone(783.99, 0.4, "sine", {
              attack: 0.05,
              decay: 0.1,
              sustain: 0.7,
              release: 0.25,
            }); // G5
          }, 200);
          break;

        default:
          console.warn(`Unknown status: ${status}`);
      }
    } catch (e) {
      console.warn("Failed to play sound:", e);
    }
  }

  // Play 3D spatial sound
  async play3DSound(
    status: number,
    position: { x: number; y: number; z: number }
  ) {
    await this.playSound(status, position);
  }
}

export const audioManager = new AudioManager();
