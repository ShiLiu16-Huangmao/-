// ─── Audio Engine ───
// Manages audio playback, mixing, and streaming to clients.
// In MVP: simple sequential playback. Later: crossfade, background music, effects.

import type { IAudioEngine } from '../../../shared/types/modules.js';
import type { AudioChunk, AudioSource, PlaybackState, Track } from '../../../shared/types/models.js';
import { createLogger } from '../../../shared/utils/index.js';

const log = createLogger('audio');

export function createAudioEngine(): IAudioEngine {
  const state: PlaybackState = {
    isPlaying: false,
    position: 0,
    duration: 0,
    volume: 0.8,
    currentSource: null,
  };

  const playbackEndHandlers = new Set<() => void>();

  const engine: IAudioEngine = {
    name: 'AudioEngine',

    async init() {
      log.info('Initialized');
    },

    async shutdown() {
      engine.stop();
      log.info('Shutdown');
    },

    async healthCheck() {
      return { status: 'ok', latencyMs: 0 };
    },

    async play(chunk: AudioChunk): Promise<void> {
      state.isPlaying = true;
      state.duration = chunk.durationMs;
      state.position = 0;
      log.info(`Playing chunk seq=${chunk.sequence} (${chunk.durationMs}ms)`);

      // MVP: simulate playback duration, then fire end event
      setTimeout(() => {
        state.isPlaying = false;
        state.position = state.duration;
        playbackEndHandlers.forEach((h) => h());
      }, chunk.durationMs || 3000);
    },

    stop() {
      state.isPlaying = false;
      state.position = 0;
      state.currentSource = null;
    },

    setVolume(volume: number) {
      state.volume = Math.max(0, Math.min(1, volume));
    },

    getPlaybackState(): PlaybackState {
      return { ...state };
    },

    async mix(sources: AudioSource[]): Promise<AudioChunk> {
      // Stub: simple concatenation. Full impl does audio mixing.
      log.info(`Mixing ${sources.length} sources`);
      const totalDuration = sources.reduce((sum, s) => sum + s.chunk.durationMs, 0);
      // In MVP, just return the first source
      return sources[0]?.chunk ?? {
        data: new ArrayBuffer(0),
        format: 'mp3',
        sampleRate: 44100,
        durationMs: totalDuration,
        sequence: 0,
      };
    },

    addBackgroundMusic(_track: Track, _volume: number) {
      // Stub: background music mixing
      log.info('Background music added');
    },

    removeBackgroundMusic() {
      // Stub
    },

    onPlaybackEnd(handler) {
      playbackEndHandlers.add(handler);
      return () => playbackEndHandlers.delete(handler);
    },
  };

  return engine;
}
