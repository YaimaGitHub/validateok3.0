export type SynthTrackId = "protocolo-oscuro" | "pulso-neon"

export interface SynthTrack {
  id: SynthTrackId
  title: string
  description: string
  bpm: number
  /** Copia renderizada de la misma composición incluida en public/audio para uso offline y descarga. */
  file: string
  fileName: string
}

export const SYNTH_TRACKS: readonly SynthTrack[] = [
  {
    id: "protocolo-oscuro",
    title: "Protocolo Oscuro",
    description: "Cyber synthwave · 100 BPM",
    bpm: 100,
    file: "/audio/protocolo-oscuro.mp3",
    fileName: "uplink-protocolo-oscuro.mp3",
  },
  {
    id: "pulso-neon",
    title: "Pulso Neón",
    description: "Synthwave oscuro · 114 BPM",
    bpm: 114,
    file: "/audio/pulso-neon.mp3",
    fileName: "uplink-pulso-neon.mp3",
  },
] as const

export const DEFAULT_TRACK_ID: SynthTrackId = "protocolo-oscuro"

export function isSynthTrackId(value: unknown): value is SynthTrackId {
  return typeof value === "string" && SYNTH_TRACKS.some((track) => track.id === value)
}

interface ChordBar {
  bass: number
  chord: [number, number, number]
}

interface TrackScore {
  bpm: number
  bars: ChordBar[]
  arpPattern: number[]
  kick: number[]
  snare: number[]
  hat: number[]
  openHat: number[]
  bassSteps: number[]
  padCutoff: number
  arpCutoff: number
}

const midiToHz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12)
const clampVolume = (value: number) => Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0.7))
const gainForVolume = (value: number) => 0.9 * Math.pow(clampVolume(value), 1.4)

// Re menor: Dm · Dm · Bb · Bb · Gm · Gm · A · A
const DARK_PROGRESSION: ChordBar[] = [
  { bass: 38, chord: [50, 53, 57] },
  { bass: 38, chord: [50, 53, 57] },
  { bass: 34, chord: [46, 50, 53] },
  { bass: 34, chord: [46, 50, 53] },
  { bass: 31, chord: [43, 46, 50] },
  { bass: 31, chord: [43, 46, 50] },
  { bass: 33, chord: [45, 49, 52] },
  { bass: 33, chord: [45, 49, 52] },
]

// Mi menor: Em · Em · C · C · G · G · D · D
const NEON_PROGRESSION: ChordBar[] = [
  { bass: 40, chord: [52, 55, 59] },
  { bass: 40, chord: [52, 55, 59] },
  { bass: 36, chord: [48, 52, 55] },
  { bass: 36, chord: [48, 52, 55] },
  { bass: 31, chord: [43, 47, 50] },
  { bass: 31, chord: [43, 47, 50] },
  { bass: 38, chord: [50, 54, 57] },
  { bass: 38, chord: [50, 54, 57] },
]

const SCORES: Record<SynthTrackId, TrackScore> = {
  "protocolo-oscuro": {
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
  "pulso-neon": {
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
}

interface MixGraph {
  ctx: AudioContext
  mix: GainNode
  pump: GainNode
  drumBus: GainNode
  bassBus: GainNode
  padFilter: BiquadFilterNode
  padBus: GainNode
  arpBus: GainNode
  delaySend: GainNode
  reverbSend: GainNode
  noise: AudioBuffer
}

function createNoiseBuffer(ctx: AudioContext) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  return buffer
}

function createImpulse(ctx: AudioContext, seconds = 2.4, decay = 2.8) {
  const length = Math.floor(ctx.sampleRate * seconds)
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel)
    for (let i = 0; i < length; i++) {
      const progress = i / length
      const attack = i < 240 ? i / 240 : 1
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - progress, decay) * attack
    }
  }
  return buffer
}

function createGraph(ctx: AudioContext, noise: AudioBuffer, score: TrackScore, destination: AudioNode): MixGraph {
  const mix = ctx.createGain()
  const compressor = ctx.createDynamicsCompressor()
  compressor.threshold.value = -18
  compressor.knee.value = 24
  compressor.ratio.value = 4
  compressor.attack.value = 0.006
  compressor.release.value = 0.24
  mix.connect(compressor)
  compressor.connect(destination)

  const pump = ctx.createGain()
  const drumBus = ctx.createGain()
  const bassBus = ctx.createGain()
  const arpBus = ctx.createGain()
  const padFilter = ctx.createBiquadFilter()
  padFilter.type = "lowpass"
  padFilter.frequency.value = score.padCutoff
  padFilter.Q.value = 0.7
  const padBus = ctx.createGain()
  padFilter.connect(padBus)
  padBus.connect(pump)
  arpBus.connect(pump)
  pump.connect(mix)
  drumBus.connect(mix)
  bassBus.connect(mix)

  const reverbSend = ctx.createGain()
  reverbSend.gain.value = 0.5
  const reverb = ctx.createConvolver()
  reverb.buffer = createImpulse(ctx)
  const reverbWet = ctx.createGain()
  reverbWet.gain.value = 0.24
  reverbSend.connect(reverb)
  reverb.connect(reverbWet)
  reverbWet.connect(mix)
  padBus.connect(reverbSend)

  const delaySend = ctx.createGain()
  delaySend.gain.value = 0.55
  const delay = ctx.createDelay(1)
  delay.delayTime.value = Math.min(0.95, (60 / score.bpm / 4) * 3)
  const delayFilter = ctx.createBiquadFilter()
  delayFilter.type = "lowpass"
  delayFilter.frequency.value = 2100
  const feedback = ctx.createGain()
  feedback.gain.value = 0.34
  const delayWet = ctx.createGain()
  delayWet.gain.value = 0.3
  delaySend.connect(delay)
  delay.connect(delayFilter)
  delayFilter.connect(feedback)
  feedback.connect(delay)
  delayFilter.connect(delayWet)
  delayWet.connect(mix)
  arpBus.connect(delaySend)
  arpBus.connect(reverbSend)

  return { ctx, mix, pump, drumBus, bassBus, padFilter, padBus, arpBus, delaySend, reverbSend, noise }
}

function scheduleKick(graph: MixGraph, time: number, velocity: number) {
  const { ctx } = graph
  const osc = ctx.createOscillator()
  osc.type = "sine"
  osc.frequency.setValueAtTime(168, time)
  osc.frequency.exponentialRampToValueAtTime(46, time + 0.12)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.linearRampToValueAtTime(0.92 * velocity, time + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.42)
  osc.connect(gain)
  gain.connect(graph.drumBus)
  osc.start(time)
  osc.stop(time + 0.46)

  const click = ctx.createBufferSource()
  click.buffer = graph.noise
  const clickFilter = ctx.createBiquadFilter()
  clickFilter.type = "highpass"
  clickFilter.frequency.value = 2200
  const clickGain = ctx.createGain()
  clickGain.gain.setValueAtTime(0.09 * velocity, time)
  clickGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.02)
  click.connect(clickFilter)
  clickFilter.connect(clickGain)
  clickGain.connect(graph.drumBus)
  click.start(time)
  click.stop(time + 0.03)
}

function scheduleSnare(graph: MixGraph, time: number, velocity: number) {
  const { ctx } = graph
  const noise = ctx.createBufferSource()
  noise.buffer = graph.noise
  noise.loop = true
  const band = ctx.createBiquadFilter()
  band.type = "bandpass"
  band.frequency.value = 1700
  band.Q.value = 0.8
  const high = ctx.createBiquadFilter()
  high.type = "highpass"
  high.frequency.value = 700
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.linearRampToValueAtTime(0.32 * velocity, time + 0.005)
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.2)
  noise.connect(band)
  band.connect(high)
  high.connect(gain)
  gain.connect(graph.drumBus)
  gain.connect(graph.reverbSend)
  noise.start(time)
  noise.stop(time + 0.24)

  const tone = ctx.createOscillator()
  tone.type = "triangle"
  tone.frequency.setValueAtTime(190, time)
  tone.frequency.exponentialRampToValueAtTime(140, time + 0.08)
  const toneGain = ctx.createGain()
  toneGain.gain.setValueAtTime(0.0001, time)
  toneGain.gain.linearRampToValueAtTime(0.11 * velocity, time + 0.005)
  toneGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.1)
  tone.connect(toneGain)
  toneGain.connect(graph.drumBus)
  tone.start(time)
  tone.stop(time + 0.12)
}

function scheduleHat(graph: MixGraph, time: number, open: boolean, velocity: number) {
  const { ctx } = graph
  const src = ctx.createBufferSource()
  src.buffer = graph.noise
  src.loop = true
  const filter = ctx.createBiquadFilter()
  filter.type = "highpass"
  filter.frequency.value = open ? 6200 : 7600
  const gain = ctx.createGain()
  const peak = (open ? 0.1 : 0.06) * velocity
  const duration = open ? 0.22 : 0.055
  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.linearRampToValueAtTime(peak, time + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.0001, time + duration)
  src.connect(filter)
  filter.connect(gain)
  gain.connect(graph.drumBus)
  src.start(time)
  src.stop(time + duration + 0.03)
}

function scheduleBass(graph: MixGraph, time: number, frequency: number, duration: number, velocity: number) {
  const { ctx } = graph
  const saw = ctx.createOscillator()
  saw.type = "sawtooth"
  saw.frequency.setValueAtTime(frequency, time)
  const sawGain = ctx.createGain()
  sawGain.gain.value = 0.55
  const sub = ctx.createOscillator()
  sub.type = "sine"
  sub.frequency.setValueAtTime(frequency, time)
  const subGain = ctx.createGain()
  subGain.gain.value = 0.7

  const filter = ctx.createBiquadFilter()
  filter.type = "lowpass"
  filter.Q.value = 4
  filter.frequency.setValueAtTime(170, time)
  filter.frequency.exponentialRampToValueAtTime(620, time + 0.04)
  filter.frequency.exponentialRampToValueAtTime(150, time + duration)

  const gain = ctx.createGain()
  const peak = 0.2 * velocity
  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.linearRampToValueAtTime(peak, time + 0.012)
  gain.gain.setValueAtTime(peak * 0.85, time + Math.max(0.02, duration - 0.05))
  gain.gain.exponentialRampToValueAtTime(0.0001, time + duration)

  saw.connect(sawGain)
  sub.connect(subGain)
  sawGain.connect(filter)
  subGain.connect(filter)
  filter.connect(gain)
  gain.connect(graph.bassBus)
  saw.start(time)
  sub.start(time)
  saw.stop(time + duration + 0.02)
  sub.stop(time + duration + 0.02)
}

function schedulePluck(graph: MixGraph, time: number, frequency: number, velocity: number, cutoff: number) {
  const { ctx } = graph
  const osc = ctx.createOscillator()
  osc.type = "sawtooth"
  osc.frequency.setValueAtTime(frequency, time)
  const shimmer = ctx.createOscillator()
  shimmer.type = "triangle"
  shimmer.frequency.setValueAtTime(frequency * 2, time)
  const shimmerGain = ctx.createGain()
  shimmerGain.gain.value = 0.16

  const filter = ctx.createBiquadFilter()
  filter.type = "lowpass"
  filter.Q.value = 2
  filter.frequency.setValueAtTime(cutoff * 1.4, time)
  filter.frequency.exponentialRampToValueAtTime(Math.max(420, cutoff * 0.42), time + 0.22)

  const gain = ctx.createGain()
  const peak = 0.075 * velocity
  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.linearRampToValueAtTime(peak, time + 0.005)
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.32)

  osc.connect(filter)
  shimmer.connect(shimmerGain)
  shimmerGain.connect(filter)
  filter.connect(gain)
  gain.connect(graph.arpBus)
  osc.start(time)
  shimmer.start(time)
  osc.stop(time + 0.36)
  shimmer.stop(time + 0.36)
}

function schedulePad(graph: MixGraph, bar: ChordBar, time: number, duration: number) {
  const { ctx } = graph
  for (const midi of bar.chord) {
    for (const detune of [-7, 7]) {
      const osc = ctx.createOscillator()
      osc.type = "sawtooth"
      osc.frequency.setValueAtTime(midiToHz(midi), time)
      osc.detune.setValueAtTime(detune, time)
      const gain = ctx.createGain()
      const peak = 0.02
      gain.gain.setValueAtTime(0.0001, time)
      gain.gain.linearRampToValueAtTime(peak, time + 0.55)
      gain.gain.setValueAtTime(peak, time + Math.max(0.6, duration - 0.9))
      gain.gain.exponentialRampToValueAtTime(0.0001, time + duration)
      osc.connect(gain)
      gain.connect(graph.padFilter)
      osc.start(time)
      osc.stop(time + duration + 0.05)
    }
  }
}

function scheduleStep(
  graph: MixGraph,
  score: TrackScore,
  barIndex: number,
  position: number,
  time: number,
  stepDur: number
) {
  const bar = score.bars[barIndex]

  if (position === 0) schedulePad(graph, bar, time, stepDur * 16 * 1.04)
  if (position % 4 === 0) {
    graph.pump.gain.setValueAtTime(0.58, time)
    graph.pump.gain.linearRampToValueAtTime(1, time + stepDur * 3.6)
  }

  if (score.kick.includes(position)) scheduleKick(graph, time, position === 0 ? 1 : 0.9)
  if (score.snare.includes(position)) scheduleSnare(graph, time, 0.78)
  if (barIndex === score.bars.length - 1 && position >= 12) {
    scheduleSnare(graph, time, 0.3 + (position - 12) * 0.12)
  }

  if (score.openHat.includes(position)) {
    scheduleHat(graph, time, true, position % 4 === 2 ? 0.72 : 0.5)
  } else if (score.hat.includes(position)) {
    scheduleHat(graph, time, false, position % 2 === 0 ? 0.5 : 0.32)
  }

  if (score.bassSteps.includes(position)) {
    const octave = position === 14 ? 12 : 0
    scheduleBass(graph, time, midiToHz(bar.bass + octave), stepDur * 1.7, position === 0 ? 1 : 0.82)
  }

  const voicing = [bar.chord[0] + 12, bar.chord[1] + 12, bar.chord[2] + 12, bar.chord[0] + 24]
  const noteIndex = score.arpPattern[position % score.arpPattern.length] ?? 0
  const accent = position % 4 === 0
  schedulePluck(
    graph,
    time,
    midiToHz(voicing[noteIndex % voicing.length]),
    accent ? 0.95 : 0.62,
    score.arpCutoff
  )
}

export interface HackerMusicEngine {
  start: (trackId: SynthTrackId) => Promise<void>
  stop: () => void
  setVolume: (volume: number) => void
}

/**
 * Motor de música original sintetizada en vivo con Web Audio: bajo con subgraves,
 * arpegio con delay, percusión electrónica, pad con reverb y bombeo sidechain.
 * Cada pista es una composición propia en estilo cyber/synthwave oscuro.
 */
export function createHackerMusicEngine(initialVolume = 0.7): HackerMusicEngine {
  let context: AudioContext | null = null
  let output: GainNode | null = null
  let timer: number | null = null
  let volume = clampVolume(initialVolume)

  const stop = () => {
    if (timer !== null) {
      window.clearInterval(timer)
      timer = null
    }
    if (!context) return
    const ctx = context
    const currentOutput = output
    context = null
    output = null
    if (currentOutput) {
      const now = ctx.currentTime
      currentOutput.gain.cancelScheduledValues(now)
      currentOutput.gain.setTargetAtTime(0.0001, now, 0.14)
    }
    window.setTimeout(() => {
      void ctx.close().catch(() => {})
    }, 560)
  }

  const start = async (trackId: SynthTrackId) => {
    stop()
    if (typeof window === "undefined" || typeof AudioContext === "undefined") {
      throw new Error("Web Audio no está disponible en este navegador")
    }

    const score = SCORES[trackId]
    const ctx = new AudioContext()
    try {
      if (ctx.state === "suspended") await ctx.resume()
    } catch (error) {
      void ctx.close().catch(() => {})
      throw error
    }

    const outputGain = ctx.createGain()
    outputGain.gain.setValueAtTime(0.0001, ctx.currentTime)
    outputGain.connect(ctx.destination)

    const noise = createNoiseBuffer(ctx)
    const graph = createGraph(ctx, noise, score, outputGain)
    const stepDur = 60 / score.bpm / 4
    let step = 0
    let nextStepTime = ctx.currentTime + 0.16

    const tick = () => {
      if (!context) return
      while (nextStepTime < context.currentTime + 0.24) {
        const position = step % 16
        const barIndex = Math.floor(step / 16) % score.bars.length
        scheduleStep(graph, score, barIndex, position, nextStepTime, stepDur)
        step += 1
        nextStepTime += stepDur
      }
    }

    context = ctx
    output = outputGain
    tick()
    timer = window.setInterval(tick, 40)

    outputGain.gain.cancelScheduledValues(ctx.currentTime)
    outputGain.gain.setValueAtTime(0.0001, ctx.currentTime)
    outputGain.gain.linearRampToValueAtTime(gainForVolume(volume), ctx.currentTime + 1.2)
  }

  const setVolume = (nextVolume: number) => {
    volume = clampVolume(nextVolume)
    if (!context || !output) return
    output.gain.setTargetAtTime(gainForVolume(volume), context.currentTime, 0.06)
  }

  return { start, stop, setVolume }
}
