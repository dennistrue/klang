export const CAPTURE_BIN_SECONDS = 0.05;
export const CAPTURE_WINDOW = 4096;
export type CapturePacket = {
  time: number;
  samples: Float32Array;
  pcm: Float32Array;
  done: boolean;
  window?: number;
};
export type CaptureWindow = { startFrame: number; duration: number };
/** Warms a single detector window between attempts while recording only the
 * explicitly scheduled singing windows. No reference or rest PCM is retained. */
export class CaptureQueue {
  private index = 0;
  private accumulator: CaptureAccumulator | undefined;
  constructor(
    private rate: number,
    private windows: CaptureWindow[],
  ) {
    this.next();
  }
  private next() {
    const w = this.windows[this.index];
    this.accumulator = w
      ? new CaptureAccumulator(this.rate, w.startFrame, w.duration)
      : undefined;
  }
  push(
    input: Float32Array,
    absoluteFrame: number,
    emit: (p: CapturePacket) => void,
  ) {
    let finished = false;
    this.accumulator?.push(input, absoluteFrame, (packet) => {
      emit({ ...packet, window: this.index });
      finished = packet.done;
    });
    if (finished) {
      this.index++;
      this.next();
      // Reusing the quantum only warms the next window; its absolute start
      // prevents any previous samples from entering that recording.
      if (this.accumulator) this.push(input, absoluteFrame, emit);
    }
  }
}
/** Sample-clock capture. UI stalls delay delivery but cannot remove audio bins.
 * The ring warms during the lead-in; only the sung interval enters the recording.
 */
export class CaptureAccumulator {
  private ring = new Float32Array(CAPTURE_WINDOW);
  private cursor = 0;
  private captured = 0;
  private bin = 0;
  private chunk: Float32Array;
  private used = 0;
  private finished = false;
  private total: number;
  constructor(
    private rate: number,
    private startFrame: number,
    duration: number,
  ) {
    this.total = Math.round(duration * rate);
    this.chunk = new Float32Array(this.nextSize());
  }
  private nextSize() {
    return (
      Math.min(
        this.total,
        Math.round((this.bin + 1) * CAPTURE_BIN_SECONDS * this.rate),
      ) - this.captured
    );
  }
  push(
    input: Float32Array,
    absoluteFrame: number,
    emit: (packet: CapturePacket) => void,
  ) {
    if (this.finished) return;
    for (let i = 0; i < input.length; i++) {
      this.ring[this.cursor] = input[i];
      this.cursor = (this.cursor + 1) % CAPTURE_WINDOW;
      if (absoluteFrame + i < this.startFrame) continue;
      this.chunk[this.used++] = input[i];
      this.captured++;
      if (this.used !== this.chunk.length) continue;
      const samples = new Float32Array(CAPTURE_WINDOW);
      samples.set(this.ring.subarray(this.cursor));
      samples.set(
        this.ring.subarray(0, this.cursor),
        CAPTURE_WINDOW - this.cursor,
      );
      this.finished = this.captured === this.total;
      emit({
        time:
          this.bin * CAPTURE_BIN_SECONDS + this.chunk.length / this.rate / 2,
        samples,
        pcm: this.chunk,
        done: this.finished,
      });
      if (this.finished) return;
      this.bin++;
      this.chunk = new Float32Array(this.nextSize());
      this.used = 0;
    }
  }
}
