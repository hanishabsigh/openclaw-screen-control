import SwiftUI

@main
struct OpenClawScreenControlApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) var appDelegate
    
    var body: some Scene {
        WindowGroup {
            EmptyView()
        }
        .windowStyle(.hiddenTitleBar)
    }
}

// MARK: - App Delegate

class AppDelegate: NSObject, NSApplicationDelegate {
    var statusItem: NSStatusItem?
    var screenCapture: ScreenCapture?
    var gateway: OpenClawGateway?
    var menuController: MenuBarController?
    
    func applicationDidFinishLaunching(_ notification: Notification) {
        // Hide dock icon
        NSApplication.shared.setActivationPolicy(.accessory)
        
        // Initialize components
        gateway = OpenClawGateway()
        screenCapture = ScreenCapture(gateway: gateway!)
        
        // Setup menu bar
        setupMenuBar()
        
        // Request screen recording permission
        ScreenCapture.requestPermission()
        
        // Close the default window
        if let window = NSApplication.shared.windows.first {
            window.close()
        }
    }
    
    private func setupMenuBar() {
        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        
        if let button = statusItem?.button {
            button.image = NSImage(systemSymbolName: "rectangle.on.rectangle", accessibilityDescription: "Screen Control")
            button.image?.size = NSSize(width: 18, height: 18)
        }
        
        menuController = MenuBarController(
            screenCapture: screenCapture!,
            gateway: gateway!
        )
        
        statusItem?.menu = menuController?.buildMenu()
    }
    
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        return false
    }
}

// MARK: - Menu Bar Controller

class MenuBarController {
    let screenCapture: ScreenCapture
    let gateway: OpenClawGateway
    
    init(screenCapture: ScreenCapture, gateway: OpenClawGateway) {
        self.screenCapture = screenCapture
        self.gateway = gateway
    }
    
    func buildMenu() -> NSMenu {
        let menu = NSMenu()
        
        // Status item
        let statusItem = NSMenuItem()
        statusItem.title = "🔴 Offline"
        statusItem.isEnabled = false
        menu.addItem(statusItem)
        
        menu.addItem(NSMenuItem.separator())
        
        // Start/Stop toggle
        let toggleItem = NSMenuItem(
            title: "Start Streaming",
            action: #selector(toggleStreaming),
            keyEquivalent: ""
        )
        toggleItem.target = self
        toggleItem.tag = 1 // 1 = stop action
        menu.addItem(toggleItem)
        
        // Settings
        let settingsItem = NSMenuItem(
            title: "Settings",
            action: #selector(openSettings),
            keyEquivalent: ","
        )
        settingsItem.target = self
        menu.addItem(settingsItem)
        
        menu.addItem(NSMenuItem.separator())
        
        // About
        let aboutItem = NSMenuItem(
            title: "About OpenClaw Screen Control",
            action: #selector(showAbout),
            keyEquivalent: ""
        )
        aboutItem.target = self
        menu.addItem(aboutItem)
        
        // Quit
        let quitItem = NSMenuItem(
            title: "Quit",
            action: #selector(quit),
            keyEquivalent: "q"
        )
        quitItem.target = self
        menu.addItem(quitItem)
        
        return menu
    }
    
    @objc func toggleStreaming() {
        if screenCapture.isStreaming {
            screenCapture.stopStreaming()
        } else {
            screenCapture.startStreaming()
        }
    }
    
    @objc func openSettings() {
        NSWorkspace.shared.open(URL(fileURLWithPath: "/Applications/System Preferences.app"))
    }
    
    @objc func showAbout() {
        let alert = NSAlert()
        alert.messageText = "OpenClaw Screen Control"
        alert.informativeText = "Version 1.0.0\n\nPrivacy-first screen sharing for OpenClaw.\nEnd-to-end encrypted, no cloud storage."
        alert.runModal()
    }
    
    @objc func quit() {
        screenCapture.stopStreaming()
        NSApplication.shared.terminate(nil)
    }
}
