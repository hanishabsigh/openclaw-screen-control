import AppKit
import AVFoundation
import Foundation

class ScreenCapture: NSObject {
    private var displayStream: CGDisplayStream?
    private var isCapturing = false
    private var captureTimer: Timer?
    private let gateway: OpenClawGateway
    private let encryptionManager: EncryptionManager
    private var lastFrameTime: Date = Date()
    
    // Configuration
    let frameRate: Double = 2.0 // 2 FPS = 500ms per frame
    let quality: CGInterpolationQuality = .high
    
    @Published var isStreaming = false {
        didSet {
            updateMenuBar()
        }
    }
    
    init(gateway: OpenClawGateway) {
        self.gateway = gateway
        self.encryptionManager = EncryptionManager()
        super.init()
    }
    
    // MARK: - Public Methods
    
    func startStreaming() {
        guard !isStreaming else { return }
        
        // Verify OpenClaw session is authenticated
        guard gateway.isAuthenticated else {
            showAlert(
                title: "Not Connected",
                message: "Please authenticate with OpenClaw first.\n\nRun: openclaw login"
            )
            return
        }
        
        isStreaming = true
        isCapturing = true
        startCaptureLoop()
        
        print("🟢 Screen streaming started")
    }
    
    func stopStreaming() {
        guard isStreaming else { return }
        
        isStreaming = false
        isCapturing = false
        stopCaptureLoop()
        
        print("🔴 Screen streaming stopped")
    }
    
    // MARK: - Private Methods
    
    private func startCaptureLoop() {
        // Capture every 500ms (2 FPS)
        let interval = 1.0 / frameRate
        
        captureTimer = Timer.scheduledTimer(withTimeInterval: interval, repeats: true) { [weak self] _ in
            self?.captureFrame()
        }
    }
    
    private func stopCaptureLoop() {
        captureTimer?.invalidate()
        captureTimer = nil
    }
    
    private func captureFrame() {
        guard isCapturing else { return }
        
        // Get the main display
        guard let mainDisplay = NSScreen.main?.displayID else {
            print("❌ Failed to get main display")
            return
        }
        
        // Capture the screen
        if let image = captureDisplay(mainDisplay) {
            // Compress to JPEG
            if let jpegData = image.jpegData(compressionQuality: 0.8) {
                // Encrypt frame
                do {
                    let encryptedFrame = try encryptionManager.encryptFrame(jpegData)
                    
                    // Send to gateway
                    gateway.sendFrame(encryptedFrame) { success in
                        if !success {
                            print("⚠️  Failed to send frame")
                        }
                    }
                } catch {
                    print("❌ Encryption error: \(error)")
                }
            }
        }
    }
    
    private func captureDisplay(_ displayID: CGDirectDisplayID) -> NSImage? {
        // Get display bounds
        let displayBounds = CGDisplayBounds(displayID)
        
        // Create image from screen
        guard let cgImage = CGDisplayCreateImage(displayID) else {
            return nil
        }
        
        return NSImage(cgImage: cgImage, size: NSZeroSize)
    }
    
    private func updateMenuBar() {
        let statusText = isStreaming ? "🟢 Streaming" : "🔴 Offline"
        print(statusText)
        
        // Update menu bar status
        // This will be handled by MenuBarController
    }
    
    private func showAlert(title: String, message: String) {
        let alert = NSAlert()
        alert.messageText = title
        alert.informativeText = message
        alert.runModal()
    }
    
    // MARK: - Permissions
    
    static func requestPermission() {
        // Request screen recording permission (macOS 10.15+)
        // This will prompt the user if not already granted
        let task = Process()
        task.executableURL = URL(fileURLWithPath: "/usr/bin/osascript")
        task.arguments = ["-e", "tell application \"System Events\" to keystroke \"g\""]
        
        // Simplified: just attempt to capture and let macOS handle the permission dialog
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
            _ = CGDisplayCreateImage(CGMainDisplayID())
        }
    }
}

// MARK: - Helper Extensions

extension NSScreen {
    var displayID: CGDirectDisplayID? {
        return self.displayID
    }
}

// For older macOS versions, fallback
extension NSScreen {
    @available(macOS 10.13, *)
    var displayID: CGDirectDisplayID? {
        guard let screenNumber = self.deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as? NSNumber else {
            return nil
        }
        return CGDirectDisplayID(screenNumber.uint32Value)
    }
}
