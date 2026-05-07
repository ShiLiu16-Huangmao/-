// ─── Broadcast Scheduler ───
// Orchestrator module. The "brain" of the radio — decides what plays when.
// Depends on: EventBus, ContentEngine, MusicService, TTSService, AudioEngine,
//             WeatherService, ScheduleService, MemoryService (all via interfaces).

import type { IBroadcastScheduler } from '../../shared/types/modules.js';
import type { BroadcastSegment, BroadcastState } from '../../shared/types/models.js';
import type { AppEventBus } from '../../server/core/event-bus.js';
import type { IContentEngine } from '../../shared/types/modules.js';
import type { IMusicService } from '../../shared/types/modules.js';
import type { ITTSService } from '../../shared/types/modules.js';
import type { IAudioEngine } from '../../shared/types/modules.js';
import type { IWeatherService } from '../../shared/types/modules.js';
import type { IScheduleService } from '../../shared/types/modules.js';
import type { IMemoryService } from '../../shared/types/modules.js';
import { createLogger } from '../../shared/utils/index.js';

const log = createLogger('broadcast');

export interface BroadcastSchedulerDeps {
  eventBus: AppEventBus;
  content: IContentEngine;
  music: IMusicService;
  tts: ITTSService;
  audio: IAudioEngine;
  weather: IWeatherService;
  schedule: IScheduleService;
  memory: IMemoryService;
}

export function createBroadcastScheduler(deps: BroadcastSchedulerDeps): IBroadcastScheduler {
  const state: BroadcastState = {
    status: 'idle',
    currentSegment: null,
    queue: [],
    startedAt: null,
    listenerName: '',
  };

  const stateChangeHandlers = new Set<(s: BroadcastState) => void>();
  const segmentStartHandlers = new Set<(s: BroadcastSegment) => void>();
  const segmentEndHandlers = new Set<(s: BroadcastSegment) => void>();

  const broadcast: IBroadcastScheduler = {
    name: 'BroadcastScheduler',

    async init() {
      const prefs = await deps.memory.getPreferences();
      state.listenerName = prefs.nickname;
      deps.eventBus.on('user:skip', () => broadcast.skip());
      deps.eventBus.on('user:like', ({ trackId }) => log.info(`Liked: ${trackId}`));
      deps.eventBus.on('user:dislike', ({ trackId }) => log.info(`Disliked: ${trackId}`));
      deps.eventBus.on('audio:playbackEnd', () => broadcast.skip());
      log.info('Initialized');
    },

    async shutdown() {
      state.status = 'idle';
      state.currentSegment = null;
      state.queue = [];
      log.info('Shutdown');
    },

    async healthCheck() {
      return { status: 'ok', latencyMs: 0 };
    },

    getState(): BroadcastState {
      return { ...state, queue: [...state.queue] };
    },

    async start() {
      state.status = 'playing';
      state.startedAt = Date.now();
      deps.eventBus.emit('broadcast:stateChanged', { state: broadcast.getState() });
      log.info('Broadcast started');
      // MVP: simple loop — play music, insert DJ segments between tracks
      await playNextSegment();
    },

    pause() {
      state.status = 'paused';
      deps.eventBus.emit('broadcast:pause', {});
      deps.eventBus.emit('broadcast:stateChanged', { state: broadcast.getState() });
    },

    resume() {
      state.status = 'playing';
      deps.eventBus.emit('broadcast:resume', {});
      deps.eventBus.emit('broadcast:stateChanged', { state: broadcast.getState() });
      playNextSegment();
    },

    skip() {
      deps.eventBus.emit('broadcast:skip', {
        skipped: state.currentSegment!,
      });
      state.currentSegment = null;
      playNextSegment();
    },

    enqueue(segment: BroadcastSegment) {
      state.queue.push(segment);
    },

    clearQueue() {
      state.queue = [];
    },

    onStateChange(handler) {
      stateChangeHandlers.add(handler);
      return () => stateChangeHandlers.delete(handler);
    },

    onSegmentStart(handler) {
      segmentStartHandlers.add(handler);
      return () => segmentStartHandlers.delete(handler);
    },

    onSegmentEnd(handler) {
      segmentEndHandlers.add(handler);
      return () => segmentEndHandlers.delete(handler);
    },
  };

  async function playNextSegment(): Promise<void> {
    // Stub: in MVP, alternate between music and DJ speech segments
    // Full implementation uses the ContentEngine → TTS → AudioEngine pipeline
    log.info('playNextSegment — stub');
  }

  return broadcast;
}
