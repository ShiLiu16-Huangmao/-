# ARCHITECTURE.md — Module Boundaries & Data Flow

## Module Map

```
┌─────────────────────────────────────────────────────────┐
│                     Web Client (PWA)                      │
│  React + Zustand + WebSocket                             │
│  Player UI · Preferences · Weather · Schedule · Chat     │
└──────────────────────┬──────────────────────────────────┘
                       │ WebSocket (JSON)
                       │ REST (/api/*)
┌──────────────────────▼──────────────────────────────────┐
│                    API Layer                              │
│  Express routes (REST) + WebSocket server                │
│  Translates HTTP/WS ↔ EventBus events                    │
└──────────────────────┬──────────────────────────────────┘
                       │ EventBus (typed events)
┌──────────────────────▼──────────────────────────────────┐
│              Broadcast Scheduler                         │
│  Orchestrator — the "brain" of the radio                 │
│  Decides: what segment plays next, when to insert        │
│  DJ talk, when to play weather/schedule                  │
└──┬──────────┬──────────┬──────────┬──────────┬──────────┘
   │          │          │          │          │
   ▼          ▼          ▼          ▼          ▼
┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐
│Content│ │Music │ │ TTS  │ │Weather│ │Sched │
│Engine│ │Service│ │Service│ │Service│ │Service│
└──┬───┘ └──────┘ └──┬───┘ └──────┘ └──────┘
   │                 │
   │    ┌────────────┘
   ▼    ▼
┌──────┐ ┌──────┐
│Memory│ │Audio │
│Service│ │Engine│
└──────┘ └──────┘
```

## Module Boundaries

### 1. Broadcast Scheduler (`src/server/modules/broadcast/`)

**Role**: Orchestrator. The only module that knows the "shape" of a broadcast.

**Responsibilities**:
- Maintain the broadcast queue and current state
- Decide segment ordering: music → DJ intro → music → weather → music → schedule → ...
- Adjust pacing based on time of day, user preferences (musicRatio)
- Handle skip/pause/resume
- Emit `broadcast:stateChanged`, `broadcast:segmentStart`, `broadcast:segmentEnd`

**Depends on**: All other modules (via interfaces, injected at construction).

**Does NOT**: Generate content, fetch music, synthesize audio, or touch the database.

### 2. Content Engine (`src/server/modules/content/`)

**Role**: AI script generation. Wraps Claude API.

**Responsibilities**:
- Turn `SegmentContext` into a `Script` (DJ text)
- Prompt engineering for different segment types (greeting, weather, music intro, idle chatter)
- Handle Claude API errors gracefully (fallback templates)

**Depends on**: Config (for API key). No other modules.

**Does NOT**: Know about broadcast flow, music selection, or audio playback.

### 3. Music Service (`src/server/modules/music/`)

**Role**: Music catalog. Wraps NetEase Cloud Music API.

**Responsibilities**:
- Search tracks, fetch playlists, get daily recommendations
- Cache track metadata + URLs in SQLite
- Return `Track` objects with playable URLs

**Depends on**: Config (for NetEase cookie), Database.

**Does NOT**: Play music, generate content, or know about broadcasts.

### 4. TTS Service (`src/server/modules/tts/`)

**Role**: Text-to-speech. Wraps Fish Audio API.

**Responsibilities**:
- Convert `Script` text → `AudioChunk` (MP3 ArrayBuffer)
- Support streaming mode for low-latency playback
- Voice selection, speed/pitch control
- Prewarm connection for faster first response

**Depends on**: Config (for API key).

**Does NOT**: Generate scripts, play audio, or manage playback state.

### 5. Weather Service (`src/server/modules/weather/`)

**Role**: Weather data. Wraps OpenWeatherMap API.

**Responsibilities**:
- Fetch current weather + 3-day forecast
- Cache results with TTL (10 min default)
- Location update support

**Depends on**: Config (for API key + location).

**Does NOT**: Generate weather scripts (that's ContentEngine's job).

### 6. Schedule Service (`src/server/modules/schedule/`)

**Role**: Calendar. Local event storage.

**Responsibilities**:
- CRUD calendar events in SQLite
- Today summary, upcoming events queries
- Optional iCal import

**Depends on**: Database.

**Does NOT**: Generate schedule scripts (that's ContentEngine's job).

### 7. Memory Service (`src/server/modules/memory/`)

**Role**: Long-term user data. Preferences + conversation log.

**Responsibilities**:
- Store/retrieve user preferences
- Maintain conversation history (Claude context window)
- Auto-trim old conversations
- Key-value memory for arbitrary data
- Session statistics

**Depends on**: Database, EventBus (emits `user:preferencesUpdated`).

**Does NOT**: Generate content or make decisions — it's pure storage + retrieval.

### 8. Audio Engine (`src/server/modules/audio/`)

**Role**: Playback pipeline. Mixing, sequencing, streaming.

**Responsibilities**:
- Play audio chunks sequentially
- Crossfade between tracks
- Background music mixing (post-MVP)
- Volume control
- Emit `audio:playbackEnd` when a chunk finishes

**Depends on**: Nothing external.

**Does NOT**: Know about broadcast structure, music sources, or TTS.

### Core Infrastructure

| Component | Path | Role |
|-----------|------|------|
| EventBus | `src/server/core/event-bus.ts` | Typed event emitter singleton. All inter-module communication. |
| Config | `src/server/core/config.ts` | `.env` loader + typed access. |
| Database | `src/server/core/database.ts` | SQLite connection + schema migrations. |

## Data Flow

### Primary Flow: Broadcast Loop

```
BroadcastScheduler.start()
  │
  ├─1─→ MemoryService.getPreferences()       → UserPreferences
  ├─2─→ ContentEngine.generateGreeting(prefs) → Script
  ├─3─→ TTSService.synthesize(script.text)   → AudioChunk
  ├─4─→ AudioEngine.play(chunk)              → playback
  │     emit: broadcast:segmentStart
  │
  ├─5─→ wait for audio:playbackEnd event
  │
  ├─6─→ MusicService.getRecommendations()    → Track[]
  ├─7─→ ContentEngine.generateMusicIntro()   → Script
  ├─8─→ TTSService.synthesize(intro)         → AudioChunk
  ├─9─→ AudioEngine.play(intro)              → playback
  │
  ├─10→ AudioEngine.play(musicTrack.url)     → playback
  │     emit: broadcast:segmentStart
  │
  ├─11→ wait for audio:playbackEnd
  │
  ├─12→ (every ~30 min) WeatherService.getCurrentWeather()
  ├─13→ ContentEngine.generateWeatherBriefing()
  ├─14→ TTSService.synthesize() → AudioEngine.play()
  │
  └─→ loop back to step 5
```

### User Interaction Flow

```
Client (WebSocket)         API/WS Layer           EventBus           Modules
     │                         │                     │                  │
     ├─ {type:"skip"} ────────►│                     │                  │
     │                         ├─ emit user:skip ───►│                  │
     │                         │                     ├─ Broadcast       │
     │                         │                     │  .skip()         │
     │                         │                     │  emit broadcast: │
     │                         │                     │  stateChanged    │
     │                         │◄────────────────────┤                  │
     │◄─ {type:"state"} ──────┤                     │                  │
```

### Preferences Update Flow

```
Client                  API              MemoryService         EventBus
  │                      │                    │                   │
  ├─ PATCH /preferences ─►                     │                   │
  │                      ├─ updatePreferences()►                   │
  │                      │                    ├─ SQLite UPSERT     │
  │                      │                    ├─ emit user:        │
  │                      │                    │  preferencesUpdated│
  │                      │                    │  ──────────────────►
  │                      │                    │                   ├─ Broadcast
  │                      │                    │                   │  (adjusts
  │                      │                    │                   │   behavior)
  │◄─ 200 {data:prefs} ──┤                    │                   │
```

## MVP Development Order

### Phase 1: Skeleton (current state)
- [x] Project scaffold, config, TS setup
- [x] All type definitions and module interfaces
- [x] Core infrastructure (EventBus, Config, Database)
- [x] All module skeletons with factory functions
- [x] Express + WebSocket server
- [x] React PWA shell with player UI
- [x] Server entry point with boot sequence

### Phase 2: Core Loop (next — get sound playing)
- [ ] Implement ContentEngine with real Claude API calls
- [ ] Implement TTSService with real Fish Audio API
- [ ] Implement AudioEngine playback pipeline (server-side)
- [ ] Implement BroadcastScheduler basic loop (greeting → music → DJ → music)
- [ ] Client: receive and play audio stream via WebSocket
- [ ] **Milestone: AI host speaks + music plays**

### Phase 3: Music Integration
- [ ] Implement MusicService NetEase API integration
- [ ] Music search, playlist fetch, recommendation
- [ ] Music caching in SQLite
- [ ] ContentEngine music intro generation
- [ ] **Milestone: DJ introduces songs, full music+speech flow**

### Phase 4: Smart Features
- [ ] Weather Service real API integration
- [ ] Schedule Service with CRUD
- [ ] ContentEngine weather/schedule briefings
- [ ] BroadcastScheduler time-aware programming (morning briefing, evening wind-down)
- [ ] Memory: conversation history used for personalization
- [ ] **Milestone: Context-aware programming with weather + schedule**

### Phase 5: User Experience
- [ ] Client: preference panel (nickname, genres, voice, schedule toggle)
- [ ] Client: weather display, schedule list
- [ ] Client: chat input for talking to the DJ
- [ ] TTS streaming for lower latency
- [ ] Audio crossfade between segments
- [ ] **Milestone: Full interactive radio experience**

### Phase 6: Polish
- [ ] PWA: offline mode with cached music
- [ ] Background music mixing (ambient behind DJ talk)
- [ ] iCal import for schedules
- [ ] Session stats and listening history
- [ ] Multi-voice support, mood detection
- [ ] Mobile notification for schedule reminders
- [ ] **Milestone: Production-quality personal radio**

## Extension Points

The architecture supports these future additions without restructuring:

| Feature | How to add |
|---------|-----------|
| New music source (Spotify, QQ Music) | New module implementing `IMusicService`, swap in BroadcastScheduler deps |
| New TTS provider (Azure, ElevenLabs) | New module implementing `ITTSService` |
| New content source (news, stocks, podcasts) | New module, add to BroadcastScheduler loop |
| Multi-user support | Add user ID to MemoryService, session-scoped state in BroadcastScheduler |
| Remote access | Auth middleware on Express, HTTPS |
| Mobile native app | Reuse all server modules, replace React PWA with React Native |
| Plugin system | Modules register themselves on EventBus with a priority — scheduler auto-discovers |
