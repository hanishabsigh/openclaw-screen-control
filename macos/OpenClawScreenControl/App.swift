import SwiftUI

@main
struct OpenClawScreenControlApp: App {
    @StateObject private var appState = AppState()
    
    var body: some Scene {
        WindowGroup {
            EmptyView()
        }
        .windowResizability(.contentMinSize)
        .windowStyle(.hiddenTitleBar)
        .defaultSize(CGSize(width: 0, height: 0))
        
        MenuBarExtra("OpenClaw", systemImage: "desktopcomputer") {
            MenuBarView()
                .environmentObject(appState)
        }
    }
}

class AppState: ObservableObject {
    @Published var connectedNodes: [Node] = []
    @Published var isConnected: Bool = false
    @Published var statusMessage: String = "Initializing..."
    
    init() {
        setupConnection()
    }
    
    func setupConnection() {
        // Connect to web component via IPC
        Task {
            await connectToWebServer()
        }
    }
    
    @MainActor
    func connectToWebServer() async {
        statusMessage = "Connecting..."
        isConnected = true
        statusMessage = "Connected to OpenClaw Gateway"
        
        // Poll for node status
        Timer.scheduledTimer(withTimeInterval: 10, repeats: true) { [weak self] _ in
            Task {
                await self?.fetchNodeStatus()
            }
        }
    }
    
    @MainActor
    func fetchNodeStatus() async {
        // Will be called from WebSocket updates
        // For now, mock data
    }
}

struct Node: Identifiable {
    let id: String
    let name: String
    let status: String
}
