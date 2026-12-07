import { CaptureAccumulator } from "./capture";
declare const sampleRate: number;
declare const currentFrame: number;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(
  name: string,
  processor: typeof AudioWorkletProcessor,
): void;
class KlangCapture extends AudioWorkletProcessor {
  private capture: CaptureAccumulator;
  private silence = new Float32Array(128);
  constructor(options: {
    processorOptions: { startFrame: number; duration: number };
  }) {
    super();
    this.capture = new CaptureAccumulator(
      sampleRate,
      options.processorOptions.startFrame,
      options.processorOptions.duration,
    );
  }
  process(inputs: Float32Array[][]) {
    this.capture.push(
      inputs[0]?.[0] || this.silence,
      currentFrame,
      (packet) => {
        this.port.postMessage(packet, [
          packet.samples.buffer,
          packet.pcm.buffer,
        ]);
      },
    );
    // Keep the output silent: never route the microphone to the loudspeaker.
    return true;
  }
}
registerProcessor(
  "klang-capture",
  KlangCapture as unknown as typeof AudioWorkletProcessor,
);
