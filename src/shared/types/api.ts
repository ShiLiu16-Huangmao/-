// ─── API contract types — shared between server and client ───

import type { BroadcastState, CalendarEvent, UserPreferences, WeatherReport } from './models.js';

// ── REST API ──

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: number;
}

// GET /api/broadcast/state
export type BroadcastStateResponse = ApiResponse<BroadcastState>;

// POST /api/broadcast/skip
export interface SkipRequest {
  reason?: string;
}
export type SkipResponse = ApiResponse<void>;

// POST /api/broadcast/pause
export type PauseResponse = ApiResponse<void>;

// POST /api/broadcast/resume
export type ResumeResponse = ApiResponse<void>;

// GET /api/weather/current
export type WeatherResponse = ApiResponse<WeatherReport>;

// GET /api/schedule/today
export interface ScheduleResponseData {
  events: CalendarEvent[];
  total: number;
}
export type ScheduleResponse = ApiResponse<ScheduleResponseData>;

// GET /api/preferences
export type PreferencesResponse = ApiResponse<UserPreferences>;

// PATCH /api/preferences
export type UpdatePreferencesRequest = Partial<UserPreferences>;
export type UpdatePreferencesResponse = ApiResponse<UserPreferences>;

// POST /api/user/message
export interface UserMessageRequest {
  text: string;
}
export interface UserMessageResponseData {
  reply: string;
}
export type UserMessageResponse = ApiResponse<UserMessageResponseData>;

// POST /api/music/search
export interface MusicSearchRequest {
  query: string;
  limit?: number;
}
export interface MusicSearchResponseData {
  tracks: Array<{
    id: string;
    title: string;
    artist: string;
    album: string;
    durationMs: number;
  }>;
}
export type MusicSearchResponse = ApiResponse<MusicSearchResponseData>;

// ── WebSocket messages ──

export type WsClientMessage =
  | { type: 'ping' }
  | { type: 'skip' }
  | { type: 'like'; trackId: string }
  | { type: 'dislike'; trackId: string }
  | { type: 'chat'; text: string }
  | { type: 'requestGenre'; genre: string }
  | { type: 'requestMood'; mood: string }
  | { type: 'preferences'; preferences: Partial<UserPreferences> };

export type WsServerMessage =
  | { type: 'pong' }
  | { type: 'state'; state: BroadcastState }
  | { type: 'segmentStart'; segment: { type: string; title: string; artist?: string; durationMs: number } }
  | { type: 'chatReply'; text: string }
  | { type: 'error'; message: string }
  | { type: 'connected'; sessionId: string };
