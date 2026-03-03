# Architecture - OpenClaw Screen Control

## Overview

OpenClaw Screen Control is a privacy-first screen sharing system for OpenClaw. It consists of three main components:

1. **Client Apps** (Mac/Windows) - Capture, encrypt, and stream
2. **Gateway** (Go/gRPC) - Receive, validate, and manage streams
3. **OpenClaw Integration** - Session auth, user dashboard, live view

---

## System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    OpenClaw Session (User)                 │
│  - Dashboard: Live screen view                             │
│  - Status: Streaming indicator                             │
│  - Controls: Pause/Resume                                  │
└────────────────────┬────────────────────────────────────────┘
                     │
                     │ WebSocket / gRPC
                     ▼
┌─────────────────────────────────────────────────────────────┐
│           OpenClaw Gateway (Server-Side)                    │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ Session Manager                                     │   │
│  │  - Auth via session token                          │   │
│  │  - Track connected clients                         │   │
│  │  - Route frames to user session                    │   │
│  └─────────────────────────────────────────────────────┘   │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ Frame Handler                                       │   │
│  │  - Receive encrypted frames                        │   │
│  │  - Validate frame integrity                        │   │
│  │  - Buffer for playback                             │   │
│  │  - Send ACK/control signals                        │   │
│  └─────────────────────────────────────────────────────┘   │
└────────────────────┬────────────────────────────────────────┘
                     │
           ┌─────────┴─────────┐
           ▼                   ▼
     ┌──────────────┐     ┌──────────────┐
     │  Mac Menu    │     │  Windows     │
     │  Bar App     │     │  System Tray │
     └──────────────┘     └──────────────┘
```

---

## Component Details

### Mac App (SwiftUI)

**File Structure:**
```
mac/OpenClawScreenControl/
├── App.swift              # Main app entry, menu bar setup
├── ScreenCapture.swift    # Display enumeration, frame capture
├── Encryption.swift       # AES-256-GCM using CryptoKit
├── OpenClawGateway.swift  # WebSocket to OpenClaw daemon
├── Models.swift           # Data structures & preferences
└── Assets.xcassets/       # Icons, assets
```

**Flow:**
1. User clicks "Start Streaming" in menu bar
2. `ScreenCapture` starts capture loop (2 FPS, 500ms interval)
3. Each frame is JPEG-compressed (80% quality)
4. `Encryption` encrypts with AES-256-GCM
5. `OpenClawGateway` sends encrypted frame to OpenClaw WebSocket
6. Gateway responds with ACK or control signal (pause/resume)
7. Loop continues until user clicks "Stop Streaming"

**Screen Capture:**
```swift
// Every 500ms (2 FPS)
let image = captureDisplay(mainDisplay)  // CGDisplayCreateImage
let jpegData = image.jpegData(compressionQuality: 0.8)
let encryptedFrame = encryptionManager.encryptFrame(jpegData)
gateway.sendFrame(encryptedFrame)
```

**Encryption:**
```
[Plain JPEG Data] → AES-256-GCM → [Ciphertext + Tag + Nonce]
                                     (sent over WebSocket)
```

**Key Points:**
- Menu bar app (no dock icon)
- Requires screen recording permission (requested on startup)
- Reads session token from ~/.openclaw/config.json
- Ephemeral: frames deleted after transmission

---

### Windows App (C#/.NET)

**File Structure:**
```
windows/
├── Program.cs                    # Entry point
├── SystemTrayApp.cs              # System tray UI & lifecycle
├── ScreenCapture.cs              # GDI+ screen capture
├── Encryption.cs                 # AES-GCM via System.Security.Cryptography
├── OpenClawGateway.cs            # WebSocket client
└── OpenClawScreenControl.csproj  # Project file
```

**Flow:**
1. App starts → System tray icon appears
2. Connect to OpenClaw WebSocket (auth via session token)
3. User clicks "Start Streaming"
4. `ScreenCapture` captures screen using GDI+ (2 FPS)
5. Frames are JPEG-compressed and encrypted
6. `OpenClawGateway` sends over WebSocket
7. Receive ACKs and control signals
8. Stop on user request or connection loss

**Screen Capture (GDI+):**
```csharp
var bounds = Screen.PrimaryScreen.Bounds;
var screenshot = new Bitmap(bounds.Width, bounds.Height);
graphics.CopyFromScreen(bounds.Location, Point.Empty, bounds.Size, ...);
```

**Key Points:**
- System tray app (no window)
- Auto-starts via Windows Registry startup key
- Same encryption as Mac
- Async WebSocket for non-blocking sends

---

### Gateway (Go/gRPC)

**Files:**
```
gateway/
├── screen-control.proto  # Service definitions
└── server.go            # Implementation
```

**gRPC Service:**
```protobuf
service ScreenControlService {
  rpc StreamFrames(stream FramePacket) returns (stream StreamResponse);
  rpc GetStatus(StatusRequest) returns (StatusResponse);
  rpc PauseStream(PauseRequest) returns (PauseResponse);
  rpc ResumeStream(ResumeRequest) returns (ResumeResponse);
}
```

**Session Management:**
```go
type StreamSession struct {
  SessionID     string
  Connected     bool
  FrameCount    uint64
  BytesReceived uint64
  LastFrameTime time.Time
}
```

**Frame Validation:**
- Extract nonce (12 bytes) and authentication tag (16 bytes)
- Decrypt frame (optional, for integrity check)
- Track statistics (frames/sec, bytes/sec)
- Send ACK with frame ID

**Key Points:**
- Receives encrypted frames (no decryption required)
- Routes to user's OpenClaw session
- Manages pause/resume lifecycle
- Tracks per-session metrics

---

## Data Flow

### Frame Transmission

```
Client Side:
┌─────────────────────────────────────┐
│ Screen Capture (2 FPS, 500ms)      │
│ Resolution: Full screen            │
│ Format: RGB/BGRA bitmap            │
└────────┬────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────┐
│ JPEG Compression (80% quality)      │
│ Output: 50-200 KB/frame             │
└────────┬────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────┐
│ AES-256-GCM Encryption              │
│ Key: 32 bytes (256-bit)             │
│ IV/Nonce: 12 bytes (random)         │
│ Auth Tag: 16 bytes                  │
└────────┬────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────┐
│ WebSocket Message (Binary)          │
│ Format: [Ciphertext + Tag + Nonce]  │
│ Size: ~50-200 KB                    │
└────────┬────────────────────────────┘
         │
         ▼
Server Side (Gateway):
┌─────────────────────────────────────┐
│ Receive Frame                       │
│ Extract nonce, tag, ciphertext      │
└────────┬────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────┐
│ (Optional) Validate Decryption      │
│ Verify HMAC tag for integrity       │
└────────┬────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────┐
│ Route to User Session               │
│ Buffer for playback                 │
│ Send ACK                            │
└─────────────────────────────────────┘
```

---

## Encryption Details

### AES-256-GCM

**Why GCM?**
- Provides both confidentiality (AES) and authenticity (HMAC)
- Prevents tampering (any bit change fails decryption)
- Standard for modern systems (TLS 1.3 uses GCM)

**Key Generation:**
- 256-bit random key (32 bytes) generated per session
- Stored in app memory only (ephemeral)

**Per-Frame Nonce:**
- 96-bit (12 bytes) random nonce per frame
- Prevents replay attacks
- Appended to ciphertext

**Ciphertext Format:**
```
[Ciphertext] + [Auth Tag (16 bytes)] + [Nonce (12 bytes)]
```

**Example Sizes:**
- 1920x1080 JPEG @ 80% → ~120 KB
- After GCM encryption → ~120 KB (+ 28 bytes overhead)

---

## Authentication

### Session Token

1. User runs `openclaw login` → creates token
2. Token stored in `~/.openclaw/config.json`
3. App reads token on startup
4. Token sent in `Authorization: Bearer <token>` header
5. OpenClaw gateway validates token

### Flow

```
Client App:
1. Load config → Extract session_token
2. Connect WebSocket with Authorization header
3. Server validates token
4. If valid: accept connection, create session
5. If invalid: reject with 401

Server (Gateway):
1. Validate token against OpenClaw auth service
2. Map token to user session
3. Accept/reject connection
```

---

## Performance Targets

### CPU

- Mac: <10% CPU (2 FPS capture + encryption)
- Windows: <10% CPU (same)
- Gateway: <5% CPU per stream

### Memory

- Client app: 50-100 MB (Swift/C# runtime + frame buffers)
- Gateway: 5-10 MB per session

### Network

- 2 FPS @ 80% JPEG @ 1920x1080
- ~120 KB/frame × 2 frames/sec = 240 KB/sec = ~1.9 Mbps
- With AES overhead: ~2 Mbps
- Typical: 100-200 Kbps depending on screen content

### Latency

- Screen capture → Compression: ~100ms
- Encryption: ~20ms
- Network transit: ~10-50ms (varies)
- Total: ~150-200ms (typical)

---

## Security Considerations

### Threat Model

**Threat 1: Network Eavesdropping**
- Mitigation: AES-256-GCM encryption
- All frames encrypted before leaving device

**Threat 2: Man-in-the-Middle (MITM)**
- Mitigation: WebSocket Secure (WSS) + certificate validation
- (Post-MVP: implement WSS/TLS)

**Threat 3: Session Hijacking**
- Mitigation: Session token auth
- Tokens are user-owned, not stored on server

**Threat 4: Malicious Client**
- Mitigation: Encryption key generation at client
- Server never has plaintext frames

### Non-Threats

- Cloud data leakage: Not applicable (no cloud)
- Server-side decryption: Not applicable (server doesn't decrypt)
- Frame persistence: Not applicable (ephemeral)

---

## Future Enhancements

### MVP+ (Post-Launch)

1. **Resolution Scaling**
   - Detect network condition
   - Auto-scale resolution for bandwidth
   - Options: 25%, 50%, 100%

2. **Hardware Acceleration**
   - Mac: Use Metal framework for capture
   - Windows: Use DXGI (DirectX) for faster capture

3. **Codec Selection**
   - Option 1: JPEG (current, high quality)
   - Option 2: VP8/VP9 (lower bandwidth)
   - Option 3: H.264 (hardware acceleration)

4. **Remote Pointer**
   - Stream cursor position separately
   - Show other users' pointers

5. **Recording**
   - Local file recording (client-side only)
   - No cloud storage

6. **Settings Dialog**
   - Quality slider
   - Frame rate selector
   - Auto-start toggle

---

## Testing Strategy

### Unit Tests

- Encryption/decryption round-trip
- Frame validation (malformed data)
- Session creation/cleanup

### Integration Tests

- Client ↔ Gateway communication
- WebSocket message framing
- Error handling (network loss, etc.)

### Load Tests

- 100 frames/sec (stress test)
- Multiple concurrent sessions
- High-resolution screens (4K+)

### Security Tests

- Nonce collision detection
- Key derivation validation
- Authentication bypass attempts

---

## Deployment

### Client Apps

**Mac:**
- Distribute as .app bundle
- Sign for Gatekeeper
- Enable auto-launch via LaunchAgent

**Windows:**
- Distribute as .msi or standalone .exe
- Enable auto-start via Registry

### Gateway

- Deploy to OpenClaw daemon
- Listen on `127.0.0.1:8545`
- Integrate with session manager

---

## References

- [AES-GCM (NIST)](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-38d.pdf)
- [CryptoKit (Apple)](https://developer.apple.com/documentation/cryptokit)
- [System.Security.Cryptography (Microsoft)](https://docs.microsoft.com/en-us/dotnet/api/system.security.cryptography)
- [gRPC (Google)](https://grpc.io/)
