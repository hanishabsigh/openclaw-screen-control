import Foundation

class OpenClawGateway: NSObject, URLSessionWebSocketDelegate {
    private var webSocket: URLSessionWebSocket?
    private var sessionToken: String?
    private var gatewayURL: URL?
    private var isConnected = false
    
    var isAuthenticated: Bool {
        return sessionToken != nil && isConnected
    }
    
    override init() {
        super.init()
        loadCredentials()
    }
    
    // MARK: - Authentication
    
    private func loadCredentials() {
        // Load from ~/.openclaw/config.json or environment
        if let token = ProcessInfo.processInfo.environment["OPENCLAW_SESSION_TOKEN"] {
            self.sessionToken = token
            loadGatewayURL()
            return
        }
        
        // Try to read from openclaw config
        let configPath = FileManager.default.homeDirectoryForCurrentUser
            .appendingPathComponent(".openclaw")
            .appendingPathComponent("config.json")
        
        if let configData = try? Data(contentsOf: configPath),
           let configJSON = try? JSONSerialization.jsonObject(with: configData) as? [String: Any],
           let token = configJSON["session_token"] as? String {
            self.sessionToken = token
            loadGatewayURL()
        }
    }
    
    private func loadGatewayURL() {
        // Default to localhost gateway
        if let url = URL(string: "ws://127.0.0.1:8545/screen-control") {
            self.gatewayURL = url
        }
    }
    
    func authenticate(completion: @escaping (Bool) -> Void) {
        guard let token = sessionToken, let url = gatewayURL else {
            completion(false)
            return
        }
        
        var request = URLRequest(url: url)
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        
        let session = URLSession(configuration: .default, delegate: self, delegateQueue: .main)
        webSocket = session.webSocketTask(with: request)
        webSocket?.resume()
        
        // Wait for connection
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.0) { [weak self] in
            self?.isConnected = true
            completion(true)
        }
    }
    
    // MARK: - Frame Streaming
    
    func sendFrame(_ encryptedFrame: EncryptedFrame, completion: @escaping (Bool) -> Void) {
        guard isConnected, let webSocket = webSocket else {
            completion(false)
            return
        }
        
        do {
            let encoder = JSONEncoder()
            let frameJSON = try encoder.encode(encryptedFrame)
            
            let message = URLSessionWebSocketTask.Message.data(frameJSON)
            webSocket.send(message) { error in
                if let error = error {
                    print("❌ Frame send error: \(error)")
                    completion(false)
                } else {
                    completion(true)
                }
            }
        } catch {
            print("❌ Frame encoding error: \(error)")
            completion(false)
        }
    }
    
    // MARK: - WebSocket Delegate
    
    func urlSession(
        _ session: URLSession,
        webSocketTask: URLSessionWebSocketTask,
        didOpenWithProtocol protocol: String?
    ) {
        print("✅ WebSocket connected to OpenClaw")
        isConnected = true
        receiveMessage()
    }
    
    func urlSession(
        _ session: URLSession,
        webSocketTask: URLSessionWebSocketTask,
        didCloseWith closeCode: URLSessionWebSocketTask.CloseCode,
        reason: Data?
    ) {
        print("⚠️  WebSocket disconnected")
        isConnected = false
    }
    
    private func receiveMessage() {
        guard let webSocket = webSocket else { return }
        
        webSocket.receive { [weak self] result in
            switch result {
            case .success(let message):
                switch message {
                case .data(let data):
                    // Handle incoming messages (e.g., ACKs, control commands)
                    self?.handleMessage(data)
                case .string(let string):
                    print("📨 Received: \(string)")
                @unknown default:
                    break
                }
                
                // Continue listening
                self?.receiveMessage()
                
            case .failure(let error):
                print("❌ WebSocket error: \(error)")
                self?.isConnected = false
            }
        }
    }
    
    private func handleMessage(_ data: Data) {
        // Handle control messages from OpenClaw
        // E.g., ACKs, pause/resume signals, etc.
        if let jsonObject = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
           let messageType = jsonObject["type"] as? String {
            switch messageType {
            case "ack":
                // Frame acknowledged
                break
            case "pause":
                // Pause streaming
                break
            case "resume":
                // Resume streaming
                break
            default:
                break
            }
        }
    }
    
    func disconnect() {
        webSocket?.cancel(with: .goingAway, reason: nil)
        isConnected = false
    }
}

// MARK: - Gateway Protocol

struct ScreenControlMessage: Codable {
    let type: String
    let payload: String?
    
    enum MessageType: String {
        case frame = "frame"
        case ack = "ack"
        case error = "error"
        case pause = "pause"
        case resume = "resume"
    }
}
