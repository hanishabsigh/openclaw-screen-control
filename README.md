# OpenClaw Screen Control

**Real-time remote screen control for OpenClaw agents.** Monitor and control paired macOS/Linux/Windows devices via OpenClaw.

**Status:** MVP development (target: Mar 10, 2026)
**Integration:** OpenClaw nodes API

## Features

- Real-time screen mirroring via WebSocket
- Remote mouse & keyboard control
- Screen-locked mode (view-only)
- Gesture support (swipe, pinch, drag)
- Low-latency video streaming

## Architecture

```
┌─ OpenClaw Gateway
│  └─ nodes.run() → Device agents
│     └─ Screen capture (1080p@30fps)
│     └─ Mouse/keyboard events
│
└─ Web Client
   └─ WebSocket streaming
   └─ Input multiplexer
```

## Quick Start

```bash
npm install
npm run dev
```

## Development

- Node.js 18+
- TypeScript
- React + TailwindCSS

---

**Launch:** MVP by Mar 10, 2026
