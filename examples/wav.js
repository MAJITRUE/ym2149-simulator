// node examples/wav.js  ->  tune.wav
import { writeFileSync } from 'node:fs';
import { YM2149 } from '../ym2149.js';
import { FRAMES, frame } from './tune.js';

const psg = new YM2149({ sampleRate: 44100 });
const perFrame = psg.sampleRate / 60;
const wav = Buffer.alloc(44 + FRAMES * perFrame * 2);

let at = 44;
for (let f = 0; f < FRAMES; f++) {
  frame(psg, f);
  for (const x of psg.render(perFrame)) at = wav.writeInt16LE(Math.max(-1, Math.min(1, x)) * 32767, at);
}

wav.write('RIFF', 0);
wav.writeUInt32LE(wav.length - 8, 4);
wav.write('WAVEfmt ', 8);
wav.writeUInt32LE(16, 16); // size of this part
wav.writeUInt16LE(1, 20); // PCM
wav.writeUInt16LE(1, 22); // mono
wav.writeUInt32LE(psg.sampleRate, 24);
wav.writeUInt32LE(psg.sampleRate * 2, 28);
wav.writeUInt16LE(2, 32);
wav.writeUInt16LE(16, 34);
wav.write('data', 36);
wav.writeUInt32LE(wav.length - 44, 40);
writeFileSync('tune.wav', wav);
console.log('tune.wav', (FRAMES / 60).toFixed(1) + 's');
