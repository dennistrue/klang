import { PitchDetector } from "pitchy";
export const BUFFER_SIZE = 4096;
export class VoiceDetector {
  private detector = PitchDetector.forFloat32Array(BUFFER_SIZE);
  detect(samples: Float32Array, sampleRate: number): number | null {
    if (
      samples.length !== BUFFER_SIZE ||
      !Number.isFinite(sampleRate) ||
      sampleRate <= 0
    )
      return null;
    let energy = 0;
    for (const value of samples) {
      if (!Number.isFinite(value)) return null;
      energy += value * value;
    }
    if (Math.sqrt(energy / samples.length) < 0.008) return null;
    const [hz, clarity] = this.detector.findPitch(samples, sampleRate);
    return clarity >= 0.9 && hz >= 65 && hz <= 1500 ? hz : null;
  }
}
