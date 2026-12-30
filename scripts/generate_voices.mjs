/**
 * Offline Distinct Character & Story Narrator Voice Generator (v2.1.0).
 * Synthesizes 12 unmistakable, distinct-timbre 16kHz mono WAV voice clips using
 * installed Windows OneCore (George/Hazel) & SAPI (Zira) voices + custom DSP
 * pitch/timbre/chest-EQ/air-lift/hall-reverb sculpting:
 *   - Kael (Path-Scout):      Agile young male (OneCore George, +16% pitch, bright crisp air)
 *   - Bram (Guild Tinker):    Deep mature veteran baritone (OneCore George, -28% pitch, +chest bass)
 *   - Sera (Tide-Mariner):    Confident bold woman (SAPI Zira US Female, 1.02x, subtle sea echo)
 *   - Lyra (Wild-Naturalist): Bright gentle young girl (OneCore Hazel, +22% pitch, airy lift)
 *   - Narrator (Intro Clip):  Resonant storyteller (OneCore George, -14% pitch, warm hall reverb)
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'public', 'assets', 'audio', 'voices');
fs.mkdirSync(OUT_DIR, { recursive: true });

const CLIPS = [
  // --- 4 Distinct Hero Signature Ability Callouts ---
  {
    id: 'kael_ability',
    file: 'kael_tempest_dash.wav',
    text: 'Tempest Dash!',
    engine: 'winrt',
    preferVoices: ['George', 'David', 'Mark'],
    rate: 2,
    pitchMult: 1.16,
    warmthBoost: -0.05,
    highBoost: 0.16,
    reverbMix: 0.04,
  },
  {
    id: 'bram_ability',
    file: 'bram_arc_coil.wav',
    text: 'Arc Coil!',
    engine: 'winrt',
    preferVoices: ['George', 'David', 'Mark'],
    rate: -2,
    pitchMult: 0.72,
    warmthBoost: 0.48,
    highBoost: -0.08,
    reverbMix: 0.06,
  },
  {
    id: 'sera_ability',
    file: 'sera_riptide_surge.wav',
    text: 'Riptide Surge!',
    engine: 'sapi',
    preferVoices: ['Zira', 'Susan', 'Hazel'],
    rate: 1,
    pitchMult: 1.02,
    warmthBoost: 0.06,
    highBoost: 0.08,
    reverbMix: 0.14,
  },
  {
    id: 'lyra_ability',
    file: 'lyra_bramble_snare.wav',
    text: 'Bramble Snare!',
    engine: 'winrt',
    preferVoices: ['Hazel', 'Susan', 'Zira'],
    rate: 1,
    pitchMult: 1.22,
    warmthBoost: -0.04,
    highBoost: 0.20,
    reverbMix: 0.07,
  },

  // --- 4 Distinct Hero Selection Greetings (Wayfarer Stage) ---
  {
    id: 'kael_greet',
    file: 'kael_greet.wav',
    text: 'Wind at my back—let us move!',
    engine: 'winrt',
    preferVoices: ['George', 'David', 'Mark'],
    rate: 2,
    pitchMult: 1.16,
    warmthBoost: -0.04,
    highBoost: 0.15,
    reverbMix: 0.04,
  },
  {
    id: 'bram_greet',
    file: 'bram_greet.wav',
    text: 'Brass is oiled and ready for trouble.',
    engine: 'winrt',
    preferVoices: ['George', 'David', 'Mark'],
    rate: -2,
    pitchMult: 0.72,
    warmthBoost: 0.48,
    highBoost: -0.08,
    reverbMix: 0.06,
  },
  {
    id: 'sera_greet',
    file: 'sera_greet.wav',
    text: 'The tides answer my call!',
    engine: 'sapi',
    preferVoices: ['Zira', 'Susan', 'Hazel'],
    rate: 1,
    pitchMult: 1.02,
    warmthBoost: 0.05,
    highBoost: 0.08,
    reverbMix: 0.15,
  },
  {
    id: 'lyra_greet',
    file: 'lyra_greet.wav',
    text: 'Listen closely—the forest knows the path.',
    engine: 'winrt',
    preferVoices: ['Hazel', 'Susan', 'Zira'],
    rate: 0,
    pitchMult: 1.22,
    warmthBoost: -0.04,
    highBoost: 0.18,
    reverbMix: 0.08,
  },

  // --- 4 Resonant Story Intro Narrator Lines ---
  {
    id: 'intro_01',
    file: 'intro_01.wav',
    text: 'For ages, the Grand Compass kept the five realms of Orelia united.',
    engine: 'winrt',
    preferVoices: ['George', 'David', 'Mark'],
    rate: -1,
    pitchMult: 0.86,
    warmthBoost: 0.24,
    highBoost: 0.04,
    reverbMix: 0.16,
  },
  {
    id: 'intro_02',
    file: 'intro_02.wav',
    text: 'Then came the Drift—shattering the Compass into five shards, and sealing every Waygate.',
    engine: 'winrt',
    preferVoices: ['George', 'David', 'Mark'],
    rate: -1,
    pitchMult: 0.86,
    warmthBoost: 0.24,
    highBoost: 0.04,
    reverbMix: 0.16,
  },
  {
    id: 'intro_03',
    file: 'intro_03.wav',
    text: 'Four Wayfarers now rise—each wielding their own craft against the encroaching mists.',
    engine: 'winrt',
    preferVoices: ['George', 'David', 'Mark'],
    rate: -1,
    pitchMult: 0.86,
    warmthBoost: 0.24,
    highBoost: 0.04,
    reverbMix: 0.16,
  },
  {
    id: 'intro_04',
    file: 'intro_04.wav',
    text: 'From Briarhaven brook to the Convergent Reach—restore the Sundered Compass.',
    engine: 'winrt',
    preferVoices: ['George', 'David', 'Mark'],
    rate: -1,
    pitchMult: 0.86,
    warmthBoost: 0.24,
    highBoost: 0.04,
    reverbMix: 0.16,
  },
];

function synthesizeRawWav({ text, engine, preferVoices, rate }, outWavPath) {
  const preferList = preferVoices.map((v) => `'${v}'`).join(',');
  const forceSapi = engine === 'sapi' ? '$true' : '$false';
  const psScript = `
$ErrorActionPreference = 'Stop'
$outPath = '${outWavPath.replace(/'/g, "''")}'
$text = '${text.replace(/'/g, "''")}'
$prefs = @(${preferList})
$forceSapi = ${forceSapi}
$done = $false

if (-not $forceSapi) {
  try {
    Add-Type -AssemblyName System.Runtime.WindowsRuntime
    $null = [Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType=WindowsRuntime]
    $null = [Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType=WindowsRuntime]
    $asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
    function AwaitOp($op, $resultType) {
      $netTask = $asTaskGeneric.MakeGenericMethod($resultType).Invoke($null, @($op))
      $netTask.Wait() | Out-Null
      return $netTask.Result
    }

    $synth = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
    $all = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices
    $chosen = $null
    foreach ($p in $prefs) {
      $chosen = $all | Where-Object { $_.DisplayName -like "*$p*" } | Select-Object -First 1
      if ($chosen) { break }
    }
    if ($chosen) { $synth.Voice = $chosen }
    $stream = AwaitOp ($synth.SynthesizeTextToStreamAsync($text)) ([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
    $size = [uint32]$stream.Size
    $reader = New-Object Windows.Storage.Streams.DataReader($stream.GetInputStreamAt(0))
    $null = AwaitOp ($reader.LoadAsync($size)) ([uint32])
    $bytes = New-Object byte[] $size
    $reader.ReadBytes($bytes)
    [System.IO.File]::WriteAllBytes($outPath, $bytes)
    Write-Host ("WINRT:" + $synth.Voice.DisplayName)
    $done = $true
  } catch {
    Write-Host ("WINRT_FALLBACK:" + $_.Exception.Message)
  }
}

if (-not $done) {
  Add-Type -AssemblyName System.Speech
  $sp = New-Object System.Speech.Synthesis.SpeechSynthesizer
  $voices = $sp.GetInstalledVoices() | ForEach-Object { $_.VoiceInfo.Name }
  foreach ($p in $prefs) {
    $hit = $voices | Where-Object { $_ -like "*$p*" } | Select-Object -First 1
    if ($hit) { $sp.SelectVoice($hit); break }
  }
  $sp.Rate = ${rate}
  $sp.SetOutputToWaveFile($outPath)
  $sp.Speak($text)
  $sp.Dispose()
  Write-Host ("SAPI:" + $sp.Voice.Name)
}
`;
  const out = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psScript], {
    encoding: 'utf8',
  });
  return out.trim();
}

function readPcmWav(filePath) {
  const buf = fs.readFileSync(filePath);
  let pos = 12;
  let sampleRate = 22050;
  let channels = 1;
  let bitsPerSample = 16;
  let dataStart = -1;
  let dataSize = 0;

  while (pos + 8 <= buf.length) {
    const id = buf.toString('ascii', pos, pos + 4);
    const sz = buf.readUInt32LE(pos + 4);
    if (id === 'fmt ') {
      channels = buf.readUInt16LE(pos + 10);
      sampleRate = buf.readUInt32LE(pos + 12);
      bitsPerSample = buf.readUInt16LE(pos + 22);
    } else if (id === 'data') {
      dataStart = pos + 8;
      dataSize = sz;
      break;
    }
    pos += 8 + sz + (sz & 1);
  }
  if (dataStart < 0) throw new Error(`Invalid WAV: ${filePath}`);
  const frameBytes = (bitsPerSample / 8) * channels;
  const count = Math.floor(dataSize / frameBytes);
  const samples = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const off = dataStart + i * frameBytes;
    const s = bitsPerSample === 16 ? buf.readInt16LE(off) / 32768 : (buf.readUInt8(off) - 128) / 128;
    samples[i] = s;
  }
  return { samples, sampleRate };
}

function writeMono16Wav(filePath, samples, sampleRate) {
  const dataLen = samples.length * 2;
  const buf = Buffer.alloc(44 + dataLen);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataLen, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataLen, 40);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }
  fs.writeFileSync(filePath, buf);
}

function processVoiceSamples(samples, srcRate, { pitchMult = 1.0, warmthBoost = 0.0, highBoost = 0.0, reverbMix = 0.0 }) {
  const targetRate = 16000;

  // 1. Trim leading/trailing silence
  const thresh = 0.012;
  let start = 0;
  while (start < samples.length && Math.abs(samples[start]) < thresh) start++;
  let end = samples.length - 1;
  while (end > start && Math.abs(samples[end]) < thresh) end--;
  start = Math.max(0, start - Math.floor(srcRate * 0.02));
  end = Math.min(samples.length - 1, end + Math.floor(srcRate * 0.07));
  const trimmed = samples.subarray(start, end + 1);

  // 2. Pitch/timbre resampling to 16kHz mono
  const step = (srcRate / targetRate) * pitchMult;
  const tailPad = reverbMix > 0.05 ? Math.floor(targetRate * 0.22) : 0;
  const coreLen = Math.max(800, Math.floor(trimmed.length / step));
  const out = new Float32Array(coreLen + tailPad);
  for (let i = 0; i < coreLen; i++) {
    const idx = i * step;
    const i0 = Math.floor(idx);
    const i1 = Math.min(trimmed.length - 1, i0 + 1);
    const frac = idx - i0;
    out[i] = trimmed[i0] * (1 - frac) + trimmed[i1] * frac;
  }

  // 3. Tone sculpting: chest bass warmth (Bram / Narrator) & bright airy presence (Lyra / Kael)
  let lp = 0;
  let prev = 0;
  for (let i = 0; i < out.length; i++) {
    const x = out[i];
    lp += 0.13 * (x - lp);
    const hp = x - prev;
    prev = x;
    out[i] = x + lp * warmthBoost + hp * highBoost;
  }

  // 4. Subtle acoustic reflection tail (ocean air for Sera, mythic hall for Intro Narrator)
  if (reverbMix > 0.01) {
    const d1 = Math.floor(targetRate * 0.037);
    const d2 = Math.floor(targetRate * 0.073);
    const wet = new Float32Array(out.length);
    for (let i = 0; i < out.length; i++) {
      let r = 0;
      if (i >= d1) r += out[i - d1] * 0.58;
      if (i >= d2) r += out[i - d2] * 0.36;
      wet[i] = out[i] + r * reverbMix;
    }
    out.set(wet);
  }

  // 5. Peak normalize to -1.1 dBFS + click-free fade-in/out
  let peak = 0.001;
  for (let i = 0; i < out.length; i++) {
    const a = Math.abs(out[i]);
    if (a > peak) peak = a;
  }
  const gain = 0.88 / peak;
  const fadeSamples = Math.min(200, Math.floor(out.length * 0.06));
  for (let i = 0; i < out.length; i++) {
    let env = 1.0;
    if (i < fadeSamples) env = i / fadeSamples;
    else if (i > out.length - fadeSamples) env = (out.length - i) / fadeSamples;
    out[i] = Math.tanh(out[i] * gain * 1.05) * env;
  }

  return { out, sampleRate: targetRate };
}

let totalKb = 0;
for (const clip of CLIPS) {
  const tmpWav = path.join(os.tmpdir(), `sc_raw_${clip.id}.wav`);
  const info = synthesizeRawWav(clip, tmpWav);
  const { samples, sampleRate } = readPcmWav(tmpWav);
  const processed = processVoiceSamples(samples, sampleRate, clip);
  const outFile = path.join(OUT_DIR, clip.file);
  writeMono16Wav(outFile, processed.out, processed.sampleRate);
  try {
    fs.unlinkSync(tmpWav);
  } catch {
    // ignore cleanup error
  }
  const kb = fs.statSync(outFile).size / 1024;
  totalKb += kb;
  console.log(`✅ ${clip.file} (${kb.toFixed(1)} KB, ${(processed.out.length / processed.sampleRate).toFixed(2)}s) [${info}]`);
}
console.log(`\nALL ${CLIPS.length} DISTINCT VOICE CLIPS GENERATED (${totalKb.toFixed(1)} KB total)`);
