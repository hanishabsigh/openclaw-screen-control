import Foundation

// MARK: - Configuration

struct ScreenControlConfig: Codable {
    var enabled: Bool = false
    var frameRate: Double = 2.0 // 2 FPS
    var quality: Int = 80 // JPEG quality (0-100)
    var resolutionScale: Double = 1.0 // 0.5 = 50% resolution
    var autostartOnLogin: Bool = true
    var encryptionEnabled: Bool = true
}

// MARK: - Gateway Messages

struct FramePacket: Codable {
    let type: String = "frame"
    let data: String // Base64-encoded encrypted frame
    let timestamp: Int64 // Unix timestamp in milliseconds
    let sequenceNumber: UInt32
    let sessionId: String
}

struct GatewayAuth: Codable {
    let token: String
    let sessionId: String
}

struct GatewayResponse: Codable {
    let status: String // "ok", "error"
    let message: String?
    let frameId: String?
}

// MARK: - Status

struct ScreenControlStatus: Codable {
    let isStreaming: Bool
    let framesSent: UInt64
    let bytesEncrypted: UInt64
    let connectionStatus: String
    let lastFrameTime: Date
}

// MARK: - Preferences

class ScreenControlPreferences: ObservableObject {
    @Published var config: ScreenControlConfig
    
    private static let defaultsKey = "com.openclaw.screen-control.config"
    
    init() {
        if let savedData = UserDefaults.standard.data(forKey: Self.defaultsKey),
           let decoded = try? JSONDecoder().decode(ScreenControlConfig.self, from: savedData) {
            self.config = decoded
        } else {
            self.config = ScreenControlConfig()
        }
    }
    
    func save() {
        if let encoded = try? JSONEncoder().encode(config) {
            UserDefaults.standard.set(encoded, forKey: Self.defaultsKey)
        }
    }
}
