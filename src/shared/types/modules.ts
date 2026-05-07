// ─── Module interfaces — every module implements IModule ───

import type {
  AudioChunk,
  AudioSource,
  BroadcastSegment,
  BroadcastState,
  CalendarEvent,
  ConversationEntry,
  Forecast,
  PlaybackState,
  ScheduleSummary,
  Script,
  SegmentContext,
  TTSOptions,
  Track,
  UserPreferences,
  WeatherReport,
} from './models.js';

// ── Base module contract ──

export interface IModule {
  readonly name: string;
  init(): Promise<void>;
  shutdown(): Promise<void>;
  healthCheck(): Promise<ModuleHealth>;
}

export interface ModuleHealth {
  status: 'ok' | 'degraded' | 'error';
  message?: string;
  latencyMs: number;
}

// ── Broadcast Scheduler ──

export interface IBroadcastScheduler extends IModule {
  getState(): BroadcastState;
  start(): Promise<void>;
  pause(): void;
  resume(): void;
  skip(): void;
  enqueue(segment: BroadcastSegment): void;
  clearQueue(): void;
  onStateChange(handler: (state: BroadcastState) => void): () => void;
  onSegmentStart(handler: (segment: BroadcastSegment) => void): () => void;
  onSegmentEnd(handler: (segment: BroadcastSegment) => void): () => void;
}

// ── Content Engine ──

export interface IContentEngine extends IModule {
  generateSegment(context: SegmentContext): Promise<Script>;
  generateGreeting(prefs: UserPreferences): Promise<Script>;
  generateFarewell(prefs: UserPreferences): Promise<Script>;
  generateMusicIntro(track: Track, prefs: UserPreferences): Promise<Script>;
  generateWeatherBriefing(
    weather: WeatherReport,
    prefs: UserPreferences,
  ): Promise<Script>;
  generateScheduleBriefing(
    summary: ScheduleSummary,
    prefs: UserPreferences,
  ): Promise<Script>;
  generateIdleChatter(mood: string, prefs: UserPreferences): Promise<Script>;
}

// ── Music Service ──

export interface IMusicService extends IModule {
  searchTracks(query: string, limit?: number): Promise<Track[]>;
  getTrackById(id: string): Promise<Track>;
  getTrackUrl(id: string): Promise<string>;
  getTrackLyrics(id: string): Promise<string | null>;
  getPlaylist(id: string): Promise<Track[]>;
  getRecommendations(
    prefs: UserPreferences,
    limit?: number,
  ): Promise<Track[]>;
  getDailyRecommendations(): Promise<Track[]>;
}

// ── TTS Service ──

export interface ITTSService extends IModule {
  synthesize(text: string, options?: TTSOptions): Promise<AudioChunk>;
  synthesizeStream(
    text: string,
    options?: TTSOptions,
  ): AsyncIterable<AudioChunk>;
  getAvailableVoices(): Promise<Voice[]>;
  prewarm(): Promise<void>; // pre-connect for lower latency
}

export interface Voice {
  id: string;
  name: string;
  language: string;
  gender: string;
  isDefault: boolean;
}

// ── Weather Service ──

export interface IWeatherService extends IModule {
  getCurrentWeather(location?: string): Promise<WeatherReport>;
  getForecast(location?: string, days?: number): Promise<Forecast>;
  updateLocation(location: string): Promise<void>;
}

// ── Schedule Service ──

export interface IScheduleService extends IModule {
  getTodaySummary(): Promise<ScheduleSummary>;
  getUpcomingEvents(hoursAhead?: number): Promise<CalendarEvent[]>;
  addEvent(event: Omit<CalendarEvent, 'id' | 'source'>): Promise<CalendarEvent>;
  removeEvent(id: string): Promise<void>;
  importFromICal(url: string): Promise<CalendarEvent[]>;
}

// ── Memory Service ──

export interface IMemoryService extends IModule {
  getPreferences(): Promise<UserPreferences>;
  updatePreferences(partial: Partial<UserPreferences>): Promise<UserPreferences>;
  getConversationHistory(limit?: number): Promise<ConversationEntry[]>;
  addConversationEntry(entry: Omit<ConversationEntry, 'id'>): Promise<void>;
  remember(key: string, value: unknown): Promise<void>;
  recall<T>(key: string): Promise<T | null>;
  forget(key: string): Promise<void>;
  getSessionStats(): Promise<SessionStats>;
  trimHistory(keepCount: number): Promise<void>;
}

export interface SessionStats {
  totalConversations: number;
  totalListeningTimeMs: number;
  favoriteGenres: string[];
  favoriteTracks: string[];
  sessionCount: number;
  firstSessionAt: number | null;
  lastSessionAt: number | null;
}

// ── Audio Engine ──

export interface IAudioEngine extends IModule {
  play(chunk: AudioChunk): Promise<void>;
  stop(): void;
  setVolume(volume: number): void;
  getPlaybackState(): PlaybackState;
  mix(sources: AudioSource[]): Promise<AudioChunk>;
  addBackgroundMusic(track: Track, volume: number): void;
  removeBackgroundMusic(): void;
  onPlaybackEnd(handler: () => void): () => void;
}
