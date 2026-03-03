# API Documentation - OpenClaw Screen Control

## WebSocket API (Client ↔ Gateway)

### Authentication

**Connection Header:**
```
Authorization: Bearer <session_token>
```

**Example:**
```
ws://127.0.0.1:8545/screen-control
Headers: Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

---

## Message Types

### FramePacket (Client → Server)

**Purpose:** Send encrypted screen frame

**JSON Schema:**
```json
{
  "type": "frame",
  "data": "<base64-encoded-encrypted-data>",
  "timestamp": 1709532600000,
  "sequence_number": 1234,
  "session_id": "<token>"
}
```

**Fields:**
- `type` (string): Always "frame"
- `data` (string): Base64-encoded encrypted frame
  - Format: `[ciphertext] + [tag (16)] + [nonce (12)]`
  - Max size: 5 MB (configurable)
- `timestamp` (int64): Unix timestamp in milliseconds
- `sequence_number` (uint32): Frame counter (for ordering)
- `session_id` (string): OpenClaw session token

**Example:**
```json
{
  "type": "frame",
  "data": "JF9TaGg6RjI4NF9rZXk9V2F4RVVtR0VjUjdsaTQxU0puTjU3cHNzWWNHQUp3ZzJXMHA1RHduTUhhMGt0VWhlajdFVHBWMHN6TjU3cHNzWWNHQUp3ZzJXMHA1RHduTUhhMGt0VQ==",
  "timestamp": 1709532600123,
  "sequence_number": 1,
  "session_id": "sess_abc123..."
}
```

---

### StreamResponse (Server → Client)

**Purpose:** Acknowledge frame receipt and provide control signals

**JSON Schema:**
```json
{
  "status": "ok",
  "message": "Frame received",
  "frame_id": "sess_123_frame_1",
  "received_at": 1709532600125
}
```

**Fields:**
- `status` (string): "ok" or "error"
- `message` (string, optional): Status message
- `frame_id` (string): Unique frame identifier for tracking
- `received_at` (int64): Server timestamp when received

**Example (Success):**
```json
{
  "status": "ok",
  "message": null,
  "frame_id": "sess_abc123_1",
  "received_at": 1709532600125
}
```

**Example (Error):**
```json
{
  "status": "error",
  "message": "Invalid encryption tag",
  "frame_id": null,
  "received_at": 1709532600125
}
```

---

### Control Signals (Server → Client)

#### Pause Signal

**Purpose:** Pause streaming (e.g., bandwidth throttling, user request)

**JSON:**
```json
{
  "type": "pause",
  "message": "Network bandwidth limit exceeded"
}
```

**Client Action:** Stop capturing frames, keep connection open

#### Resume Signal

**Purpose:** Resume streaming

**JSON:**
```json
{
  "type": "resume",
  "message": "Bandwidth restored"
}
```

**Client Action:** Restart frame capture loop

---

## gRPC Service (Gateway Internal)

### ScreenControlService

#### StreamFrames

**Bidirectional Stream:** Client streams frames, server streams responses

```protobuf
rpc StreamFrames(stream FramePacket) returns (stream StreamResponse);
```

#### GetStatus

**Unary RPC:** Query session status

```protobuf
rpc GetStatus(StatusRequest) returns (StatusResponse);
```

**Request:**
```json
{
  "session_id": "sess_abc123..."
}
```

**Response:**
```json
{
  "is_streaming": true,
  "frames_sent": 234,
  "bytes_encrypted": 45678900,
  "connection_status": "connected",
  "last_frame_time": 1709532600125
}
```

#### PauseStream

**Unary RPC:** Pause stream

```protobuf
rpc PauseStream(PauseRequest) returns (PauseResponse);
```

#### ResumeStream

**Unary RPC:** Resume stream

```protobuf
rpc ResumeStream(ResumeRequest) returns (ResumeResponse);
```

---

## Encryption Protocol

### AES-256-GCM

**Parameters:**
- Algorithm: AES-256-GCM
- Key size: 256 bits (32 bytes)
- IV/Nonce size: 96 bits (12 bytes), random per frame
- Authentication tag size: 128 bits (16 bytes)
- Mode: Galois/Counter Mode

**Encryption Process:**

```
Input: JPEG frame data (plaintext)
  ↓
[Random Nonce Generation] → 12 random bytes
  ↓
[AES-GCM Encrypt] with:
  - Key: 32 bytes (session key)
  - Nonce: 12 bytes (random)
  - Plaintext: JPEG data
  - AAD: None (optional)
  ↓
Output: Ciphertext + Authentication Tag (16 bytes) + Nonce (12 bytes)
```

**Decryption Process:**

```
Input: Ciphertext + Tag + Nonce
  ↓
[Parse Components]
  - Ciphertext: data[0:len-28]
  - Tag: data[len-28:len-12]
  - Nonce: data[len-12:]
  ↓
[AES-GCM Decrypt] with:
  - Key: 32 bytes (same session key)
  - Nonce: extracted nonce
  - Ciphertext: extracted ciphertext
  - Tag: extracted tag
  ↓
[Verify Authentication]
  - If tag valid: success, output plaintext
  - If tag invalid: failure, discard frame
  ↓
Output: JPEG frame data (plaintext)
```

### Example (Python pseudocode)

```python
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
import os

# Encryption
key = os.urandom(32)  # 256-bit key
nonce = os.urandom(12)  # 96-bit nonce
cipher = AESGCM(key)

plaintext = jpeg_frame_data
ciphertext = cipher.encrypt(nonce, plaintext, None)
# ciphertext includes tag automatically

encrypted_frame = ciphertext + nonce

# Decryption
nonce = encrypted_frame[-12:]
ciphertext_with_tag = encrypted_frame[:-12]
cipher = AESGCM(key)

plaintext = cipher.decrypt(nonce, ciphertext_with_tag, None)
```

---

## Configuration

### Client Config (~/.openclaw/config.json)

```json
{
  "session_token": "sess_abc123...",
  "gateway_url": "ws://127.0.0.1:8545/screen-control",
  "frame_rate": 2,
  "quality": 80,
  "enabled": true
}
```

### Gateway Config

```json
{
  "listen_addr": "127.0.0.1:8545",
  "max_frame_size": 5242880,
  "session_timeout": 3600,
  "max_sessions": 100
}
```

---

## Error Codes

### WebSocket Errors

| Code | Meaning | Action |
|------|---------|--------|
| 1000 | Normal closure | Clean disconnect |
| 1001 | Going away | Reconnect with backoff |
| 1002 | Protocol error | Restart app |
| 1003 | Unsupported data | Restart app |
| 1006 | Abnormal closure | Reconnect |
| 4000 | Invalid token | Re-authenticate |
| 4001 | Token expired | Refresh token |
| 4002 | Session not found | Create new session |

### Frame Validation Errors

| Error | Cause | Resolution |
|-------|-------|-----------|
| Invalid encryption tag | Corrupted frame | Resend frame |
| Invalid nonce size | Malformed packet | Reconnect |
| Frame too large | Exceeds max size | Reduce resolution |
| Decryption failed | Wrong key | Restart session |

---

## Rate Limiting

**Default Limits:**
- 2 frames per second (500ms interval)
- Max 5 MB per frame
- Max 100 Mbps per session (burst)

**Behavior:**
- Excess frames dropped with warning
- Server sends `pause` signal if rate exceeded

---

## Performance Metrics

### Latency

- Screen capture → JPEG: ~50-100ms
- JPEG → Encryption: ~20-30ms
- Network transit: ~10-50ms (varies)
- **Total:** 80-180ms typical

### Throughput

- 2 FPS @ 80% JPEG quality
- Typical frame size: 80-200 KB
- Bandwidth: 200 KB/sec = 1.6 Mbps typical
- Range: 100-500 Kbps depending on content

### Frame Ordering

- Client sends sequence_number (uint32)
- Server tracks and orders frames
- Receiver can detect dropped/duplicate frames

---

## Testing

### Test Frame Transmission

```bash
# Send frame packet
wscat -c "ws://127.0.0.1:8545/screen-control" \
  --header "Authorization: Bearer <token>"

# Type (or paste) frame JSON:
{
  "type": "frame",
  "data": "...",
  "timestamp": 1709532600000,
  "sequence_number": 1,
  "session_id": "test"
}
```

### Test Status Endpoint

```bash
grpcurl -plaintext \
  -d '{"session_id": "sess_abc123"}' \
  127.0.0.1:8545 \
  screencontrol.ScreenControlService/GetStatus
```

---

## Security Notes

1. **Transport Security:** Currently unencrypted WebSocket. Post-MVP: WSS with TLS
2. **Authentication:** Session token required (from `openclaw login`)
3. **Authorization:** User can only access own session
4. **Frame Encryption:** AES-256-GCM (confidentiality + integrity)
5. **No Decryption on Server:** Server never decrypts frames (pass-through only)

---

## Compatibility

- **macOS:** 11.0+
- **Windows:** 10+
- **Go Runtime:** 1.19+
- **Protobuf:** 3.0+
