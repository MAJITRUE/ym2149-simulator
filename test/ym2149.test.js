import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { YM2149, noteToHz, tonePeriod } from '../ym2149.js';

const rms = (a) => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);
function crossings(a) {
  let n = 0;
  for (let i = 1; i < a.length; i++) if (a[i - 1] < 0 && a[i] >= 0) n++;
  return n;
}

test('tone A sounds at the written frequency', () => {
  const psg = new YM2149();
  psg.write(0, 142); // 2000000 / 16 / 142 = 880.3 Hz
  psg.write(7, 0x3e);
  psg.write(8, 15);
  psg.render(4410);
  assert.ok(Math.abs(crossings(psg.render(44100)) - 880) <= 2);
  assert.equal(tonePeriod(880), 142);
  assert.equal(noteToHz(69), 440);
});

test('volume 0 and mute are silent', () => {
  const psg = new YM2149();
  psg.write(0, 142);
  psg.write(7, 0x3e);
  assert.equal(rms(psg.render(4410)), 0);
  psg.write(8, 15);
  psg.mute[0] = true;
  assert.equal(rms(psg.render(4410)), 0);
});

test('registers keep only the bits the chip has', () => {
  const psg = new YM2149();
  psg.write(1, 0xff);
  psg.write(6, 0xff);
  assert.equal(psg.read(1), 0x0f);
  assert.equal(psg.read(6), 0x1f);
});

test('envelope shapes start and end where they should', () => {
  const run = (shape) => {
    const { chip } = new YM2149();
    chip.write(13, shape);
    chip.write(11, 1);
    chip.write(13, shape);
    const out = [];
    for (let i = 0; i < 200; i++) {
      out.push(chip.envelope());
      chip.step();
    }
    return out;
  };
  const down = run(0), saw = run(8), hold = run(13), triangle = run(10);
  assert.equal(down[0], 31);
  assert.equal(down.at(-1), 0);
  assert.equal(hold[0], 0);
  assert.equal(hold.at(-1), 31);
  assert.ok(saw.slice(100).includes(31) && saw.slice(100).includes(0));
  assert.ok(triangle.slice(1).every((v, i) => Math.abs(v - triangle[i]) <= 1));
});

test('A, B and C added together are the same sound as render()', () => {
  const together = new YM2149(), apart = new YM2149();
  for (let f = 0; f < 60; f++) {
    for (const psg of [together, apart]) {
      for (const [reg, value] of [[0, 100 + f], [2, 90], [4, 3], [5, 2], [6, f & 31], [7, 0b011000], [8, 15], [9, 16], [10, 12], [11, 60]]) psg.write(reg, value);
      if (f % 20 === 0) psg.write(13, 14);
    }
    const all = together.render(735);
    const [a, b, c] = apart.renderChannels(735);
    for (let i = 0; i < 735; i++) assert.ok(Math.abs(a[i] + b[i] + c[i] - all[i]) < 1e-5);
    assert.ok(rms(a) > 0.01 && rms(b) > 0.01 && rms(c) > 0.01);
  }
});

test('two chips do not touch each other', () => {
  const one = new YM2149(), alone = new YM2149(), other = new YM2149();
  for (const psg of [one, alone]) {
    psg.write(0, 142);
    psg.write(7, 0x3e);
    psg.write(8, 15);
  }
  other.write(0, 50);
  other.write(8, 9);
  other.render(1000);
  assert.deepEqual(one.render(4410), alone.render(4410));
});

// index.html is one file that works by itself, so it has its own copy of the chip.
// This runs that copy and ym2149.js with the same register writes: every sample must be equal
test('index.html and ym2149.js make the same sound', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const cut = (from, to) => {
    const i = page.indexOf(from);
    assert.notEqual(i, -1, from);
    return page.slice(i, page.indexOf(to, i));
  };
  const sim = new Function(`
    ${cut('const DAC=[', '</script>')}
    const CLK=2e6,chip=makeChip(),S=[0,0,0],DV=DAC.map(v=>v/4095),run=false,frame=()=>{},note=()=>{},song=null;
    ${cut('const LEN=', '\n// ---- ')}
    filter();
    let dc=0,px=0;
    return{mu,MG,write:(a,v)=>chip.write(a,v),next(){const x=sample()/3;dc=x-px+.9995*dc;px=x;return dc}}`)();
  const psg = new YM2149();

  let seed = 1;
  const random = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let round = 0; round < 600; round++) {
    for (let k = random(5); k >= 0; k--) {
      const reg = random(14), value = random(256);
      sim.write(reg, value);
      psg.write(reg, value);
    }
    if (round % 100 === 50) {
      const ch = random(3);
      psg.mute[ch] = !psg.mute[ch];
      sim.MG[ch] = psg.mute[ch] ? 0 : 1;
    }
    for (let i = 0; i < 200; i++) assert.equal(psg.sample(), sim.next());
  }
});
