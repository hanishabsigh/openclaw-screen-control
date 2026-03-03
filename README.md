# OpenClaw Screen Control MVP

**Status:** In Development (Mar 3-10, 2026)  
**Target:** MVP launch Mar 10, 2026

## Overview

Lightweight, privacy-first screen sharing for OpenClaw. Encrypts locally, streams only to your OpenClaw session. No cloud storage. View-only (no remote input control).

### Architecture

```
┌─────────────────────────────────────────────┐
│ SwiftUI Menu Bar App (Mac)                  │
│ - Screen capture @ 2 FPS                    │
│ - Local AES-256-GCM encryption              │
│ - Toggle on/off in system menu              │
└────────────┬────────────────────────────────┘
             │
             ├─→ OpenClaw Session Gateway (WebSocket)
             │   - Authenticate with session token
             │   - Stream encrypted frames
             │   - Ephemeral (no persistence)
             │
             └─→ Windows System Tray (C# skeleton)
                 - Mirror macOS feature set
                 - Compatible encryption
```

## Features

- ✅ **Mac Menu Bar App** (SwiftUI)
  - System menu toggle (on/off)
  - Screen capture at 2 FPS (configurable)
  - Local AES-256-GCM encryption
  - WebSocket streaming to OpenClaw
  
- 🔄 **Windows System Tray** (C# skeleton, ready to expand)
  - Feature parity with Mac
  - CryptoAPI encryption setup
  
- 🔒 **Security**
  - End-to-end encrypted frames
  - No intermediate storage
  - Session-token auth to OpenClaw
  - Ephemeral (frames deleted after streaming)
  
- ⚙️ **Setup**
  - Enable in OpenClaw settings (one-click)
  - Auto-starts menu bar app on login
  - No additional configuration needed

## Directory Structure

```
openclaw-screen-control/
├── mac/                          # SwiftUI app
│   ├── OpenClawScreenControl/
│   │   ├── App.swift
│   │   ├── AppDelegate.swift
│   │   ├── MenuBar.swift
│   │   ├── ScreenCapture.swift
│   │   ├── Encryption.swift
│   │   ├── OpenClawGateway.swift
│   │   ├── Models.swift
│   │   └── Assets.xcassets/
│   └── OpenClawScreenControl.xcodeproj
│
├── windows/                      # C# system tray
│   ├── OpenClawScreenControl/
│   │   ├── Program.cs
│   │   ├── MainWindow.cs
│   │   ├── SystemTray.cs
│   │   ├── ScreenCapture.cs
│   │   ├── Encryption.cs
│   │   └── OpenClawGateway.cs
│   └── OpenClawScreenControl.csproj
│
├── gateway/                      # OpenClaw integration layer
│   ├── screen-control.proto      # gRPC/protobuf definitions
│   ├── server.go                 # OpenClaw daemon integration
│   └── auth.go
│
├── tests/
│   ├── EncryptionTests.swift
│   └── GatewayTests.swift
│
└── docs/
    ├── ARCHITECTURE.md
    ├── BUILD.md
    └── API.md
```

## Building

### Mac (Development)

```bash
cd mac
xcodebuild -scheme OpenClawScreenControl -configuration Debug -derivedDataPath build
```

### Mac (Release)

```bash
cd mac
xcodebuild -scheme OpenClawScreenControl -configuration Release -derivedDataPath build
# Output: build/Build/Products/Release/OpenClawScreenControl.app
```

### Windows

```bash
cd windows
dotnet build
dotnet publish -c Release
```

## Progress Log

- **Mar 3 (Day 1):** Project setup, Mac app skeleton, encryption layer
- **Mar 4 (Day 2):** Screen capture, WebSocket streaming
- **Mar 5 (Day 3):** Menu bar integration, system tray toggle
- **Mar 6 (Day 4):** OpenClaw gateway integration
- **Mar 7 (Day 5):** Windows app skeleton, testing
- **Mar 8 (Day 6):** Polish, documentation, build instructions
- **Mar 9 (Day 7):** Final testing, MVP release

## Quick Start (User)

1. **Enable in OpenClaw settings:** Settings → Screen Control → Enable
2. **App launches automatically:** Menu bar icon appears (⊡ Screen)
3. **Toggle on/off:** Click menu → "Start Streaming" / "Stop Streaming"
4. **View in OpenClaw:** Dashboard → Screen Control → Live Stream
5. **Stop anytime:** Click menu → "Stop Streaming"

No setup, no configuration, no cloud sync.

## Security Notes

- Frames encrypted with AES-256-GCM before leaving the machine
- OpenClaw decrypts only in your session (user-owned environment)
- No intermediate storage, no CDN, no cloud
- Authentication via OpenClaw session token (same as CLI auth)
- Frames discarded after streaming (ephemeral)

## Next Steps (Post-MVP)

- Streaming resolution options (720p, 1080p, custom)
- Remote pointer sync (view cursor position)
- Bandwidth optimization (H.264 codec vs raw frames)
- Selective area capture (region mode)
- Recording option (local file only)
