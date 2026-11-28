import type { HitTier } from '../types'

class SoundEngine {
  private ctx: AudioContext | null = null
  private muted = false
  private lastCrinkleAt = 0

  private ensureContext(): AudioContext | null {
    if (this.muted) return null
    if (typeof window === 'undefined') return null
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!AudioCtx) return null
      this.ctx = new AudioCtx()
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume()
    }
    return this.ctx
  }

  setMuted(muted: boolean) {
    this.muted = muted
  }

  isMuted(): boolean {
    return this.muted
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const sampleRate = ctx.sampleRate
    const length = Math.max(1, Math.floor(sampleRate * durationSec))
    const buffer = ctx.createBuffer(1, length, sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1
    }
    return buffer
  }

  playFoilCrinkle(intensity = 0.5) {
    const nowMs = performance.now()
    if (nowMs - this.lastCrinkleAt < 45) return
    this.lastCrinkleAt = nowMs

    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    const dur = 0.055 + Math.random() * 0.035
    const source = ctx.createBufferSource()
    source.buffer = this.createNoiseBuffer(ctx, dur)

    const bandpass = ctx.createBiquadFilter()
    bandpass.type = 'bandpass'
    bandpass.frequency.setValueAtTime(2800 + Math.random() * 2600 + intensity * 1400, now)
    bandpass.Q.setValueAtTime(1.8 + Math.random() * 1.4, now)

    const gain = ctx.createGain()
    const peak = Math.min(0.22, 0.06 + intensity * 0.14)
    gain.gain.setValueAtTime(0.001, now)
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0008, now + dur)

    source.connect(bandpass)
    bandpass.connect(gain)
    gain.connect(ctx.destination)
    source.start(now)
    source.stop(now + dur + 0.01)
  }

  playRipSnap() {
    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    // Crisp tearing burst
    const dur = 0.24
    const source = ctx.createBufferSource()
    source.buffer = this.createNoiseBuffer(ctx, dur)

    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(2200, now)
    filter.frequency.exponentialRampToValueAtTime(6400, now + 0.16)
    filter.Q.setValueAtTime(1.2, now)

    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.001, now)
    gain.gain.exponentialRampToValueAtTime(0.32, now + 0.025)
    gain.gain.exponentialRampToValueAtTime(0.18, now + 0.12)
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur)

    source.connect(filter)
    filter.connect(gain)
    gain.connect(ctx.destination)
    source.start(now)
    source.stop(now + dur + 0.02)

    // Pop resonance
    const osc = ctx.createOscillator()
    const oscGain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(260, now + 0.04)
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.15)
    oscGain.gain.setValueAtTime(0.001, now + 0.04)
    oscGain.gain.exponentialRampToValueAtTime(0.12, now + 0.06)
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18)
    osc.connect(oscGain)
    oscGain.connect(ctx.destination)
    osc.start(now + 0.04)
    osc.stop(now + 0.2)
  }

  playCardWhoosh() {
    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    const dur = 0.16
    const source = ctx.createBufferSource()
    source.buffer = this.createNoiseBuffer(ctx, dur)

    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(900, now)
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.08)
    filter.frequency.exponentialRampToValueAtTime(700, now + dur)
    filter.Q.setValueAtTime(1.4, now)

    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.001, now)
    gain.gain.exponentialRampToValueAtTime(0.12, now + 0.05)
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur)

    source.connect(filter)
    filter.connect(gain)
    gain.connect(ctx.destination)
    source.start(now)
    source.stop(now + dur + 0.02)
  }

  playCardFlip(hitTier: HitTier) {
    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime

    // Base cardstock snap
    const snapDur = 0.07
    const noise = ctx.createBufferSource()
    noise.buffer = this.createNoiseBuffer(ctx, snapDur)
    const nFilter = ctx.createBiquadFilter()
    nFilter.type = 'highpass'
    nFilter.frequency.setValueAtTime(1500, now)
    const nGain = ctx.createGain()
    nGain.gain.setValueAtTime(0.001, now)
    nGain.gain.exponentialRampToValueAtTime(0.09, now + 0.01)
    nGain.gain.exponentialRampToValueAtTime(0.001, now + snapDur)
    noise.connect(nFilter)
    nFilter.connect(nGain)
    nGain.connect(ctx.destination)
    noise.start(now)
    noise.stop(now + snapDur + 0.01)

    if (hitTier === 0) return

    const playTone = (
      freq: number,
      startOffset: number,
      duration: number,
      volume: number,
      type: OscillatorType = 'sine',
    ) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = type
      osc.frequency.setValueAtTime(freq, now + startOffset)
      gain.gain.setValueAtTime(0.0001, now + startOffset)
      gain.gain.exponentialRampToValueAtTime(volume, now + startOffset + 0.018)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + startOffset)
      osc.stop(now + startOffset + duration + 0.02)
    }

    if (hitTier === 1) {
      // Reverse Holo subtle sparkle
      playTone(880, 0.02, 0.25, 0.055, 'triangle')
      playTone(1318.5, 0.06, 0.28, 0.045, 'sine')
    } else if (hitTier === 2) {
      // Holo Rare / Double Rare bright chime
      playTone(587.33, 0.02, 0.35, 0.075, 'triangle')
      playTone(880, 0.07, 0.38, 0.07, 'sine')
      playTone(1174.66, 0.13, 0.45, 0.065, 'sine')
    } else if (hitTier === 3) {
      // Illustration Rare / Ultra Rare sweeping arpeggio
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5]
      notes.forEach((freq, i) => {
        playTone(freq, 0.02 + i * 0.055, 0.52, 0.08, i % 2 === 0 ? 'triangle' : 'sine')
      })
    } else if (hitTier === 4) {
      // Special Illustration Rare / Hyper Rare / Chase fanfare
      const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5, 1567.98, 2093.0]
      notes.forEach((freq, i) => {
        playTone(freq, 0.02 + i * 0.052, 0.72, 0.095, i < 4 ? 'triangle' : 'sine')
      })
    }
  }
}

export const soundEngine = new SoundEngine()
