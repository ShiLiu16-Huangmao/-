// ─── Content Engine ───
// Generates DJ scripts using Claude API.
// Depends on: EventBus (optional), config, MemoryService (preferences).

import type { IContentEngine } from '../../../shared/types/modules.js';
import type { Script, SegmentContext, Track, UserPreferences, WeatherReport, ScheduleSummary } from '../../../shared/types/models.js';
import { getConfig } from '../../core/config.js';
import { createLogger } from '../../../shared/utils/index.js';
import { v4 as uuid } from 'uuid';

const log = createLogger('content');

// In MVP, requests go directly to Claude API.
// Later: add caching, streaming, retry, fallback templates.

export function createContentEngine(): IContentEngine {
  const cfg = getConfig();

  const engine: IContentEngine = {
    name: 'ContentEngine',

    async init() {
      if (!cfg.claude.apiKey) {
        log.warn('No CLAUDE_API_KEY set — content generation will fail');
      }
      log.info('Initialized');
    },

    async shutdown() {
      log.info('Shutdown');
    },

    async healthCheck() {
      return { status: 'ok', latencyMs: 0 };
    },

    async generateSegment(context: SegmentContext): Promise<Script> {
      // MVP: construct prompt → call Claude → parse Script
      const prompt = buildSegmentPrompt(context);
      const text = await callClaude(prompt);
      return {
        id: uuid(),
        text,
        mood: context.preferences.preferredMoods[0] ?? 'calm',
        language: context.preferences.language,
        metadata: { segmentType: context.type },
        generatedAt: Date.now(),
      };
    },

    async generateGreeting(prefs: UserPreferences): Promise<Script> {
      const timeGreeting = getTimeGreeting();
      const text = await callClaude(
        `You are a warm, companionable late-night radio DJ. Greet the listener "${prefs.nickname}" at ${timeGreeting}. Be personal, warm, and brief (2-3 sentences). Language: ${prefs.language}.`,
      );
      return {
        id: uuid(),
        text,
        mood: 'calm',
        language: prefs.language,
        metadata: { type: 'greeting' },
        generatedAt: Date.now(),
      };
    },

    async generateFarewell(prefs: UserPreferences): Promise<Script> {
      const text = await callClaude(
        `You are a late-night radio DJ saying goodbye to "${prefs.nickname}". Be warm and brief (2-3 sentences). Wish them well. Language: ${prefs.language}.`,
      );
      return {
        id: uuid(),
        text,
        mood: 'intimate',
        language: prefs.language,
        metadata: { type: 'farewell' },
        generatedAt: Date.now(),
      };
    },

    async generateMusicIntro(track: Track, prefs: UserPreferences): Promise<Script> {
      const text = await callClaude(
        `You are a radio DJ introducing a song. Introduce "${track.title}" by ${track.artist}. 2-3 sentences, personal and warm. Language: ${prefs.language}.`,
      );
      return {
        id: uuid(),
        text,
        mood: 'calm',
        language: prefs.language,
        metadata: { type: 'music-intro', trackId: track.id },
        generatedAt: Date.now(),
      };
    },

    async generateWeatherBriefing(weather: WeatherReport, prefs: UserPreferences): Promise<Script> {
      const text = await callClaude(
        `You are a radio DJ giving a weather update. Weather: ${weather.temperature}°C, ${weather.condition}, humidity ${weather.humidity}%, wind ${weather.windSpeed}m/s. Keep it personal, brief (3-4 sentences). Give a practical tip. Language: ${prefs.language}.`,
      );
      return {
        id: uuid(),
        text,
        mood: 'professional',
        language: prefs.language,
        metadata: { type: 'weather' },
        generatedAt: Date.now(),
      };
    },

    async generateScheduleBriefing(summary: ScheduleSummary, prefs: UserPreferences): Promise<Script> {
      const eventList = summary.events.map((e) => `- ${e.title} at ${new Date(e.startTime).toLocaleTimeString()}`).join('\n');
      const text = await callClaude(
        `You are a radio DJ giving a schedule briefing. Today's events for "${prefs.nickname}":\n${eventList || '(none)'}\n\nKeep it brief (3-5 sentences), warm, and encouraging. Language: ${prefs.language}.`,
      );
      return {
        id: uuid(),
        text,
        mood: 'cheerful',
        language: prefs.language,
        metadata: { type: 'schedule' },
        generatedAt: Date.now(),
      };
    },

    async generateIdleChatter(mood: string, prefs: UserPreferences): Promise<Script> {
      const text = await callClaude(
        `You are a late-night radio DJ. The current mood is "${mood}". Share a brief, thoughtful reflection or story (3-5 sentences) that fits this mood. Be personal and warm. Language: ${prefs.language}.`,
      );
      return {
        id: uuid(),
        text,
        mood: mood as Script['mood'],
        language: prefs.language,
        metadata: { type: 'idle-chatter' },
        generatedAt: Date.now(),
      };
    },
  };

  return engine;
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 6) return 'late night';
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

function buildSegmentPrompt(ctx: SegmentContext): string {
  // Stub: full prompt engineering goes here
  return `You are a late-night radio DJ. Generate a ${ctx.type} segment. Language: ${ctx.preferences.language}.`;
}

async function callClaude(prompt: string): Promise<string> {
  const cfg = getConfig();
  if (!cfg.claude.apiKey) {
    return '[Claude API key not configured]';
  }

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': cfg.claude.apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: cfg.claude.model,
      max_tokens: 300,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    log.error(`Claude API error: ${response.status} ${err}`);
    return '[Content generation failed]';
  }

  const data = await response.json() as Record<string, unknown>;
  const content = (data as { content: Array<{ text: string }> }).content;
  return content[0]?.text ?? '[No response]';
}
