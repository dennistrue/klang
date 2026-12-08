export const CALIBRATION_PULSES = [0.5, 1.9, 3.3, 4.7, 6.1];
export const CALIBRATION_SECONDS = 7.5;
/** Short swept tone is recognisable after a headphone/microphone frequency response. */
export function calibrationClick(rate: number): Float32Array {
  const length = Math.round(rate * 0.035);
  let phase = 0;
  return Float32Array.from({ length }, (_, i) => {
    phase += (2 * Math.PI * (650 + (1650 * i) / length)) / rate;
    return 0.28 * Math.sin(phase) * Math.sin((Math.PI * i) / (length - 1)) ** 2;
  });
}
const median = (a: number[]) =>
  [...a].sort((a, b) => a - b)[Math.floor(a.length / 2)];
export type DelayMeasurement = {
  roundTripMs: number;
  spreadMs: number;
  pulses: number;
};
/** Matched correlation, downsampled to <=12 kHz. Silence, ambiguous/unstable
 * detections and insufficient pulses fail instead of manufacturing an offset. */
export function measureDelay(
  pcm: Float32Array,
  rate: number,
): DelayMeasurement {
  const stride = Math.max(1, Math.ceil(rate / 12000)),
    step = stride / rate;
  const source = calibrationClick(rate);
  const template = Array.from(
    { length: Math.floor(source.length / stride) },
    (_, i) => source[i * stride],
  );
  const signal = Float32Array.from(
    { length: Math.floor(pcm.length / stride) },
    (_, i) => pcm[i * stride],
  );
  const energy = template.reduce((sum, v) => sum + v * v, 0),
    found: number[] = [];
  const squares = new Float64Array(signal.length + 1);
  for (let i = 0; i < signal.length; i++)
    squares[i + 1] = squares[i] + signal[i] * signal[i];
  for (const pulse of CALIBRATION_PULSES) {
    const first = Math.round(pulse / step),
      last = Math.min(
        signal.length - template.length,
        first + Math.round(1.2 / step),
      );
    let best = 0,
      offset = 0;
    for (let start = first; start < last; start++) {
      const power = squares[start + template.length] - squares[start];
      if (power / template.length < 0.000004) continue;
      let dot = 0;
      for (let j = 0; j < template.length; j++)
        dot += signal[start + j] * template[j];
      const correlation = Math.abs(dot) / Math.sqrt(power * energy);
      if (correlation > best) {
        best = correlation;
        offset = (start * step - pulse) * 1000;
      }
    }
    if (best >= 0.45) found.push(offset);
  }
  if (found.length < 4)
    throw Error(
      "We could not hear the test sounds clearly enough. Hold an earpiece closer to the active microphone, raise the volume a little and try again.",
    );
  const center = median(found),
    consistent = found.filter((v) => Math.abs(v - center) <= 25);
  if (consistent.length < 4)
    throw Error(
      "The delay varied too much. Check the connection and measure again.",
    );
  return {
    roundTripMs: Math.round(median(consistent)),
    spreadMs: Math.round(Math.max(...consistent) - Math.min(...consistent)),
    pulses: consistent.length,
  };
}
export function inputDelay(measurement: DelayMeasurement, outputMs: number) {
  const value = measurement.roundTripMs - outputMs;
  if (value < -10 || value > 1000)
    throw Error(
      "The measurement does not match the audio adjustment. Check step 2 with the microphone on and measure again.",
    );
  return Math.max(0, Math.round(value));
}
