export const SAMPLE_RATE = 1024;
export const SAMPLE_LENGTH = 1024;
export const WEAR_THRESHOLD = 0.18;
export const PEAK_THRESHOLD = 0.65;
export const acousticSamples = {
  healthy: 'Healthy running',
  bearing: 'Bearing wear signature',
  cycle: 'Rhythmic production cycle',
};

/** @typedef {{waveform: number[], spectrum: number[], bandPeak: number, flagged: boolean, peaks: number[]}} AcousticFinding */
/** @returns {AcousticFinding} */
// Exactly one second. Frequencies align with the rectangular window's 1 Hz bins.
export function analyzeAcoustics(sample) {
  const waveform = Array.from({length: SAMPLE_LENGTH}, (_, i) => {
    const t = i / SAMPLE_RATE;
    const tone = hz => Math.sin(2 * Math.PI * hz * t);
    const running = 0.24 * tone(32) + 0.08 * tone(64);
    if (sample === 'bearing') return running + 0.34 * tone(220) + 0.16 * tone(248);
    if (sample === 'cycle') {
      const pulse = Math.max(0, ...[0.125, 0.375, 0.625, 0.875].map(center =>
        Math.max(0, 1 - Math.abs(t - center) / 0.038)));
      return running + 0.9 * pulse;
    }
    return running;
  });
  const spectrum = Array.from({length: SAMPLE_LENGTH / 2 + 1}, (_, hz) => {
    let real = 0;
    let imaginary = 0;
    for (let i = 0; i < waveform.length; i++) {
      const angle = 2 * Math.PI * hz * i / SAMPLE_LENGTH;
      real += waveform[i] * Math.cos(angle);
      imaginary -= waveform[i] * Math.sin(angle);
    }
    const scale = hz === 0 || hz === SAMPLE_RATE / 2 ? 1 : 2;
    return scale * Math.hypot(real, imaginary) / SAMPLE_LENGTH;
  });
  const bandPeak = Math.max(...spectrum.slice(180, 261));
  const flagged = bandPeak >= WEAR_THRESHOLD;
  // Count one cycle per above-threshold episode, with a 120 ms refractory period.
  const peaks = [];
  if (sample === 'cycle') {
    let best = -1;
    for (let i = 0; i <= waveform.length; i++) {
      if (waveform[i] >= PEAK_THRESHOLD) {
        if (best < 0 || waveform[i] > waveform[best]) best = i;
      } else if (best >= 0) {
        if (!peaks.length || best - peaks.at(-1) >= SAMPLE_RATE * 0.12) peaks.push(best);
        best = -1;
      }
    }
  }
  return {waveform, spectrum, bandPeak, flagged, peaks};
}
