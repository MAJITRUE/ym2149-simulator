# YM2149 (AY-3-8910) Simulator

English | [日本語](README.ja.md)

A JavaScript port of [ym2149_audio](https://github.com/dnotq/ym2149_audio), a YM2149 core for FPGAs written in VHDL by Matthew Hagerty. It runs in browsers and Node.js.

As extras, it comes with original songs and mini games that use them as background music.

**[Open the demo](https://majitrue.github.io/ym2149-simulator/#en)**

[![Demo page](docs/screenshot-en.png)](https://majitrue.github.io/ym2149-simulator/#en)

## Usage

Copy `ym2149.js` and import it. It has no dependencies.

```js
import { YM2149 } from './ym2149.js';

const psg = new YM2149({ clock: 2000000, sampleRate: 44100 });
psg.write(0, 142);  // Channel A frequency (about 880 Hz)
psg.write(7, 0x3e); // Mixer: only tone A on (0 = on)
psg.write(8, 15);   // Channel A volume

const samples = psg.render(44100); // One second (Float32Array, -1 to 1)
```

To play music, write the registers every 1/60 second and call `render(sampleRate / 60)` each time.

| API | Description |
|---|---|
| `write(reg, value)` | Writes a register (0 to 13) |
| `read(reg)` | Reads a register |
| `render(n)` | Generates n samples. Pass a `Float32Array` to fill it instead |
| `renderChannels(n)` | Same as `render(n)`, but returns channels A, B and C separately |
| `setTone(ch, hz)` | Sets the frequency of a channel (0 to 2) |
| `mute[ch] = true` | Mutes a channel |
| `reset()` | Resets the chip |
| `tonePeriod(hz, clock)` | Converts a frequency to a register value |
| `noteToHz(note)` | Converts a MIDI note number to a frequency |

The I/O ports (registers 14 and 15) are not supported.

### Stereo and multiple chips

The chip has no stereo, but A, B and C come out of separate pins. `renderChannels` works the same way, so you can place each channel left or right yourself. Added together, the three are the same sound as `render`.

Each `new YM2149()` is a separate chip. Add their outputs together for six voices or more. There is an example with two chips in stereo: [listen](https://majitrue.github.io/ym2149-simulator/examples/two-chips.html), [code](examples/two-chips.js).

Sample code is in [`examples`](examples).

```sh
node examples/wav.js   # writes tune.wav
npx serve              # then open /examples/play.html or /examples/two-chips.html
```

## Demo page

Just open `index.html`.

- Edit all 14 registers bit by bit
- Waveforms and a piano roll for each channel, with mute and solo
- Play along on the keyboard
- Copy the current registers or a whole song as C++ code for microcontrollers

## Extra: original songs

There are 26 songs, each in two versions. v2 is a different arrangement of v1, except for "Sea", where v2 is a different song. v2 can also be played by two or three chips in stereo, with more parts. The demo page starts with three chips.

The demo page plays them with sheet music (up to eight parts with three chips). PDF, MIDI and MusicXML files are in [`scores`](scores).

[![Sheet music](docs/score.png)](https://majitrue.github.io/ym2149-simulator/#en)

## Extra: mini games

Six games use the songs as background music: a bullet hell shooter, a platformer, an RPG, a 3D rail shooter, a vertical shooter and a racing game. They work with a keyboard, touch or a gamepad.

[![Platformer](docs/game.png)](https://majitrue.github.io/ym2149-simulator/#en)

## Extra: song editor

You can write your own songs in a piano roll, or edit the ones that are already there. Press "+ New" or "Edit" on the demo page.

- Write a melody and the backing is added automatically, in one of seven genres
- Up to nine channels with three chips, with a mixer (volume, pan, mute and solo)
- Copy and paste, undo, loop and zoom
- Save your song as PDF, MIDI or MusicXML from the sheet music

[![Song editor](docs/editor-en.png)](https://majitrue.github.io/ym2149-simulator/#en)

## Files

| File | Contents |
|---|---|
| `ym2149.js`, `ym2149.d.ts` | The YM2149 and its type definitions |
| `index.html` | Demo page, including the songs and games |
| `examples/` | Sample code |
| `scores/` | PDF, MIDI and MusicXML files of the songs |
| `test/` | Tests (run `npm test`) |

`index.html` works as a single file, so it has its own copy of the YM2149 code. A test checks that it sounds the same as `ym2149.js`.

## License

- The YM2149 code (`ym2149.js` and `<script id="core">` in `index.html`): [BSD 3-Clause](LICENSE-BSD), carried over from ym2149_audio with its copyright notice
- Everything else (demo page, songs, sheet music, games, images): [MIT](LICENSE)

Sheet music is drawn with [VexFlow](https://github.com/0xfe/vexflow) (MIT) and its music font Bravura (SIL OFL 1.1). The page uses the fonts DotGothic16 and M PLUS 1p (SIL OFL 1.1).

YM2149 and AY-3-8910 are the part numbers of sound chips. This project is not affiliated with their manufacturers.

Author: [@nagakurage](https://x.com/nagakurage)

Built with Claude Opus 5.6.
