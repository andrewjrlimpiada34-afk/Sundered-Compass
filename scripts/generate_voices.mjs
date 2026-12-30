/**
 * Offline Spoken Hero Voice Callout Generator for The Sundered Compass (v1.2.0).
 * Uses installed Windows OneCore / SAPI TTS voices + pure-Node DSP pitch/tempo
 * sculpting, silence trimming, peak normalization & 16kHz mono WAV encoding so
 * all 4 Wayfarers speak their abilities out loud with distinct character voices
 * 100% offline across Android APK, Windows PC, and GitHub Pages WebGL2 demo!
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'public', 'assets', 'audio', 'voices');
fs.mkdirSync(OUT_DIR, { recursive: true });

const VOICES = [
  {
    id: 'scout',
    file: 'kael_tempest_dash.wav',
    text: 'Tempest Dash!',
    preferVoices: ['George', 'David', 'Mark', 'Hazel'],
    rate: 1,
    pitchMult: 1.12, // Crisp agile young male scout
    warmthBoost: 0.0,
  },
  {
    id: 'tinker',
    file: 'bram_arc_coil.wav',
    text: 'Arc Coil!',
    preferVoices: ['George', 'David', 'Mark', 'Hazel'],
    rate: -1,
    pitchMult: 0.80, // Deep gruff mustachioed hunter baritone
    warmthBoost: 0.28,
  },
  {
    id: 'mariner',
    file: 'sera_riptide_surge.wav',
    text: 'Riptide Surge!',
    preferVoices: ['Zira', 'Susan', 'Hazel'],
    rate: 1,
    pitchMult: 1.05, // Confident bright female tide-mariner
    warmthBoost: 0.05,
  },
  {
    id: 'naturalist',
    file: 'lyra_bramble_snare.wav',
    text: 'Bramble Snare!',
    preferVoices: ['Hazel', 'Susan', 'Zira'],
    rate: 0,
    pitchMult: 1.14, // Warm melodic bright female naturalist
    warmthBoost: 0.08,
  },
];

function synthesizeRawWav(text, preferVoices, rate, outWavPath) {
  const preferList = preferVoices.map((v) => `'${v}'`).join(',');
  // Try WinRT OneCore voices first (accesses Microsoft George male + Hazel + Susan!), fallback to System.Speech
  const psScript = `
$ErrorActionPreference = 'Stop'
$outPath = '${outWavPath.replace(/'/g, "''")}'
$text = '${text.replace(/'/g, "''")}'
$prefs = @(${preferList})
$done = $false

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
  Write-Host ("WINRT_VOICE:" + $synth.Voice.DisplayName)
  $done = $true
} catch {
  Write-Host ("WINRT_FALLBACK:" + $_.Exception.Message)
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
  Write-Host ("SAPI_VOICE:" + $sp.Voice.Name)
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
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // Mono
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

function processVoiceSamples(samples, srcRate, { pitchMult = 1.0, warmthBoost = 0.0 }) {
  const targetRate = 16000;

  // 1. Trim leading/trailing silence
  const thresh = 0.015;
  let start = 0;
  while (start < samples.length && Math.abs(samples[start]) < thresh) start++;
  let end = samples.length - 1;
  while (end > start && Math.abs(samples[end]) < thresh) end--;
  start = Math.max(0, start - Math.floor(srcRate * 0.025));
  end = Math.min(samples.length - 1, end + Math.floor(srcRate * 0.06));
  const trimmed = samples.subarray(start, end + 1);

  // 2. Clean pitch/tempo resampling to 16kHz mono
  const step = (srcRate / targetRate) * pitchMult;
  const outLen = Math.max(800, Math.floor(trimmed.length / step));
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const idx = i * step;
    const i0 = Math.floor(idx);
    const i1 = Math.min(trimmed.length - 1, i0 + 1);
    const frac = idx - i0;
    out[i] = trimmed[i0] * (1 - frac) + trimmed[i1] * frac;
  }

  // 3. Optional warm chest low-shelf / subtle presence punch (great for Bram hunter baritone!)
  if (warmthBoost > 0) {
    let lp = 0;
    const alpha = 0.14;
    for (let i = 0; i < out.length; i++) {
      lp += alpha * (out[i] - lp);
      out[i] = out[i] + lp * warmthBoost;
    }
  }

  // 4. Peak normalize to -1.2 dBFS + 10ms click-free fade-in/out
  let peak = 0.001;
  for (let i = 0; i < out.length; i++) {
    const a = Math.abs(out[i]);
    if (a > peak) peak = a;
  }
  const gain = 0.87 / peak;
  const fadeSamples = Math.min(180, Math.floor(out.length * 0.08));
  for (let i = 0; i < out.length; i++) {
    let env = 1.0;
    if (i < fadeSamples) env = i / fadeSamples;
    else if (i > out.length - fadeSamples) env = (out.length - i) / fadeSamples;
    out[i] = Math.tanh(out[i] * gain * 1.06) * env;
  }

  return { out, sampleRate: targetRate };
}

for (const v of VOICES) {
  const tmpWav = path.join(os.tmpdir(), `sc_raw_${v.id}.wav`);
  const info = synthesizeRawWav(v.text, v.preferVoices, v.rate, tmpWav);
  const { samples, sampleRate } = readPcmWav(tmpWav);
  const processed = processVoiceSamples(samples, sampleRate, v);
  const outFile = path.join(OUT_DIR, v.file);
  writeMono16Wav(outFile, processed.out, processed.sampleRate);
  try {
    fs.unlinkSync(tmpWav);
  } catch {
    // ignore cleanup error
  }
  const sizeKb = (fs.statSync(outFile).size / 1024).toFixed(1);
  console.log(`✅ ${v.file} (${sizeKb} KB, ${(processed.out.length / processed.sampleRate).toFixed(2)}s) [${info}]`);
}
