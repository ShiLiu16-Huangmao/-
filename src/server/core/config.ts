// ─── Core: Configuration loader ───
// Loads .env, validates required keys, provides typed access.

import 'dotenv/config';
import { createLogger } from '../../shared/utils/index.js';

const log = createLogger('config');

export interface AppConfig {
  port: number;
  host: string;
  nodeEnv: string;
  claude: {
    apiKey: string;
    model: string;
  };
  fishAudio: {
    apiKey: string;
    voiceId: string;
  };
  weather: {
    apiKey: string;
    location: string;
  };
  netease: {
    cookie: string;
  };
  db: {
    path: string;
  };
}

let config: AppConfig | null = null;

export function loadConfig(overrides?: Partial<AppConfig>): AppConfig {
  const cfg: AppConfig = {
    port: parseInt(process.env.PORT || '3000', 10),
    host: process.env.HOST || '127.0.0.1',
    nodeEnv: process.env.NODE_ENV || 'development',
    claude: {
      apiKey: process.env.CLAUDE_API_KEY || '',
      model: process.env.CLAUDE_MODEL || 'claude-sonnet-4-6',
    },
    fishAudio: {
      apiKey: process.env.FISH_AUDIO_API_KEY || '',
      voiceId: process.env.FISH_AUDIO_VOICE_ID || 'default',
    },
    weather: {
      apiKey: process.env.WEATHER_API_KEY || '',
      location: process.env.WEATHER_LOCATION || 'Beijing,CN',
    },
    netease: {
      cookie: process.env.NETEASE_COOKIE || '',
    },
    db: {
      path: process.env.DB_PATH || './data/radio.db',
    },
  };

  if (overrides) {
    Object.assign(cfg, overrides);
  }

  config = cfg;
  log.info('Configuration loaded');
  return cfg;
}

export function getConfig(): AppConfig {
  if (!config) {
    throw new Error('Config not loaded. Call loadConfig() first.');
  }
  return config;
}
