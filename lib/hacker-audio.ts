const STEP_SECONDS = 60 / 76 / 2
const STEPS_PER_BAR = 8
const LOOKAHEAD_SECONDS = 2.4
const SCHEDULER_MS = 200
const FADE_IN_SECONDS = 1.6
const FADE_OUT_SECONDS = 0.7

interface Bar {
  bass: number
  chord: [number, number, number]
}

// La menor: Am · F · C · G, en frecuencias graves y medias.
const PROGRESSION: Bar[] = [
  { bass: 55, chord: [220, 261.63, 329.63] },
  { bass: 43.65, chord: [174.61, 220, 261.63] },
  { bass: 65.41, chord: [261.63, 329.63, 392] },
  { bass: 49, chord: [196, 246.94, 293.66] },
]

const ARP_PATTERN = [0, 1, 2, 1, 2, 0, 1, 2] as const

export interface HackerAmbience {
  start: () => Promise<void>
  stop: () => void
}

interface ToneOptions {
  frequency: number
  type: OscillatorType
  start: number
  duration: number
  peak: number
  attack: number
  release: number
  detune?: number
  cutoff?: number
  q?: number
}

function playTone(context: AudioContext, destination: AudioNode, tone: ToneOptions) {
  const { frequency, type, start, duration, peak, attack, release } = tone
  const oscillator = context.createOscillator()
  oscillator.type = type
  oscillator.frequency.setValueAtTime(frequency, start)
  if (tone.detune) oscillator.detune.setValueAtTime(tone.detune, start)

  const filter = context.createBiquadFilter()
  filter.type = "lowpass"
  filter.frequency.setValueAtTime(tone.cutoff ?? 1200, start)
  filter.Q.value = tone.q ?? 0.7

  const gain = context.createGain()
  const sustainEnd = Math.max(start + attack + 0.02, start + duration - release)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.linearRampToValueAtTime(peak, start + attack)
  gain.gain.setValueAtTime(peak, sustainEnd)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)

  oscillator.connect(filter)
  filter.connect(gain)
  gain.connect(destination)
  oscillator.start(start)
  oscillator.stop(start + duration + 0.05)
}

function playPluck(
  context: AudioContext,
  destination: AudioNode,
  send: AudioNode,
  frequency: number,
  start: number,
  accent: boolean
) {
  const oscillator = context.createOscillator()
  oscillator.type = "triangle"
  oscillator.frequency.setValueAtTime(frequency, start)

  const filter = context.createBiquadFilter()
  filter.type = "lowpass"
  filter.frequency.setValueAtTime(2200, start)
  filter.frequency.exponentialRampToValueAtTime(780, start + 0.42)
  filter.Q.value = 0.9

  const gain = context.createGain()
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.linearRampToValueAtTime(accent ? 0.055 : 0.038, start + 0.014)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.48)

  oscillator.connect(filter)
  filter.connect(gain)
  gain.connect(destination)
  gain.connect(send)
  oscillator.start(start)
  oscillator.stop(start + 0.52)
}

/**
 * Ambiente synthwave discreto sintetizado con Web Audio: pad lento, subgraves,
 * arpegio con eco y un leve ruido de canal. Sin archivos de audio externos.
 */
export function createHackerAmbience(): HackerAmbience {
  let context: AudioContext | null = null
  let master: GainNode | null = null
  let send: GainNode | null = null
  let timer: number | null = null
  let nextStepTime = 0
  let step = 0

  const padBar = (ctx: AudioContext, dest: AudioNode, bar: Bar, start: number, length: number) => {
    for (const frequency of bar.chord) {
      playTone(ctx, dest, {
        frequency,
        type: "triangle",
        start,
        duration: length * 1.02,
        peak: 0.05,
        attack: 1.2,
        release: 1.5,
        detune: -5,
        cutoff: 760,
        q: 0.6,
      })
      playTone(ctx, dest, {
        frequency,
        type: "sawtooth",
        start,
        duration: length * 1.02,
        peak: 0.011,
        attack: 1.4,
        release: 1.7,
        detune: 6,
        cutoff: 520,
        q: 0.8,
      })
    }
  }

  const scheduleStep = (ctx: AudioContext, dest: AudioNode, time: number) => {
    const sendNode = send
    if (!sendNode) return
    const barIndex = Math.floor(step / STEPS_PER_BAR) % PROGRESSION.length
    const position = step % STEPS_PER_BAR
    const bar = PROGRESSION[barIndex]

    if (position === 0) padBar(ctx, dest, bar, time, STEP_SECONDS * STEPS_PER_BAR)
    if (position === 0 || position === 4) {
      playTone(ctx, dest, {
        frequency: bar.bass,
        type: "sine",
        start: time,
        duration: STEP_SECONDS * 3.6,
        peak: 0.15,
        attack: 0.05,
        release: 0.6,
        cutoff: 170,
        q: 0.5,
      })
      playTone(ctx, dest, {
        frequency: bar.bass * 2,
        type: "triangle",
        start: time,
        duration: STEP_SECONDS * 2.4,
        peak: 0.03,
        attack: 0.03,
        release: 0.45,
        cutoff: 280,
        q: 0.5,
      })
    }

    const noteFrequency = bar.chord[ARP_PATTERN[position]] * 2
    playPluck(ctx, dest, sendNode, noteFrequency, time, position === 0 || position === 4)
    if (position === 6 && barIndex % 2 === 1) {
      playPluck(ctx, dest, sendNode, bar.chord[0] * 4, time, false)
    }
    step += 1
  }

  const start = async () => {
    if (context) return
    if (typeof window === "undefined" || typeof AudioContext === "undefined") {
      throw new Error("Web Audio no está disponible en este navegador")
    }

    const ctx = new AudioContext()
    try {
      if (ctx.state === "suspended") await ctx.resume()
    } catch (error) {
      void ctx.close().catch(() => {})
      throw error
    }

    const mood = ctx.createGain()
    const compressor = ctx.createDynamicsCompressor()
    compressor.threshold.value = -20
    compressor.knee.value = 24
    compressor.ratio.value = 3
    compressor.attack.value = 0.02
    compressor.release.value = 0.4
    mood.connect(compressor)
    compressor.connect(ctx.destination)

    const delay = ctx.createDelay(1)
    delay.delayTime.value = STEP_SECONDS * 1.5
    const delayFilter = ctx.createBiquadFilter()
    delayFilter.type = "lowpass"
    delayFilter.frequency.value = 1500
    const feedback = ctx.createGain()
    feedback.gain.value = 0.28
    const wet = ctx.createGain()
    wet.gain.value = 0.4
    const sendNode = ctx.createGain()
    sendNode.gain.value = 0.55
    sendNode.connect(delay)
    delay.connect(delayFilter)
    delayFilter.connect(feedback)
    feedback.connect(delay)
    delay.connect(wet)
    wet.connect(mood)

    // Aire de canal: ruido filtrado muy tenue con una oscilación lenta.
    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const noiseData = noiseBuffer.getChannelData(0)
    for (let i = 0; i < noiseData.length; i++) {
      noiseData[i] = (Math.random() * 2 - 1) * 0.4
    }
    const noise = ctx.createBufferSource()
    noise.buffer = noiseBuffer
    noise.loop = true
    const noiseFilter = ctx.createBiquadFilter()
    noiseFilter.type = "bandpass"
    noiseFilter.frequency.value = 780
    noiseFilter.Q.value = 0.5
    const noiseGain = ctx.createGain()
    noiseGain.gain.value = 0.012
    noise.connect(noiseFilter)
    noiseFilter.connect(noiseGain)
    noiseGain.connect(mood)
    noise.start()

    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.06
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = 0.006
    lfo.connect(lfoGain)
    lfoGain.connect(noiseGain.gain)
    lfo.start()

    const now = ctx.currentTime
    mood.gain.setValueAtTime(0.0001, now)
    mood.gain.linearRampToValueAtTime(0.85, now + FADE_IN_SECONDS)

    context = ctx
    master = mood
    send = sendNode
    step = 0
    nextStepTime = now + 0.2

    const tick = () => {
      if (!context || !master) return
      while (nextStepTime < context.currentTime + LOOKAHEAD_SECONDS) {
        scheduleStep(context, master, nextStepTime)
        nextStepTime += STEP_SECONDS
      }
    }

    tick()
    timer = window.setInterval(tick, SCHEDULER_MS)
  }

  const stop = () => {
    if (!context) return
    const ctx = context
    const currentMaster = master
    if (timer !== null) {
      window.clearInterval(timer)
      timer = null
    }
    context = null
    master = null
    send = null

    if (currentMaster) {
      const now = ctx.currentTime
      currentMaster.gain.cancelScheduledValues(now)
      currentMaster.gain.setTargetAtTime(0.0001, now, FADE_OUT_SECONDS / 3)
    }
    window.setTimeout(() => {
      void ctx.close().catch(() => {})
    }, (FADE_OUT_SECONDS + 0.6) * 1000)
  }

  return { start, stop }
}
