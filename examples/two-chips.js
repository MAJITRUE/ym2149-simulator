// Two chips: tune.js on the first, and on the second a harmony (A), an echo of the melody (B) and a hi-hat (C)
import { YM2149, noteToHz } from '../ym2149.js';
import { FRAMES, MELODY, STEP, frame } from './tune.js';

const HARMONY = [72, 76, 79, 79, 76, 72, 71, 69, 69, 72, 77, 76, 74, 71, 69, 0];
const DELAY = 14; // frames from the melody to its echo

function second(psg, f) {
  const age = f % STEP;
  const note = HARMONY[Math.floor(f / STEP)];
  if (note) psg.setTone(0, noteToHz(note));
  psg.write(8, note ? 11 - (age >> 1) : 0);

  const e = (f - DELAY + FRAMES) % FRAMES;
  const echo = MELODY[Math.floor(e / STEP)];
  if (echo) psg.setTone(1, noteToHz(echo));
  psg.write(9, echo ? 9 - ((e % STEP) >> 1) : 0);

  psg.write(6, 1);
  psg.write(10, Math.max(0, (f % (STEP * 2) < STEP ? 7 : 10) - age * 3));

  psg.write(7, 0b011100); // tone on A and B, noise on C
}

// pan: where A, B and C are, from 0 (left) to 1 (right). The chip has no stereo, only three output pins
const CHIPS = [
  { play: frame, pan: [0.45, 0.2, 0.5] },
  { play: second, pan: [0.7, 0.9, 0.35] },
];

/** The whole tune, as [left, right] for each chip */
export function render(sampleRate) {
  const at = (f) => Math.round((f * sampleRate) / 60);
  return CHIPS.map(({ play, pan }) => {
    const psg = new YM2149({ sampleRate });
    const left = new Float32Array(at(FRAMES)), right = new Float32Array(at(FRAMES));
    for (let f = 0; f < FRAMES; f++) {
      play(psg, f);
      psg.renderChannels(at(f + 1) - at(f)).forEach((samples, ch) => {
        samples.forEach((x, i) => {
          left[at(f) + i] += x * 2 * (1 - pan[ch]);
          right[at(f) + i] += x * 2 * pan[ch];
        });
      });
    }
    return [left, right];
  });
}
