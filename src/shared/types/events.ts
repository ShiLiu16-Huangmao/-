// ─── Event bus types — decoupled module communication ───

import type { BroadcastSegment, BroadcastState, Track, UserPreferences } from './models.js';

/**
 * All events flowing through the system.
 * Modules communicate exclusively via typed events — no direct imports between modules.
 */
export interface EventMap {
  // Broadcast lifecycle
  'broadcast:stateChanged': { state: BroadcastState };
  'broadcast:segmentStart': { segment: BroadcastSegment };
  'broadcast:segmentEnd': { segment: BroadcastSegment };
  'broadcast:skip': { skipped: BroadcastSegment };
  'broadcast:pause': {};
  'broadcast:resume': {};

  // User actions
  'user:skip': {};
  'user:like': { trackId: string };
  'user:dislike': { trackId: string };
  'user:requestGenre': { genre: string };
  'user:requestMood': { mood: string };
  'user:message': { text: string };
  'user:preferencesUpdated': { preferences: UserPreferences };

  // Content generation
  'content:scriptReady': { scriptId: string; segmentType: string };
  'content:generationFailed': { error: string };

  // TTS
  'tts:synthesisStart': { textLength: number };
  'tts:synthesisComplete': { chunkCount: number; totalDurationMs: number };
  'tts:synthesisFailed': { error: string };

  // Music
  'music:trackStart': { track: Track };
  'music:trackEnd': { track: Track };
  'music:playlistLoaded': { trackCount: number };

  // Audio pipeline
  'audio:playbackStart': {};
  'audio:playbackEnd': {};
  'audio:volumeChanged': { volume: number };

  // Weather & Schedule
  'weather:updated': {};
  'schedule:updated': {};

  // System
  'system:error': { module: string; error: Error };
  'system:shutdown': {};
  'system:ready': {};
}

export type EventName = keyof EventMap;
export type EventPayload<E extends EventName> = EventMap[E];

/** Strongly typed event handler */
export type EventHandler<E extends EventName> = (payload: EventPayload<E>) => void | Promise<void>;

/** Unsubscribe function */
export type Unsubscribe = () => void;
