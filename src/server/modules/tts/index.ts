// ─── TTS Service ───
// Integrates with Fish Audio API for text-to-speech.
// Streams audio chunks for low-latency start.

import type { ITTSService, Voice } from '../../../shared/types/modules.js';
import type { AudioChunk, TTSOptions } from '../../../shared/types/models.js';
import { getConfig } from '../../core/config.js';
import { createLogger } from '../../../shared/utils/index.js';
import { TTS } from '../../../shared/constants/index.js';

const log = createLogger('tts');

export function createTTSService(): ITTSService {
  const cfg = getConfig();

  const service: ITTSService = {
    name: 'TTSService',

    async init() {
      if (!cfg.fishAudio.apiKey) {
        log.warn('No FISH_AUDIO_API_KEY set — TTS will fail');
      }
      log.info('Initialized');
    },

    async shutdown() {
      log.info('Shutdown');
    },

    async healthCheck() {
      return { status: 'ok', latencyMs: 0 };
    },

    async synthesize(text: string, options?: TTSOptions): Promise<AudioChunk> {
      if (text.length > TTS.MAX_TEXT_LENGTH) {
        throw new Error(`Text too long: ${text.length} > ${TTS.MAX_TEXT_LENGTH}`);
      }

      const voiceId = options?.voiceId ?? cfg.fishAudio.voiceId;
      log.info(`Synthesizing ${text.length} chars with voice: ${voiceId}`);

      // Call Fish Audio API
      if (!cfg.fishAudio.apiKey) {
        // Return empty chunk as fallback
        return {
          data: new ArrayBuffer(0),
          format: 'mp3',
          sampleRate: 44100,
          durationMs: 0,
          sequence: 0,
        };
      }

      const response = await fetch('https://api.fish.audio/v1/tts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${cfg.fishAudio.apiKey}`,
        },
        body: JSON.stringify({
          text,
          voice_id: voiceId,
          speed: options?.speed ?? TTS.DEFAULT_SPEED,
          format: 'mp3',
        }),
      });

      if (!response.ok) {
        const err = await response.text();
        log.error(`Fish Audio API error: ${response.status} ${err}`);
        throw new Error(`TTS failed: ${response.status}`);
      }

      const buffer = await response.arrayBuffer();
      return {
        data: buffer,
        format: 'mp3',
        sampleRate: 44100,
        durationMs: estimateDuration(text),
        sequence: 0,
      };
    },

    async *synthesizeStream(text: string, options?: TTSOptions): AsyncIterable<AudioChunk> {
      // Stream mode: split text into sentences, synthesize each
      // This allows starting playback before the full script is done
      const sentences = text.split(/(?<=[。！？.!?])\s*/).filter(Boolean);
      let seq = 0;

      for (const sentence of sentences) {
        const chunk = await service.synthesize(sentence, options);
        chunk.sequence = seq++;
        yield chunk;
      }
    },

    async getAvailableVoices(): Promise<Voice[]> {
      // Fetch voices from Fish Audio or return defaults
      return [
        { id: 'default', name: 'Default', language: 'zh-CN', gender: 'female', isDefault: true },
      ];
    },

    async prewarm(): Promise<void> {
      // Send a tiny silent request to warm the connection
      log.info('Prewarming TTS connection...');
      try {
        await service.synthesize('.', { speed: 2.0 });
      } catch {
        // Ignore prewarm failures
      }
    },
  };

  return service;
}

function estimateDuration(text: string): number {
  // Rough estimate: ~4 chars per second for Chinese, ~12 for English
  const hasChinese = /[一-鿿]/.test(text);
  const rate = hasChinese ? 4 : 12;
  return Math.ceil(text.length / rate) * 1000;
}
