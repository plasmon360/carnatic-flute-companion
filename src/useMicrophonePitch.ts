import { computed, inject, onUnmounted, ref, shallowRef, watch, type InjectionKey } from 'vue'
import { estimateToneHnr } from './toneAnalysis.ts'
import { createPitchTracker } from './pitchDetector.ts'

export type MicrophoneFrame = { frequency: number | null; timestamp: number; levelDbfs: number; hnr?:number|null; clipped?:boolean }
// App owns the single stream and analysis loop for the entire site.
export function createMicrophonePitch(onStart: () => void) {
  const state = ref<'idle' | 'requesting' | 'listening' | 'error'>('idle')
  const frequency = ref<number | null>(null)
  const message = ref('')
  const diagnostics = ref('')
  const stream = shallowRef<MediaStream | undefined>(undefined)
  const frame = shallowRef<MicrophoneFrame | null>(null)
  let diagnosticsUsers = 0
  let toneUsers = 0
  function requestToneAnalysis(){toneUsers++;return ()=>{toneUsers=Math.max(0,toneUsers-1)}}
  function requestDiagnostics() {
    diagnosticsUsers++
    return () => { diagnosticsUsers = Math.max(0, diagnosticsUsers - 1) }
  }
  let context: AudioContext | undefined
  let timer: ReturnType<typeof setInterval> | undefined
  let session = 0

  function shutdown(nextState: 'idle' | 'error' = 'idle', error = '') {
    session++
    if (timer !== undefined) clearInterval(timer)
    timer = undefined
    // Notify active exercises before releasing the stream so they can save and stop recording.
    message.value = error
    state.value = nextState
    stream.value?.getTracks().forEach(track => track.stop())
    stream.value = undefined
    if (context && context.state !== 'closed') void context.close().catch(() => {})
    context = undefined
    frequency.value = null
    frame.value = null
    diagnostics.value = ''
  }
  function stop() { shutdown() }
  async function start() {
    if (state.value === 'listening' || state.value === 'requesting') return
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext) {
      shutdown('error', 'The microphone requires a supported browser and a secure (HTTPS) or localhost page.')
      return
    }
    onStart()
    state.value = 'requesting'
    message.value = ''
    diagnostics.value = ''
    const id = ++session
    try {
      // Create and resume on the click so browser autoplay restrictions do not block analysis.
      const localContext = new AudioContext()
      context = localContext
      const resume = localContext.resume().catch(() => {})
      const localStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        video: false,
      })
      if (id !== session) {
        localStream.getTracks().forEach(track => track.stop())
        return
      }
      stream.value = localStream
      await resume
      if (id !== session) return
      if (localContext.state !== 'running') throw new Error('Audio unavailable')
      const source = localContext.createMediaStreamSource(localStream)
      const analyser = localContext.createAnalyser()
      analyser.fftSize = 8192
      analyser.smoothingTimeConstant = 0
      source.connect(analyser)
      // Never connect microphone audio to speakers.
      const samples = new Float32Array(analyser.fftSize)
      const spectrum = new Float32Array(analyser.frequencyBinCount)
      let recent: number[] = []
      const tracker=createPitchTracker()
      state.value = 'listening'
      for (const track of localStream.getAudioTracks()) {
        track.addEventListener('ended', () => {
          if (id !== session) return
          shutdown('error', 'Your microphone stopped. Use the microphone control in the header to reconnect.')
        }, { once: true })
      }
      timer = setInterval(() => {
        analyser.getFloatTimeDomainData(samples)
        const estimate = tracker.sample(samples, localContext.sampleRate, performance.now()/1000)
        // RMS level of the same microphone frame, excluding DC offset.
        let mean = 0
        let power = 0, samplePeak=0
        for (const value of samples) { mean += value; power += value * value; samplePeak=Math.max(samplePeak,Math.abs(value)) }
        mean /= samples.length
        const rms = Math.sqrt(Math.max(0, power / samples.length - mean * mean))
        const levelDbfs = Math.max(-90, 20 * Math.log10(Math.max(rms, 1e-9)))
        if (!estimate) {
          recent = []
          frequency.value = null
          frame.value = { frequency: null, timestamp: performance.now(), levelDbfs, ...(toneUsers?{hnr:null,clipped:samplePeak>=.99}:{}) }
          return
        }
        const last = recent.at(-1)
        if (last && Math.abs(1200 * Math.log2(estimate.frequency / last)) > 70) recent = []
        recent.push(estimate.frequency)
        if (recent.length > 3) recent.shift()
        const sorted = [...recent].sort((a, b) => a - b)
        frequency.value = sorted[Math.floor(sorted.length / 2)]
        frame.value = { frequency: estimate.frequency, timestamp: performance.now(), levelDbfs, ...(toneUsers?{hnr:estimateToneHnr(samples,localContext.sampleRate,estimate.frequency),clipped:samplePeak>=.99}:{}) }
        if (id !== session) return
        // Keep the last stable reading available after the note ends.
        if (diagnosticsUsers === 0 || recent.length < 3) return
        analyser.getFloatFrequencyData(spectrum)
        const step = localContext.sampleRate / analyser.fftSize
        const peaks: { frequency: number; db: number }[] = []
        for (let i = Math.max(1, Math.ceil(80 / step)); i < Math.min(spectrum.length - 1, Math.floor(5000 / step)); i++) {
          const db = spectrum[i]
          if (!Number.isFinite(db) || db <= spectrum[i - 1] || db < spectrum[i + 1]) continue
          const curvature = spectrum[i - 1] + spectrum[i + 1] - 2 * db
          const offset = curvature < 0 ? Math.max(-0.5, Math.min(0.5, (spectrum[i - 1] - spectrum[i + 1]) / (2 * curvature))) : 0
          peaks.push({ frequency: (i + offset) * step, db })
        }
        peaks.sort((a, b) => b.db - a.db)
        const peak = peaks[0]?.db ?? -Infinity
        const near = (hz: number) => {
          const bin = Math.round(hz / step)
          const db = Math.max(spectrum[bin - 1] ?? -Infinity, spectrum[bin] ?? -Infinity, spectrum[bin + 1] ?? -Infinity)
          return Number.isFinite(db) && Number.isFinite(peak) ? (db - peak).toFixed(1) + ' dB' : '—'
        }
        const settings = localStream.getAudioTracks()[0]?.getSettings()
        const setting = (v: boolean | undefined) => v === undefined ? 'unknown' : v ? 'on' : 'off'
        diagnostics.value = [
          `Displayed: ${frequency.value.toFixed(2)} Hz`,
          `Current estimate: ${estimate.frequency.toFixed(2)} Hz`,
          `Octave ambiguity: ${estimate.octaveAdjusted?'upper resonance retained':'no correction'}`,
          `Sample rate: ${localContext.sampleRate} Hz; window: ${analyser.fftSize} samples; input rate: ${settings?.sampleRate ?? 'unknown'} Hz`,
          `Microphone processing: noise suppression ${setting(settings?.noiseSuppression)}, echo cancellation ${setting(settings?.echoCancellation)}, auto gain ${setting(settings?.autoGainControl)}`,
          `Half-frequency (${(estimate.frequency / 2).toFixed(2)} Hz): ${near(estimate.frequency / 2)} relative to strongest peak`,
          'Strongest spectral peaks (relative to strongest):',
          ...peaks.slice(0, 8).map(p => `${p.frequency.toFixed(1)} Hz: ${(p.db - peak).toFixed(1)} dB`),
        ].join('\n')
      }, 100)
    } catch (error) {
      if (id !== session) return
      const name = typeof error === 'object' && error !== null && 'name' in error ? String(error.name) : ''
      shutdown('error', name === 'NotAllowedError' || name === 'SecurityError'
        ? 'Microphone permission was denied. Allow it in your browser and try again.'
        : name === 'NotFoundError'
          ? 'No microphone was found. Connect or enable one and try again.'
          : 'Could not start the microphone. Check its availability and try again.')
    }
  }
  return { state, frequency, message, diagnostics, start, stop, frame, stream, requestDiagnostics,requestToneAnalysis }
}

export const microphoneKey: InjectionKey<ReturnType<typeof createMicrophonePitch>> = Symbol('site-microphone')

/** Passive views show the shared pitch immediately, without owning the microphone. */
export function useSiteMicrophone(includeDiagnostics = false) {
  const mic = inject(microphoneKey)
  if (!mic) throw new Error('Missing site microphone provider')
  if (includeDiagnostics) onUnmounted(mic.requestDiagnostics())
  return mic
}

/** An exercise explicitly subscribes to measurements; ending it only detaches
 * the exercise. The header is the only control that stops the shared input. */
export function useMicrophonePitch(onStart: () => void, includeDiagnostics = false, onSample?: (frequency: number | null, timestamp: number, levelDbfs: number, frame?:MicrophoneFrame) => void, onListening?: (stream: MediaStream) => void) {
  const mic = useSiteMicrophone(includeDiagnostics)
  const state = ref<'idle' | 'requesting' | 'listening' | 'error'>('idle')
  const active = ref(false)
  const message = ref('')
  const frequency = computed(() => active.value && state.value === 'listening' ? mic.frequency.value : null)
  function sync() {
    if (!active.value) return
    const next = mic.state.value
    const previous = state.value
    message.value = mic.message.value
    if (next === 'idle' || next === 'error') active.value = false
    state.value = next
    if (next === 'listening' && previous !== 'listening' && mic.stream.value) onListening?.(mic.stream.value)
  }
  watch(mic.state, sync, { flush: 'sync' })
  watch(mic.frame, value => {
    if (value && active.value && state.value === 'listening') {
      onSample?.(value.frequency, value.timestamp, value.levelDbfs,value)
    }
  }, { flush: 'sync' })
  async function start() {
    if (active.value) return
    onStart()
    active.value = true
    state.value = 'requesting'
    message.value = ''
    if (mic.state.value === 'listening') sync()
    else {
      await mic.start()
      sync()
    }
  }
  function stop() {
    active.value = false
    state.value = 'idle'
    message.value = ''
  }
  onUnmounted(stop)
  return { state, frequency, message, diagnostics: mic.diagnostics, start, stop }
}
