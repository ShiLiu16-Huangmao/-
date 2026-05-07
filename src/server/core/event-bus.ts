// ─── Core: Event Bus singleton ───
// All module communication flows through this bus.
// Modules never import each other directly.

import { TypedEventEmitter } from '../../shared/utils/index.js';
import type { EventMap } from '../../shared/types/events.js';

export type AppEventBus = TypedEventEmitter<EventMap>;

let bus: AppEventBus | null = null;

export function getEventBus(): AppEventBus {
  if (!bus) {
    bus = new TypedEventEmitter<EventMap>();
  }
  return bus;
}

export function resetEventBus(): void {
  bus?.removeAllListeners();
  bus = null;
}
