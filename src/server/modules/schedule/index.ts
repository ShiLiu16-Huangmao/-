// ─── Schedule Service ───
// Manages calendar events and daily schedule summaries.
// Uses local SQLite storage with optional iCal import.

import type { IScheduleService } from '../../../shared/types/modules.js';
import type { CalendarEvent, ScheduleSummary } from '../../../shared/types/models.js';
import { getDatabase } from '../../core/database.js';
import { createLogger } from '../../../shared/utils/index.js';
import { v4 as uuid } from 'uuid';

const log = createLogger('schedule');

export function createScheduleService(): IScheduleService {
  const db = getDatabase();

  const service: IScheduleService = {
    name: 'ScheduleService',

    async init() {
      log.info('Initialized');
    },

    async shutdown() {
      log.info('Shutdown');
    },

    async healthCheck() {
      return { status: 'ok', latencyMs: 0 };
    },

    async getTodaySummary(): Promise<ScheduleSummary> {
      const now = new Date();
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      const endOfDay = startOfDay + 86_400_000;

      const rows = db
        .prepare(
          `SELECT * FROM calendar_events
           WHERE start_time >= ? AND start_time < ?
           ORDER BY start_time ASC`,
        )
        .all(startOfDay, endOfDay) as Array<Record<string, unknown>>;

      const events = rows.map(mapEvent);
      return {
        date: now.toISOString().split('T')[0],
        events,
        totalEvents: events.length,
        upcoming: events.filter((e) => e.startTime > Date.now()),
      };
    },

    async getUpcomingEvents(hoursAhead = 24): Promise<CalendarEvent[]> {
      const now = Date.now();
      const cutoff = now + hoursAhead * 3_600_000;

      const rows = db
        .prepare(
          `SELECT * FROM calendar_events
           WHERE start_time >= ? AND start_time < ?
           ORDER BY start_time ASC`,
        )
        .all(now, cutoff) as Array<Record<string, unknown>>;

      return rows.map(mapEvent);
    },

    async addEvent(event: Omit<CalendarEvent, 'id' | 'source'>): Promise<CalendarEvent> {
      const fullEvent: CalendarEvent = {
        ...event,
        id: uuid(),
        source: 'local',
      };

      db.prepare(
        `INSERT INTO calendar_events (id, title, description, location, start_time, end_time, is_all_day, source)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        fullEvent.id,
        fullEvent.title,
        fullEvent.description ?? '',
        fullEvent.location ?? '',
        fullEvent.startTime,
        fullEvent.endTime,
        fullEvent.isAllDay ? 1 : 0,
        fullEvent.source,
      );

      log.info(`Event added: ${fullEvent.title}`);
      return fullEvent;
    },

    async removeEvent(id: string): Promise<void> {
      db.prepare('DELETE FROM calendar_events WHERE id = ?').run(id);
      log.info(`Event removed: ${id}`);
    },

    async importFromICal(url: string): Promise<CalendarEvent[]> {
      // iCal import stub — fetch .ics, parse, store
      log.info(`Importing iCal from: ${url}`);
      return [];
    },
  };

  return service;
}

function mapEvent(row: Record<string, unknown>): CalendarEvent {
  return {
    id: row.id as string,
    title: row.title as string,
    description: row.description as string,
    location: row.location as string,
    startTime: row.start_time as number,
    endTime: row.end_time as number,
    isAllDay: (row.is_all_day as number) === 1,
    source: row.source as CalendarEvent['source'],
  };
}
