/** A phase-matched crossfade in a real piano recording makes an unbroken tone.
 * Match the tail to the pre-roll before the loop start, then fade into that
 * pre-roll so the final sample joins the loop's first sample continuously.
 */
export function sustainLoop(
  channels: Float32Array[],
  rate: number,
  hz: number,
): Float32Array[] {
  const start = Math.round(0.4 * rate),
    overlap = Math.round(0.06 * rate);
  const period = rate / hz,
    center = Math.round(0.8 * rate);
  const min = Math.max(overlap + 1, Math.floor(center - period));
  const max = Math.min(
    channels[0].length - start - 1,
    Math.ceil(center + period),
  );
  let length = min,
    best = -Infinity;
  const input = channels[0];
  for (let candidate = min; candidate <= max; candidate++) {
    let cross = 0,
      a2 = 0,
      b2 = 0;
    for (let i = 0; i < overlap; i += 4) {
      const a = input[start - overlap + i],
        b = input[start + candidate - overlap + i];
      cross += a * b;
      a2 += a * a;
      b2 += b * b;
    }
    const correlation = cross / Math.sqrt(a2 * b2 || 1);
    if (correlation > best) {
      best = correlation;
      length = candidate;
    }
  }
  return channels.map((input) => {
    const output = input.slice(start, start + length);
    for (let i = 0; i < overlap; i++) {
      const weight = (1 - Math.cos((Math.PI * i) / (overlap - 1))) / 2;
      const index = length - overlap + i;
      output[index] =
        output[index] * (1 - weight) + input[start - overlap + i] * weight;
    }
    return output;
  });
}
