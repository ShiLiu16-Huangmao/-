// ─── Core domain models shared across all modules ───

/** A single audio track (music or TTS-generated speech) */
export interface Track {
  id: string;
  source: 'netease' | 'tts' | 'local';
  title: string;
  artist: string;
  album?: string;
  durationMs: number;
  url: string;
  coverUrl?: string;
  lyrics?: string;
}

/** A segment of the broadcast — either speech or music */
export interface BroadcastSegment {
  id: string;
  type: 'speech' | 'music' | 'transition' | 'weather' | 'schedule';
  track: Track | null;
  script?: Script;
  durationMs: number;
  startedAt?: number;
  completedAt?: number;
}

/** AI-generated script for a speech segment */
export interface Script {
  id: string;
  text: string;
  mood: Mood;
  language: 'zh-CN' | 'en-US';
  metadata: Record<string, unknown>;
  generatedAt: number;
}

/** Mood classification for DJ tone */
export type Mood =
  | 'calm'
  | 'energetic'
  | 'nostalgic'
  | 'cheerful'
  | 'melancholy'
  | 'professional'
  | 'intimate';

/** Current broadcast state, exposed to clients */
export interface BroadcastState {
  status: 'idle' | 'playing' | 'paused' | 'transitioning';
  currentSegment: BroadcastSegment | null;
  queue: BroadcastSegment[];
  startedAt: number | null;
  listenerName: string;
}

/** Weather report data */
export interface WeatherReport {
  location: string;
  temperature: number;
  feelsLike: number;
  condition: string;
  conditionCode: string;
  humidity: number;
  windSpeed: number;
  windDirection: string;
  sunrise: number;
  sunset: number;
  updatedAt: number;
}

/** Weather forecast entry */
export interface ForecastEntry {
  date: string;
  high: number;
  low: number;
  condition: string;
  conditionCode: string;
  precipitation: number;
}

export interface Forecast {
  location: string;
  entries: ForecastEntry[];
  updatedAt: number;
}

/** Calendar / schedule event */
export interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  location?: string;
  startTime: number;
  endTime: number;
  isAllDay: boolean;
  source: 'local' | 'ical' | 'google';
}

export interface ScheduleSummary {
  date: string;
  events: CalendarEvent[];
  totalEvents: number;
  upcoming: CalendarEvent[];
}

/** User preferences — persisted to SQLite */
export interface UserPreferences {
  nickname: string;
  language: 'zh-CN' | 'en-US';
  voiceId: string;
  preferredGenres: string[];
  preferredMoods: Mood[];
  location: string;
  scheduleEnabled: boolean;
  weatherEnabled: boolean;
  musicRatio: number; // 0.0 — 1.0, ratio of music vs speech
  activeHours: { start: number; end: number }; // 0-23
  updatedAt: number;
}

/** A message in the conversation history */
export interface ConversationEntry {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  metadata: Record<string, unknown>;
}

/** Audio buffer used across audio + TTS modules */
export interface AudioChunk {
  data: ArrayBuffer;
  format: 'mp3' | 'wav' | 'pcm';
  sampleRate: number;
  durationMs: number;
  sequence: number;
}

/** Audio source for mixing */
export interface AudioSource {
  chunk: AudioChunk;
  volume: number; // 0.0 — 1.0
  startOffsetMs: number;
  crossFadeMs?: number;
}

/** Playback state from AudioEngine */
export interface PlaybackState {
  isPlaying: boolean;
  position: number;
  duration: number;
  volume: number;
  currentSource: string | null;
}

/** Configuration for the TTS synthesis */
export interface TTSOptions {
  voiceId?: string;
  speed?: number; // 0.5 — 2.0
  pitch?: number;
  language?: string;
  emotion?: string;
}

/** Context passed to ContentEngine for script generation */
export interface SegmentContext {
  type: BroadcastSegment['type'];
  currentTime: number;
  weather?: WeatherReport;
  events?: CalendarEvent[];
  recentHistory: ConversationEntry[];
  preferences: UserPreferences;
  lastSegment?: BroadcastSegment;
  upcomingTrack?: Track;
}

/** Database row types (used by repositories) */
export interface DBUserPreferences {
  id: number;
  key: string;
  value: string;
  updated_at: string;
}

export interface DBConversationEntry {
  id: string;
  role: string;
  content: string;
  timestamp: number;
  metadata: string;
}

export interface DBMusicCache {
  id: string;
  netease_id: string;
  title: string;
  artist: string;
  album: string;
  duration_ms: number;
  url: string;
  cover_url: string;
  cached_at: string;
}
