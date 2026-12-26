export const LEVELS: number[];

export class Chip {
  readonly regs: Uint8Array;
  reset(): void;
  write(reg: number, value: number): void;
  /** 8 chip clocks */
  step(): void;
  envelope(): number;
  /** Index into LEVELS */
  level(channel: 0 | 1 | 2): number;
}

export class YM2149 {
  constructor(options?: { clock?: number; sampleRate?: number });
  readonly clock: number;
  readonly sampleRate: number;
  readonly chip: Chip;
  mute: [boolean, boolean, boolean];
  reset(): void;
  write(reg: number, value: number): void;
  read(reg: number): number;
  sample(): number;
  render(target: number | Float32Array): Float32Array;
  /** A, B and C separately. Together they are the same sound as render() */
  renderChannels(target: number | Float32Array[]): Float32Array[];
  setTone(channel: 0 | 1 | 2, hz: number): void;
}

export function tonePeriod(hz: number, clock?: number): number;
export function noteToHz(note: number): number;
