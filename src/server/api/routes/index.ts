// ─── API: Express routes ───

import { Router } from 'express';
import type { IBroadcastScheduler, IWeatherService, IScheduleService, IMemoryService, IMusicService } from '../../shared/types/modules.js';
import type { ApiResponse, UpdatePreferencesRequest, UserMessageRequest } from '../../shared/types/api.js';
import { createLogger } from '../../shared/utils/index.js';

const log = createLogger('api');

export interface ApiDeps {
  broadcast: IBroadcastScheduler;
  weather: IWeatherService;
  schedule: IScheduleService;
  memory: IMemoryService;
  music: IMusicService;
}

export function createApiRouter(deps: ApiDeps): Router {
  const router = Router();

  // ── Broadcast ──

  router.get('/broadcast/state', (_req, res) => {
    const state = deps.broadcast.getState();
    res.json({ success: true, data: state, timestamp: Date.now() } satisfies ApiResponse<typeof state>);
  });

  router.post('/broadcast/skip', (_req, res) => {
    deps.broadcast.skip();
    res.json({ success: true, timestamp: Date.now() });
  });

  router.post('/broadcast/pause', (_req, res) => {
    deps.broadcast.pause();
    res.json({ success: true, timestamp: Date.now() });
  });

  router.post('/broadcast/resume', (_req, res) => {
    deps.broadcast.resume();
    res.json({ success: true, timestamp: Date.now() });
  });

  // ── Weather ──

  router.get('/weather/current', async (_req, res) => {
    try {
      const weather = await deps.weather.getCurrentWeather();
      res.json({ success: true, data: weather, timestamp: Date.now() });
    } catch (err) {
      res.status(500).json({ success: false, error: String(err), timestamp: Date.now() });
    }
  });

  // ── Schedule ──

  router.get('/schedule/today', async (_req, res) => {
    try {
      const summary = await deps.schedule.getTodaySummary();
      res.json({ success: true, data: { events: summary.events, total: summary.totalEvents }, timestamp: Date.now() });
    } catch (err) {
      res.status(500).json({ success: false, error: String(err), timestamp: Date.now() });
    }
  });

  // ── Preferences ──

  router.get('/preferences', async (_req, res) => {
    try {
      const prefs = await deps.memory.getPreferences();
      res.json({ success: true, data: prefs, timestamp: Date.now() });
    } catch (err) {
      res.status(500).json({ success: false, error: String(err), timestamp: Date.now() });
    }
  });

  router.patch('/preferences', async (req, res) => {
    try {
      const update = req.body as UpdatePreferencesRequest;
      const prefs = await deps.memory.updatePreferences(update);
      res.json({ success: true, data: prefs, timestamp: Date.now() });
    } catch (err) {
      res.status(500).json({ success: false, error: String(err), timestamp: Date.now() });
    }
  });

  // ── User interaction ──

  router.post('/user/message', async (req, res) => {
    try {
      const { text } = req.body as UserMessageRequest;
      await deps.memory.addConversationEntry({
        role: 'user',
        content: text,
        timestamp: Date.now(),
        metadata: {},
      });
      // MVP: simple echo. Full impl routes to ContentEngine for DJ response.
      const reply = `收到你的消息：${text}`;
      await deps.memory.addConversationEntry({
        role: 'assistant',
        content: reply,
        timestamp: Date.now(),
        metadata: {},
      });
      res.json({ success: true, data: { reply }, timestamp: Date.now() });
    } catch (err) {
      res.status(500).json({ success: false, error: String(err), timestamp: Date.now() });
    }
  });

  // ── Music ──

  router.get('/music/search', async (req, res) => {
    try {
      const query = req.query.q as string;
      const limit = parseInt(req.query.limit as string) || 20;
      const tracks = await deps.music.searchTracks(query, limit);
      res.json({ success: true, data: { tracks }, timestamp: Date.now() });
    } catch (err) {
      res.status(500).json({ success: false, error: String(err), timestamp: Date.now() });
    }
  });

  // ── Health ──

  router.get('/health', (_req, res) => {
    res.json({ success: true, data: { status: 'ok', uptime: process.uptime() }, timestamp: Date.now() });
  });

  log.info('API routes registered');
  return router;
}
