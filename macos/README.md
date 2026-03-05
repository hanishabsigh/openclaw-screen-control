# OpenClaw Screen Control - macOS App

Native macOS menu bar application for remote screen control.

## Features

- **Menu Bar Integration**: Runs as a lightweight menu bar app
- **Node Status Display**: Shows available OpenClaw nodes in real-time
- **WebSocket Connection**: Connects to web server for screen streaming
- **Native Performance**: Swift + SwiftUI for native macOS experience

## Architecture

```
Menu Bar App (Swift/SwiftUI)
  └─ MenuBarExtra
  └─ Node Status Display
  └─ WebSocket Client
      └─ Web Server (WebSocket endpoint)
          └─ OpenClaw Gateway
              └─ Remote Nodes
```

## Building

### Prerequisites
- macOS 13.0+
- Xcode 15.0+
- Swift 5.9+

### Build Steps

1. Open `OpenClawScreenControl.xcodeproj` in Xcode
2. Select "OpenClawScreenControl" scheme
3. Build: `Cmd+B`
4. Run: `Cmd+R`

### Build Command Line

```bash
xcodebuild -scheme OpenClawScreenControl -configuration Release build
```

## Development

The app communicates with the web server via WebSocket:

1. **Connection**: Establishes WebSocket to `ws://localhost:3000/api/ws`
2. **Node Discovery**: Polls for available nodes every 10 seconds
3. **Encryption**: Uses same encryption layer as web client
4. **Command Dispatch**: Routes user actions to selected nodes

## Components

- **App.swift**: Main app entry point, AppState management
- **MenuBarView.swift**: Menu bar UI, node list display
- **WebSocketClient.swift**: WebSocket communication

## Next Steps

- [ ] Screen preview in menu bar
- [ ] Keyboard/mouse control UI
- [ ] Recording UI
- [ ] Session management
- [ ] Settings/preferences
- [ ] Code signing & notarization

## Security

- All data encrypted via TweetNaCl same as web client
- No credentials stored locally
- Communicates only with trusted gateway
- Sandboxed process (can be enabled via entitlements)

## License

Same as parent OpenClaw Screen Control project
