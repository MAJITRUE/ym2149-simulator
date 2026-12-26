# YM2149（AY-3-8910）シミュレーター

[English](README.md) | 日本語

FPGA向けのYM2149コア [ym2149_audio](https://github.com/dnotq/ym2149_audio)（VHDL、Matthew Hagertyさん作）を、JavaScriptに移植したものです。ブラウザとNode.jsで動きます。

おまけとして、オリジナル曲と、その曲をBGMにしたミニゲームも作りました。

**[デモを開く](https://majitrue.github.io/ym2149-simulator/)**

[![デモページ](docs/screenshot.png)](https://majitrue.github.io/ym2149-simulator/#ja)

## 使い方

`ym2149.js` をコピーして読み込みます。ほかのライブラリは必要ありません。

```js
import { YM2149 } from './ym2149.js';

const psg = new YM2149({ clock: 2000000, sampleRate: 44100 });
psg.write(0, 142);  // チャンネルAの周波数（約880Hz）
psg.write(7, 0x3e); // ミキサー：Aのトーンだけオン（0でオン）
psg.write(8, 15);   // チャンネルAの音量

const samples = psg.render(44100); // 1秒分（Float32Array、-1〜1）
```

曲を再生するときは、1/60秒ごとにレジスタを書き込んで、`render(sampleRate / 60)` を呼びます。

| API | 説明 |
|---|---|
| `write(reg, value)` | レジスタ（0〜13）に書き込む |
| `read(reg)` | レジスタを読み出す |
| `render(n)` | nサンプル分の音声を生成する。`Float32Array` を渡すと、そこに書き込む |
| `renderChannels(n)` | `render(n)` と同じ音を、チャンネルA、B、Cに分けて返す |
| `setTone(ch, hz)` | チャンネル（0〜2）の周波数を設定する |
| `mute[ch] = true` | チャンネルをミュートする |
| `reset()` | リセットする |
| `tonePeriod(hz, clock)` | 周波数をレジスタの値に変換する |
| `noteToHz(note)` | MIDIノート番号を周波数に変換する |

I/Oポート（レジスタ14、15）には対応していません。

### ステレオと複数のチップ

実物のチップにステレオの機能はありませんが、A、B、Cの音は別々の端子から出ます。`renderChannels` も同じように3つを分けて返すので、好きなように左右へ振り分けられます。3つを足すと `render` と同じ音になります。

`new YM2149()` を1つ作るごとに、別のチップになります。それぞれの出力を足せば、6音以上を鳴らせます。2つのチップをステレオで鳴らす見本があります（[聴く](https://majitrue.github.io/ym2149-simulator/examples/two-chips.html)、[コード](examples/two-chips.js)）。

サンプルコードは [`examples`](examples) にあります。

```sh
node examples/wav.js   # tune.wav を書き出す
npx serve              # /examples/play.html か /examples/two-chips.html をブラウザで開く
```

## デモページ

`index.html` を開くだけで動きます。

- 14個のレジスタを、ビット単位で操作
- チャンネルごとの波形とピアノロール、ミュート、ソロ
- 鍵盤での演奏
- レジスタの値や1曲分のデータを、マイコン用のC++コードとしてコピー

## おまけ：オリジナル曲

26曲あります。それぞれv1とv2の2種類で、v2はアレンジを変えたものです（「海」のv2だけは別の曲です）。v2は、チップを2つか3つに増やして、パートの多いステレオのアレンジでも鳴らせます。デモページは、3つで鳴らす設定で始まります。

デモページで譜面を見ながら再生できます（3チップでは最大8パートです）。PDF、MIDI、MusicXMLは [`scores`](scores) にあります。

[![譜面](docs/score.png)](https://majitrue.github.io/ym2149-simulator/#ja)

## おまけ：ミニゲーム

オリジナル曲をBGMにしたゲームが6本あります。弾幕、アクション、RPG、オリヅル便（3Dシューティング）、シューティング、レースです。キーボード、タッチ操作、ゲームパッドで遊べます。

[![アクション](docs/game.png)](https://majitrue.github.io/ym2149-simulator/#ja)

## おまけ：作曲

ピアノロールで、新しい曲を作ったり、もとからある曲を編集したりできます。デモページの「＋ 新規」か「編集」を押すと始まります。

- メロディを入れると、伴奏が自動で付きます。ジャンルは7種類です
- 3チップで最大9チャンネル。ミキサーで音量、パン、ミュート、ソロを変えられます
- コピーと貼り付け、元に戻す、ループ、拡大と縮小
- 作った曲は、譜面の画面からPDF、MIDI、MusicXMLに保存できます

[![作曲](docs/editor.png)](https://majitrue.github.io/ym2149-simulator/#ja)

## ファイル

| ファイル | 内容 |
|---|---|
| `ym2149.js`、`ym2149.d.ts` | YM2149本体と型定義 |
| `index.html` | デモページ（曲とゲームを含む） |
| `examples/` | サンプルコード |
| `scores/` | オリジナル曲のPDF、MIDI、MusicXML |
| `test/` | テスト（`npm test` で実行） |

`index.html` は1ファイルで動くように、YM2149本体のコードも含んでいます。`ym2149.js` と同じ音になることは、テストで確認しています。

## ライセンス

- YM2149本体（`ym2149.js`、`index.html` の `<script id="core">`）：[BSD 3-Clause](LICENSE-BSD)。移植元のライセンスと著作権表示を引き継いでいます
- それ以外（デモページ、曲、譜面、ゲーム、画像）：[MIT](LICENSE)

譜面の表示には [VexFlow](https://github.com/0xfe/vexflow)（MIT）と、付属の楽譜フォントBravura（SIL OFL 1.1）を使っています。画面の文字はDotGothic16とM PLUS 1p（SIL OFL 1.1）です。

YM2149とAY-3-8910は音源チップの型番です。このプロジェクトは、チップのメーカーとは関係ありません。

作者：[@nagakurage](https://x.com/nagakurage)

Claude Opus 5.6を使って作りました。
