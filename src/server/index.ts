// ─── Server entry point ───
// Boot sequence: load config → init DB → create modules → start HTTP+WS → begin broadcast

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import http from 'http';
import { loadConfig, getConfig } from './core/config.js';
import { getEventBus } from './core/event-bus.js';
import { getDatabase } from './core/database.js';
import { createBroadcastScheduler } from './modules/broadcast/index.js';
import { createContentEngine } from './modules/content/index.js';
import { createMusicService } from './modules/music/index.js';
import { createTTSService } from './modules/tts/index.js';
import { createWeatherService } from './modules/weather/index.js';
import { createScheduleService } from './modules/schedule/index.js';
import { createMemoryService } from './modules/memory/index.js';
import { createAudioEngine } from './modules/audio/index.js';
import { createApiRouter } from './api/routes/index.js';
import { createWsHandler } from './api/ws/index.js';
import { createLogger } from '../shared/utils/index.js';

const log = createLogger('server');

async function main(): Promise<void> {
  log.info('Starting Personal AI Radio...');

  // 1. Load config
  loadConfig();
  const cfg = getConfig();

  // 2. Init database
  getDatabase();

  // 3. Create event bus
  const eventBus = getEventBus();

  // 4. Create all modules (dependency injection — no direct coupling)
  const content = createContentEngine();
  const music = createMusicService();
  const tts = createTTSService();
  const weather = createWeatherService();
  const schedule = createScheduleService();
  const memory = createMemoryService(eventBus);
  const audio = createAudioEngine();
  const broadcast = createBroadcastScheduler({
    eventBus,
    content,
    music,
    tts,
    audio,
    weather,
    schedule,
    memory,
  });

  // 5. Initialize all modules in parallel
  const modules = [content, music, tts, weather, schedule, memory, audio, broadcast];
  await Promise.all(modules.map((m) => m.init().catch((e) => log.error(`Init failed: ${m.name}`, e))));

  // 6. Setup Express + HTTP server
  const app = express();
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cors());
  app.use(express.json());

  const apiRouter = createApiRouter({ broadcast, weather, schedule, memory, music });
  app.use('/api', apiRouter);

  // Serve static client in production
  if (cfg.nodeEnv === 'production') {
    app.use(express.static('dist/client'));
  }

  const server = http.createServer(app);

  // 7. Setup WebSocket
  createWsHandler(server, eventBus);

  // 8. Start listening
  server.listen(cfg.port, cfg.host, () => {
    log.info(`Server listening at http://${cfg.host}:${cfg.port}`);
    eventBus.emit('system:ready', {});

    // 9. Auto-start broadcast
    broadcast.start().catch((e) => log.error('Broadcast start failed:', e));
  });

  // 10. Graceful shutdown
  const shutdown = async () => {
    log.info('Shutting down...');
    eventBus.emit('system:shutdown', {});
    for (const m of modules) {
      await m.shutdown().catch((e) => log.error(`Shutdown failed: ${m.name}`, e));
    }
    server.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  log.error('Fatal startup error:', err);
  process.exit(1);
});
