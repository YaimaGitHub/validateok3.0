// Genera las copias offline (MP3) de las pistas sintetizadas en lib/hacker-audio.ts.
// Uso: node scripts/generate-audio.mjs   (requiere ffmpeg con libmp3lame)
import { execFileSync } from "node:child_process"
import { mkdirSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"

const SR = 44100
const BARS_REPEAT = 2
const TAIL_SECONDS = 2.2

const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12)

const DARK_PROGRESSION = [
  { bass: 38, chord: [50, 53, 57] },
  { bass: 38, chord: [50, 53, 57] },
  { bass: 34, chord: [46, 50, 53] },
  { bass: 34, chord: [46, 50, 53] },
  { bass: 31, chord: [43, 46, 50] },
  { bass: 31, chord: [43, 46, 50] },
  { bass: 33, chord: [45, 49, 52] },
  { bass: 33, chord: [45, 49, 52] },
]

const NEON_PROGRESSION = [
  { bass: 40, chord: [52, 55, 59] },
  { bass: 40, chord: [52, 55, 59] },
  { bass: 36, chord: [48, 52, 55] },
  { bass: 36, chord: [48, 52, 55] },
  { bass: 31, chord: [43, 47, 50] },
  { bass: 31, chord: [43, 47, 50] },
  { bass: 38, chord: [50, 54, 57] },
  { bass: 38, chord: [50, 54, 57] },
]

const TRACKS = [
  {
    id: "protocolo-oscuro",
    title: "Protocolo Oscuro",
    bpm: 100,
    bars: DARK_PROGRESSION,
    arpPattern: [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 2, 1, 3, 2],
    kick: [0, 4, 8, 12],
    snare: [4, 12],
    hat: [0, 2, 4, 6, 8, 10, 12, 14],
    openHat: [2, 6, 10, 14],
    bassSteps: [0, 2, 3, 6, 8, 10, 11, 14],
    padCutoff: 820,
    arpCutoff: 2400,
  },
  {
    id: "pulso-neon",
    title: "Pulso Neón",
    bpm: 114,
    bars: NEON_PROGRESSION,
    arpPattern: [0, 2, 1, 3, 2, 0, 1, 2, 0, 2, 3, 1, 2, 0, 3, 2],
    kick: [0, 4, 8, 12, 14],
    snare: [4, 12],
    hat: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    openHat: [2, 6, 10, 14],
    bassSteps: [0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14],
    padCutoff: 920,
    arpCutoff: 2800,
  },
]

function createBus(seconds) {
  const size = Math.ceil(seconds * SR)
  return { l: new Float64Array(size), r: new Float64Array(size), size }
}

function addVoice(bus, startSec, durSec, pan, fn) {
  const start = Math.max(0, Math.round(startSec * SR))
  const end = Math.min(bus.size, start + Math.round(durSec * SR))
  const angle = ((pan + 1) * Math.PI) / 4
  const gl = Math.cos(angle)
  const gr = Math.sin(angle)
  for (let i = start; i < end; i++) {
    const t = (i - start) / SR
    const s = fn(t, startSec + t)
    bus.l[i] += s * gl
    bus.r[i] += s * gr
  }
}

function addKick(bus, time, vel = 1) {
  let phase = 0
  addVoice(bus, time, 0.46, 0, (t) => {
    const f = 46 + (168 - 46) * Math.exp(-t * 28)
    phase += (2 * Math.PI * f) / SR
    const env = Math.min(1, t / 0.004) * Math.exp(-t * 8.5)
    const click = t < 0.02 ? (Math.random() * 2 - 1) * 0.1 * Math.exp(-t * 160) : 0
    return Math.sin(phase) * env * 0.92 * vel + click * vel
  })
}

function addSnare(bus, time, vel = 0.8) {
  let lp = 0
  addVoice(bus, time, 0.24, 0, (t) => {
    const n = Math.random() * 2 - 1
    lp += 0.14 * (n - lp)
    const body = (n - lp) * Math.exp(-t * 21) * 0.36
    const tone = Math.sin(2 * Math.PI * (140 + 50 * Math.exp(-t * 30)) * t) * Math.exp(-t * 28) * 0.13
    return (body + tone) * vel
  })
}

function addHat(bus, time, open, vel) {
  let lp = 0
  const dur = open ? 0.24 : 0.06
  addVoice(bus, time, dur, 0, (t) => {
    const n = Math.random() * 2 - 1
    lp += 0.4 * (n - lp)
    const high = n - lp
    const env = Math.min(1, t / 0.003) * Math.exp(-t / (open ? 0.075 : 0.017))
    return high * env * (open ? 0.13 : 0.085) * vel
  })
}

function addBass(bus, time, freq, dur, vel) {
  let phase = 0
  let lp1 = 0
  let lp2 = 0
  addVoice(bus, time, dur + 0.02, 0, (t) => {
    phase += freq / SR
    const saw = 2 * (phase - Math.floor(phase)) - 1
    const sub = Math.sin(2 * Math.PI * phase)
    const cutoff = 150 + 470 * Math.exp(-t * 14)
    const a = 1 - Math.exp((-2 * Math.PI * cutoff) / SR)
    lp1 += a * (saw * 0.55 - lp1)
    lp2 += a * (lp1 - lp2)
    const attack = Math.min(1, t / 0.012)
    const release = Math.max(0, 1 - Math.max(0, t - (dur - 0.05)) / 0.05)
    const env = attack * release * Math.exp(-t * 1.4)
    return (lp2 + sub * 0.6) * env * 0.33 * vel
  })
}

function addArpTone(bus, time, freq, vel, cutoff, bpm) {
  let phase = 0
  let lp = 0
  const beatDur = 60 / bpm
  addVoice(bus, time, 0.34, 0, (t, absTime) => {
    phase += freq / SR
    const saw = 2 * (phase - Math.floor(phase)) - 1
    const shimmer = Math.sin(2 * Math.PI * phase * 2) * 0.16
    const fc = Math.max(420, cutoff * (1.35 * Math.exp(-t * 9) + 0.42))
    const a = 1 - Math.exp((-2 * Math.PI * fc) / SR)
    lp += a * (saw + shimmer - lp)
    const env = Math.min(1, t / 0.005) * Math.exp(-t * 10.5)
    const beatPhase = (absTime % beatDur) / beatDur
    const duck = 1 - 0.36 * Math.exp((-beatPhase * beatDur) / 0.11)
    return lp * env * 0.075 * vel * duck
  })
}

function addArp(bus, time, freq, vel, cutoff, bpm, delayTime) {
  addArpTone(bus, time, freq, vel, cutoff, bpm)
  addArpTone(bus, time + delayTime, freq, vel * 0.34, cutoff * 0.8, bpm)
  addArpTone(bus, time + delayTime * 2, freq, vel * 0.14, cutoff * 0.65, bpm)
}

function addPad(bus, time, chord, dur, cutoff, bpm) {
  const beatDur = 60 / bpm
  for (const midi of chord) {
    for (const detune of [-7, 7]) {
      const freq = hz(midi) * Math.pow(2, detune / 1200)
      let phase = Math.random()
      let lp = 0
      addVoice(bus, time, dur, (Math.random() - 0.5) * 0.5, (t, absTime) => {
        phase += freq / SR
        const saw = 2 * (phase - Math.floor(phase)) - 1
        const a = 1 - Math.exp((-2 * Math.PI * cutoff) / SR)
        lp += a * (saw - lp)
        const attack = Math.min(1, t / 0.55)
        const release = Math.max(0, 1 - Math.max(0, t - (dur - 0.9)) / 0.9)
        const beatPhase = (absTime % beatDur) / beatDur
        const duck = 1 - 0.4 * Math.exp((-beatPhase * beatDur) / 0.11)
        return lp * attack * release * 0.055 * duck
      })
    }
  }
}

function renderTrack(track) {
  const stepDur = 60 / track.bpm / 4
  const barDur = stepDur * 16
  const totalBars = track.bars.length * BARS_REPEAT
  const totalSeconds = totalBars * barDur + TAIL_SECONDS
  const bus = createBus(totalSeconds)
  const delayTime = stepDur * 3

  for (let barNumber = 0; barNumber < totalBars; barNumber++) {
    const bar = track.bars[barNumber % track.bars.length]
    const barStart = barNumber * barDur

    addPad(bus, barStart, bar.chord, barDur * 1.04, track.padCutoff, track.bpm)

    for (let position = 0; position < 16; position++) {
      const time = barStart + position * stepDur

      if (track.kick.includes(position)) addKick(bus, time, position === 0 ? 1 : 0.9)
      if (track.snare.includes(position)) addSnare(bus, time, 0.78)
      if (barNumber % track.bars.length === track.bars.length - 1 && position >= 12) {
        addSnare(bus, time, 0.3 + (position - 12) * 0.12)
      }

      if (track.openHat.includes(position)) {
        addHat(bus, time, true, position % 4 === 2 ? 0.72 : 0.5)
      } else if (track.hat.includes(position)) {
        addHat(bus, time, false, position % 2 === 0 ? 0.5 : 0.32)
      }

      if (track.bassSteps.includes(position)) {
        const octave = position === 14 ? 12 : 0
        addBass(
          bus,
          time,
          hz(bar.bass + octave),
          stepDur * 1.7,
          position === 0 ? 1 : 0.82
        )
      }

      const voicing = [bar.chord[0] + 12, bar.chord[1] + 12, bar.chord[2] + 12, bar.chord[0] + 24]
      const noteIndex = track.arpPattern[position % track.arpPattern.length] ?? 0
      const accent = position % 4 === 0
      addArp(
        bus,
        time,
        hz(voicing[noteIndex % voicing.length]),
        accent ? 0.95 : 0.62,
        track.arpCutoff,
        track.bpm,
        delayTime
      )
    }
  }

  // Mezcla, saturación suave y normalización.
  const outL = new Float64Array(bus.size)
  const outR = new Float64Array(bus.size)
  let peak = 0
  for (let i = 0; i < bus.size; i++) {
    const l = Math.tanh(bus.l[i] * 1.15)
    const r = Math.tanh(bus.r[i] * 1.15)
    outL[i] = l
    outR[i] = r
    peak = Math.max(peak, Math.abs(l), Math.abs(r))
  }
  const scale = peak > 0 ? 0.9 / peak : 1
  const fadeIn = Math.round(0.03 * SR)
  const fadeOut = Math.round(Math.min(TAIL_SECONDS, 1.8) * SR)
  for (let i = 0; i < bus.size; i++) {
    let gain = scale
    if (i < fadeIn) gain *= i / fadeIn
    if (i > bus.size - fadeOut) gain *= (bus.size - i) / fadeOut
    outL[i] *= gain
    outR[i] *= gain
  }

  return { left: outL, right: outR, seconds: totalSeconds }
}

function writeWav(path, left, right) {
  const frames = left.length
  const dataSize = frames * 4
  const buffer = Buffer.alloc(44 + dataSize)
  buffer.write("RIFF", 0)
  buffer.writeUInt32LE(36 + dataSize, 4)
  buffer.write("WAVE", 8)
  buffer.write("fmt ", 12)
  buffer.writeUInt32LE(16, 16)
  buffer.writeUInt16LE(1, 20)
  buffer.writeUInt16LE(2, 22)
  buffer.writeUInt32LE(SR, 24)
  buffer.writeUInt32LE(SR * 4, 28)
  buffer.writeUInt16LE(4, 32)
  buffer.writeUInt16LE(16, 34)
  buffer.write("data", 36)
  buffer.writeUInt32LE(dataSize, 40)
  let offset = 44
  for (let i = 0; i < frames; i++) {
    const l = Math.max(-1, Math.min(1, left[i]))
    const r = Math.max(-1, Math.min(1, right[i]))
    buffer.writeInt16LE(Math.round(l * 32767), offset)
    buffer.writeInt16LE(Math.round(r * 32767), offset + 2)
    offset += 4
  }
  writeFileSync(path, buffer)
}

const outDir = join(process.cwd(), "public", "audio")
mkdirSync(outDir, { recursive: true })

for (const track of TRACKS) {
  const started = Date.now()
  const { left, right, seconds } = renderTrack(track)
  const wavPath = join(outDir, `${track.id}.wav`)
  const mp3Path = join(outDir, `${track.id}.mp3`)
  writeWav(wavPath, left, right)
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-loglevel",
      "error",
      "-i",
      wavPath,
      "-map_metadata",
      "-1",
      "-codec:a",
      "libmp3lame",
      "-b:a",
      "192k",
      "-ar",
      String(SR),
      "-ac",
      "2",
      "-id3v2_version",
      "3",
      "-metadata",
      `title=${track.title}`,
      "-metadata",
      "artist=UPLINK",
      "-metadata",
      "album=Música de fondo UPLINK",
      "-metadata",
      "genre=Synthwave",
      "-metadata",
      "comment=Composición original del Sistema de Licencias UPLINK",
      mp3Path,
    ],
    { stdio: "inherit" }
  )
  rmSync(wavPath)
  console.log(`${track.id}.mp3 listo (${seconds.toFixed(1)} s) en ${Date.now() - started} ms`)
}
