export class SpatialAudio {
  private audioContext: AudioContext | null = null;
  private listener: AudioListener | null = null;

  constructor() {
    if (typeof window !== "undefined") {
      try {
        this.audioContext = new AudioContext();
        this.listener = this.audioContext.listener;
      } catch (e) {
        console.warn("SpatialAudio not supported:", e);
      }
    }
  }

  setListenerPosition(x: number, y: number, z: number) {
    if (!this.listener) {
      return;
    }

    if (this.listener.positionX) {
      this.listener.positionX.value = x;
      this.listener.positionY.value = y;
      this.listener.positionZ.value = z;
    }
  }

  setListenerOrientation(
    forwardX: number,
    forwardY: number,
    forwardZ: number,
    upX: number,
    upY: number,
    upZ: number
  ) {
    if (!this.listener) {
      return;
    }

    if (this.listener.forwardX) {
      this.listener.forwardX.value = forwardX;
      this.listener.forwardY.value = forwardY;
      this.listener.forwardZ.value = forwardZ;
      this.listener.upX.value = upX;
      this.listener.upY.value = upY;
      this.listener.upZ.value = upZ;
    }
  }

  createPanner() {
    if (!this.audioContext) {
      return null;
    }

    const panner = this.audioContext.createPanner();
    panner.panningModel = "HRTF";
    panner.distanceModel = "inverse";
    panner.refDistance = 1;
    panner.maxDistance = 100;
    panner.rolloffFactor = 1;

    return panner;
  }
}

export const spatialAudio = new SpatialAudio();

