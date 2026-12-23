import { onUnmounted, ref } from 'vue'
import { detectPitch } from './pitchDetector'

export function useMicrophonePitch(onStart: () => void, includeDiagnostics = false, onSample?: (frequency: number | null, timestamp: number, levelDbfs: number) => void, onListening?: (stream: MediaStream) => void) {
  const state = ref<'idle' | 'requesting' | 'listening' | 'error'>('idle')
  const frequency = ref<number | null>(null)
  const message = ref('')
  const diagnostics = ref('')
  let stream: MediaStream | undefined
  let context: AudioContext | undefined
  let timer: ReturnType<typeof setInterval> | undefined
  let session = 0

  function stop() {
    session++
    if (timer !== undefined) clearInterval(timer)
    timer = undefined
    stream?.getTracks().forEach(track => track.stop())
    stream = undefined
    if (context && context.state !== 'closed') void context.close().catch(() => {})
    context = undefined
    frequency.value = null
    state.value = 'idle'
    message.value = ''
  }
  async function start() {
    if (state.value === 'listening' || state.value === 'requesting') return
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext) {
      state.value = 'error'
      message.value = 'The microphone requires a supported browser and a secure (HTTPS) or localhost page.'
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
      stream = localStream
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
      state.value = 'listening'
      onListening?.(localStream)
      for (const track of localStream.getAudioTracks()) {
        track.addEventListener('ended', () => {
          if (id !== session) return
          stop()
          state.value = 'error'
          message.value = 'Your microphone stopped. Click Start microphone to reconnect.'
        }, { once: true })
      }
      timer = setInterval(() => {
        analyser.getFloatTimeDomainData(samples)
        const estimate = detectPitch(samples, localContext.sampleRate)
        // RMS level of the same microphone frame, excluding DC offset.
        let mean = 0
        let power = 0
        for (const value of samples) { mean += value; power += value * value }
        mean /= samples.length
        const rms = Math.sqrt(Math.max(0, power / samples.length - mean * mean))
        const levelDbfs = Math.max(-90, 20 * Math.log10(Math.max(rms, 1e-9)))
        if (!estimate) {
          recent = []
          frequency.value = null
          onSample?.(null, performance.now(), levelDbfs)
          return
        }
        const last = recent.at(-1)
        if (last && Math.abs(1200 * Math.log2(estimate.frequency / last)) > 70) recent = []
        recent.push(estimate.frequency)
        if (recent.length > 3) recent.shift()
        const sorted = [...recent].sort((a, b) => a - b)
        frequency.value = sorted[Math.floor(sorted.length / 2)]
        onSample?.(estimate.frequency, performance.now(), levelDbfs)
        if (id !== session) return
        // Keep the last stable reading available after the note ends.
        if (!includeDiagnostics || recent.length < 3) return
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
          `Sample rate: ${localContext.sampleRate} Hz; window: ${analyser.fftSize} samples; input rate: ${settings?.sampleRate ?? 'unknown'} Hz`,
          `Microphone processing: noise suppression ${setting(settings?.noiseSuppression)}, echo cancellation ${setting(settings?.echoCancellation)}, auto gain ${setting(settings?.autoGainControl)}`,
          `Half-frequency (${(estimate.frequency / 2).toFixed(2)} Hz): ${near(estimate.frequency / 2)} relative to strongest peak`,
          'Strongest spectral peaks (relative to strongest):',
          ...peaks.slice(0, 8).map(p => `${p.frequency.toFixed(1)} Hz: ${(p.db - peak).toFixed(1)} dB`),
        ].join('\n')
      }, 100)
    } catch (error) {
      if (id !== session) return
      stop()
      state.value = 'error'
      const name = typeof error === 'object' && error !== null && 'name' in error ? String(error.name) : ''
      message.value = name === 'NotAllowedError' || name === 'SecurityError'
        ? 'Microphone permission was denied. Allow it in your browser and try again.'
        : name === 'NotFoundError'
          ? 'No microphone was found. Connect or enable one and try again.'
          : 'Could not start the microphone. Check its availability and try again.'
    }
  }
  onUnmounted(stop)
  return { state, frequency, message, diagnostics, start, stop }
}
