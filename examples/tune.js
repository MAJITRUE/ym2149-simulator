// A short tune: melody on A, fast arpeggio on B, bass on C, noise for the snare.
// frame(psg, f) writes the registers for one 60th of a second
import { noteToHz } from '../ym2149.js';

export const MELODY = [76, 79, 84, 83, 79, 76, 74, 72, 74, 77, 81, 79, 77, 74, 72, 0];
const CHORDS = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]];
export const STEP = 9; // frames for one note
export const FRAMES = MELODY.length * STEP;

export function frame(psg, f) {
  const step = Math.floor(f / STEP);
  const age = f % STEP;
  const chord = CHORDS[step >> 2];
  const note = MELODY[step];
  const snare = step % 4 === 2 && age < 6;

  if (note) psg.setTone(0, noteToHz(note));
  psg.write(8, note ? 13 - (age >> 1) : 0);

  psg.setTone(1, noteToHz(chord[(f >> 1) % 3] + 12));
  psg.write(9, 8);

  psg.setTone(2, noteToHz(chord[0] - 12));
  psg.write(6, 8);
  psg.write(10, snare ? 14 - age * 2 : 11 - (age >> 2));

  psg.write(7, snare ? 0b011100 : 0b111000); // 0 = on. Bits 0 to 2: tone of A, B, C. Bits 3 to 5: noise
}
