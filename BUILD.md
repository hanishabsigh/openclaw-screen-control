# Build Instructions

## Mac (SwiftUI)

### Prerequisites

- macOS 11.0+
- Xcode 13.0+
- Command line tools: `xcode-select --install`

### Development Build

```bash
cd mac

# Using Swift Package Manager
swift build

# Or using Xcode
open OpenClawScreenControl.xcodeproj
# Then: Product → Build (⌘B)
```

### Release Build

```bash
cd mac

# Using SPM
swift build -c release

# Or using Xcode
open OpenClawScreenControl.xcodeproj
# Then: Product → Archive
# Export to .app bundle
```

### Create Standalone App Bundle

```bash
cd mac
swift build -c release
mkdir -p OpenClawScreenControl.app/Contents/MacOS
cp .build/release/OpenClawScreenControl OpenClawScreenControl.app/Contents/MacOS/
```

### Install as Menu Bar App

```bash
# Copy to Applications
cp -r mac/OpenClawScreenControl.app /Applications/

# Add to login items
launchctl load ~/Library/LaunchAgents/com.openclaw.screencontrol.plist
```

### Debug

```bash
cd mac
swift build -v
# Or enable debug symbols:
swift build -c debug -Xswiftc -g
```

---

## Windows (C# .NET)

### Prerequisites

- Windows 10 or later
- .NET 6.0 SDK or later
- Visual Studio 2022 (optional, or use `dotnet` CLI)

### Development Build

```bash
cd windows

# Build
dotnet build

# Run
dotnet run
```

### Release Build

```bash
cd windows

# Build in Release configuration
dotnet build -c Release

# Publish self-contained executable
dotnet publish -c Release -r win-x64 --self-contained
```

### Output Location

```
windows/bin/Release/net6.0-windows/win-x64/publish/OpenClawScreenControl.exe
```

### Install as System Tray App

1. **Create startup folder entry:**
   ```powershell
   $startupFolder = "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Startup"
   Copy-Item "bin\Release\net6.0-windows\win-x64\publish\OpenClawScreenControl.exe" -Destination "$startupFolder\"
   ```

2. **Or create registry entry for auto-start:**
   ```powershell
   New-Item -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run" -Force
   Set-ItemProperty -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run" -Name "OpenClawScreenControl" -Value "C:\path\to\OpenClawScreenControl.exe"
   ```

### Debug

```bash
cd windows

# Build with debug symbols
dotnet build -c Debug

# Run with logging
dotnet run --configuration Debug
```

---

## Gateway (Go)

### Prerequisites

- Go 1.19+
- protoc (Protocol Buffers compiler)
- protoc-gen-go and protoc-gen-go-grpc plugins

### Install Protobuf Tools

```bash
# macOS
brew install protobuf

# Ubuntu/Debian
sudo apt-get install protobuf-compiler

# Install Go plugins
go install google.golang.org/protobuf/cmd/protoc-gen-go@latest
go install google.golang.org/grpc/cmd/protoc-gen-go-grpc@latest
```

### Generate Code from Proto

```bash
cd gateway

# Generate Go code
protoc --go_out=. --go-grpc_out=. screen-control.proto
```

### Build Server

```bash
cd gateway

go build -o screen-control-server main.go server.go
```

### Run Server

```bash
./screen-control-server -addr=127.0.0.1:8545
```

---

## Testing

### Mac

```bash
cd mac
swift test
```

### Windows

```bash
cd windows
dotnet test
```

### Gateway

```bash
cd gateway
go test ./...
```

---

## Troubleshooting

### Mac

- **"OpenClawScreenControl not found":** Make sure `swift build` succeeded and check `.build/debug/` or `.build/release/`
- **Permission denied:** `chmod +x OpenClawScreenControl.app/Contents/MacOS/OpenClawScreenControl`
- **Screen recording permission:** Go to System Preferences → Security & Privacy → Screen Recording, add app to allowed list

### Windows

- **Assembly not found:** Restore NuGet packages: `dotnet restore`
- **WebSocket error:** Check firewall settings, ensure port 8545 is accessible
- **GCM not available:** Requires .NET 6.0+, update if needed

### Gateway

- **Proto import errors:** Ensure `protoc-gen-go` and `protoc-gen-go-grpc` are in `$PATH`
- **gRPC connection refused:** Check if server is running on the correct address/port

---

## Performance Notes

- **Mac:** 2 FPS = 500ms per frame capture (configurable)
- **JPEG Quality:** 80% compression (configurable in code)
- **Frame Size:** Full screen resolution → JPEG → AES-256-GCM encryption
- **Typical Frame Size:** 50-200 KB per frame (depends on screen content)
- **Network:** Requires ~100-200 Kbps upstream for 2 FPS at 80% quality

---

## Next Steps

1. Build and test locally
2. Verify screen recording permissions granted
3. Check OpenClaw session connectivity
4. Monitor frame delivery stats in server logs
5. Iterate on compression/quality trade-offs
