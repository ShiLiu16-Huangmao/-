// ─── Constants shared across server and client ───

export const APP_NAME = 'Personal AI Radio';

export const DEFAULT_PREFERENCES = {
  nickname: 'Listener',
  language: 'zh-CN' as const,
  voiceId: 'default',
  preferredGenres: ['pop', 'jazz'],
  preferredMoods: ['calm', 'intimate'] as const,
  location: 'Beijing,CN',
  scheduleEnabled: true,
  weatherEnabled: true,
  musicRatio: 0.6,
  activeHours: { start: 7, end: 23 },
} as const;

export const API = {
  PREFIX: '/api',
  VERSION: 'v1',
  TIMEOUT_MS: 30_000,
} as const;

export const WS = {
  PATH: '/ws',
  HEARTBEAT_INTERVAL_MS: 30_000,
  RECONNECT_INTERVAL_MS: 3_000,
  MAX_RECONNECT_ATTEMPTS: 10,
} as const;

export const BROADCAST = {
  MIN_SEGMENT_DURATION_MS: 15_000,
  MAX_SEGMENT_DURATION_MS: 300_000,
  CROSSFADE_MS: 3_000,
  TRANSITION_PAUSE_MS: 1_000,
  PRELOAD_SEGMENTS: 3,
  MAX_QUEUE_SIZE: 20,
} as const;

export const MEMORY = {
  MAX_CONVERSATION_HISTORY: 500,
  TRIM_TO_COUNT: 100,
  PREFERENCES_DEBOUNCE_MS: 5_000,
} as const;

export const TTS = {
  CHUNK_SIZE_CHARS: 500,
  MAX_TEXT_LENGTH: 5_000,
  DEFAULT_SPEED: 1.0,
  CACHE_DIR: 'data/audio',
} as const;

export const WEATHER = {
  CACHE_TTL_MS: 600_000, // 10 min
  FORECAST_DAYS: 3,
} as const;

export const MUSIC = {
  CACHE_DURATION_MS: 86_400_000, // 24 hrs
  MAX_SEARCH_RESULTS: 20,
  DEFAULT_PLAYLIST_SIZE: 30,
} as const;
