/*
YM2149 / AY-3-8910 sound chip for JavaScript. No dependencies; browsers and Node.js.

The chip (class Chip) is ported from ym2149_audio.vhd by Matthew Hagerty
https://github.com/dnotq/ym2149_audio
Changed: one step is 8 chip clocks; the limit on very high tones is removed; the output filter is new.

Copyright 2020 Matthew Hagerty (matthew <at> dnotq <dot> io)
Portions (output filter, YM2149 class) Copyright 2026 nagakurage

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice,
this list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
this list of conditions and the following disclaimer in the documentation
and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its contributors
may be used to endorse or promote products derived from this software without
specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE
ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE
LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR
CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF
SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS
INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN
CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE)
ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE
POSSIBILITY OF SUCH DAMAGE.
*/

// Loudness of the 32 steps of the envelope. A fixed volume v (1 to 15) uses step v * 2 + 1
export const LEVELS = [
  0, 23, 27, 33, 39, 46, 55, 65, 77, 92, 109, 129, 154, 183, 217, 258,
  307, 365, 434, 516, 613, 728, 865, 1029, 1223, 1453, 1727, 2052, 2439, 2899, 3446, 4095,
];

// Bits that exist in each of the 14 registers
const MASK = [255, 15, 255, 15, 255, 15, 31, 63, 31, 31, 31, 255, 255, 15];

/** The chip alone: registers in, three levels out. One step() is 8 clocks. */
export class Chip {
  constructor() {
    this.regs = new Uint8Array(14);
    this.reset();
  }

  reset() {
    this.regs.fill(0);
    this.toneCount = [0, 0, 0];
    this.toneOut = [1, 1, 1];
    this.noiseCount = 0;
    this.noiseHalf = 1;
    this.noise = 0x10000; // 17-bit shift register
    this.restartEnvelope();
  }

  restartEnvelope() {
    this.envCount = 0;
    this.envStep = 0;
    this.envRunning = 1;
    this.envFlip = 0;
    this.envHold = 0;
  }

  /** Writing register 13 restarts the envelope, even with the same value. */
  write(reg, value) {
    this.regs[reg] = value & MASK[reg];
    if (reg === 13) this.restartEnvelope();
  }

  step() {
    const r = this.regs;

    for (let i = 0; i < 3; i++) {
      if (this.toneCount[i] >= (r[i * 2] | (r[i * 2 + 1] << 8))) {
        this.toneOut[i] ^= 1;
        this.toneCount[i] = 0;
      }
      this.toneCount[i] = (this.toneCount[i] + 1) & 4095;
    }

    if (this.noiseCount >= r[6]) {
      this.noiseCount = 0;
      this.noiseHalf ^= 1;
      if (this.noiseHalf) {
        const bit = ((this.noise >> 3) ^ this.noise) & 1;
        this.noise = (this.noise >> 1) | (bit << 16);
      }
    }
    this.noiseCount = (this.noiseCount + 1) & 31;

    if (this.envCount >= (r[11] | (r[12] << 8))) {
      this.envCount = 0;
      if (!this.envHold) {
        const shape = r[13]; // bits: 3 continue, 2 attack, 1 alternate, 0 hold
        const last = this.envStep === 31;
        if (last) {
          this.envRunning = (shape >> 3) & 1;
          if (shape & 2) this.envFlip ^= 1;
          this.envHold = shape & 1;
        }
        this.envStep = this.envHold ? 31 : (this.envStep + 1) & 31;
      }
    }
    this.envCount = (this.envCount + 1) & 65535;
  }

  envelope() {
    if (!this.envRunning) return 0;
    const up = this.regs[13] & 4 ? !this.envFlip : this.envFlip;
    return up ? this.envStep : 31 - this.envStep;
  }

  /** Level of channel 0, 1 or 2 now, as an index into LEVELS. */
  level(ch) {
    const mixer = this.regs[7] >> ch;
    const volume = this.regs[8 + ch];
    const open = (mixer | this.toneOut[ch]) & ((mixer >> 3) | this.noise) & 1;
    if (!open) return 0;
    if (volume & 16) return this.envelope();
    return volume & 15 ? (volume & 15) * 2 + 1 : 0;
  }
}

const GAIN = LEVELS.map((v) => v / 4095);
const TAPS = 160; // length of the low-pass filter, in chip steps
const PHASES = 64; // positions between two chip steps

// Low-pass filter from the chip's rate (clock / 8) down to the sample rate, one row for each phase
function makeFilter(clock, sampleRate) {
  const cut = Math.min(18500, sampleRate * 0.42) / (clock / 8);
  const rows = [];
  for (let p = 0; p <= PHASES; p++) {
    const row = new Float32Array(TAPS);
    let sum = 0;
    for (let k = 0; k < TAPS; k++) {
      const x = k + p / PHASES - TAPS / 2;
      const w = (k + p / PHASES) / TAPS;
      const sinc = x ? Math.sin(2 * Math.PI * cut * x) / (Math.PI * x) : 2 * cut;
      row[k] = sinc * (0.42 - 0.5 * Math.cos(2 * Math.PI * w) + 0.08 * Math.cos(4 * Math.PI * w));
      sum += row[k];
    }
    for (let k = 0; k < TAPS; k++) row[k] /= sum;
    rows.push(row);
  }
  return rows;
}

/** The chip with a sound output. */
export class YM2149 {
  /**
   * @param {object} [options]
   * @param {number} [options.clock=2000000] chip clock in Hz (a YMZ294 with 4 MHz runs at 2 MHz inside)
   * @param {number} [options.sampleRate=44100] for a browser, use audioContext.sampleRate
   */
  constructor({ clock = 2000000, sampleRate = 44100 } = {}) {
    this.clock = clock;
    this.sampleRate = sampleRate;
    this.chip = new Chip();
    /** Set mute[0], [1] or [2] to true to leave a channel out of the sound. */
    this.mute = [false, false, false];
    this.filter = makeFilter(clock, sampleRate);
    this.clearOutput();
  }

  clearOutput() {
    this.history = [0, 1, 2, 3].map(() => new Float32Array(256)); // A, B, C and their sum
    this.head = 0;
    this.phase = 0;
    this.lastIn = [0, 0, 0, 0];
    this.lastOut = [0, 0, 0, 0];
  }

  /** Silence, all registers 0. */
  reset() {
    this.chip.reset();
    this.clearOutput();
  }

  /** Write one of the 14 registers (0 to 13), as a program does on the real chip. */
  write(reg, value) {
    this.chip.write(reg, value);
  }

  read(reg) {
    return this.chip.regs[reg];
  }

  /** Runs the chip up to the next sample. */
  advance() {
    const [a, b, c, all] = this.history;
    this.phase += this.clock / 8 / this.sampleRate;
    while (this.phase >= 1) {
      this.phase--;
      this.chip.step();
      this.head = (this.head + 1) & 255;
      const x = this.mute[0] ? 0 : GAIN[this.chip.level(0)];
      const y = this.mute[1] ? 0 : GAIN[this.chip.level(1)];
      const z = this.mute[2] ? 0 : GAIN[this.chip.level(2)];
      a[this.head] = x;
      b[this.head] = y;
      c[this.head] = z;
      all[this.head] = x + y + z;
    }
  }

  /** Filtered output of A, B, C (0 to 2) or all together (3), without its constant part. */
  output(i) {
    const row = this.filter[Math.round(this.phase * PHASES)];
    const history = this.history[i];
    let y = 0;
    for (let k = 0; k < TAPS; k++) y += row[k] * history[(this.head - k) & 255];

    const input = y / 3;
    this.lastOut[i] = input - this.lastIn[i] + 0.9995 * this.lastOut[i];
    this.lastIn[i] = input;
    return this.lastOut[i];
  }

  /** The next sample, about -1 to 1. */
  sample() {
    this.advance();
    return this.output(3);
  }

  /**
   * The next samples. Music on this chip usually writes registers 60 times a second:
   * write(), then render(sampleRate / 60), and again.
   * @param {number|Float32Array} target how many samples, or an array to fill
   * @returns {Float32Array}
   */
  render(target) {
    const out = typeof target === 'number' ? new Float32Array(Math.round(target)) : target;
    for (let i = 0; i < out.length; i++) out[i] = this.sample();
    return out;
  }

  /**
   * Like render(), but A, B and C separately, as on the three output pins of the chip.
   * Added together they are the same sound as render(). Use only one of the two on a chip.
   * @param {number|Float32Array[]} target how many samples, or three arrays to fill
   * @returns {Float32Array[]} [A, B, C]
   */
  renderChannels(target) {
    const out = typeof target === 'number' ? [0, 1, 2].map(() => new Float32Array(Math.round(target))) : target;
    for (let i = 0; i < out[0].length; i++) {
      this.advance();
      for (let ch = 0; ch < 3; ch++) out[ch][i] = this.output(ch);
    }
    return out;
  }

  /** Square wave of this frequency on channel 0, 1 or 2. Volume and mixer are left as they are. */
  setTone(ch, hz) {
    const period = tonePeriod(hz, this.clock);
    this.write(ch * 2, period & 255);
    this.write(ch * 2 + 1, period >> 8);
  }
}

/** Value for a tone register pair (1 to 4095). */
export function tonePeriod(hz, clock = 2000000) {
  return Math.max(1, Math.min(4095, Math.round(clock / 16 / hz)));
}

/** Frequency of a MIDI note number. 69 is A4, 440 Hz. */
export function noteToHz(note) {
  return 440 * 2 ** ((note - 69) / 12);
}
