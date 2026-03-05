import SwiftUI

struct MenuBarView: View {
    @EnvironmentObject var appState: AppState
    
    var body: some View {
        VStack(spacing: 12) {
            // Status Section
            HStack {
                Image(systemName: appState.isConnected ? "circle.fill" : "circle")
                    .foregroundColor(appState.isConnected ? .green : .red)
                
                VStack(alignment: .leading) {
                    Text("OpenClaw Screen Control")
                        .font(.headline)
                    Text(appState.statusMessage)
                        .font(.caption)
                        .foregroundColor(.secondary)
                }
                
                Spacer()
            }
            .padding(.vertical, 8)
            
            Divider()
            
            // Nodes Section
            if appState.connectedNodes.isEmpty {
                VStack(spacing: 8) {
                    Image(systemName: "network.slash")
                        .font(.title2)
                        .foregroundColor(.secondary)
                    Text("No nodes available")
                        .font(.caption)
                        .foregroundColor(.secondary)
                }
                .frame(height: 80)
            } else {
                VStack(alignment: .leading, spacing: 6) {
                    Text("Available Nodes")
                        .font(.caption)
                        .foregroundColor(.secondary)
                        .padding(.horizontal, 4)
                    
                    ForEach(appState.connectedNodes) { node in
                        NodeMenuItemView(node: node)
                    }
                }
            }
            
            Divider()
            
            // Settings Section
            HStack(spacing: 12) {
                Button(action: {}) {
                    Image(systemName: "gear")
                    Text("Settings")
                }
                .buttonStyle(.plain)
                
                Spacer()
                
                Button(action: {}) {
                    Image(systemName: "xmark.circle.fill")
                    Text("Quit")
                }
                .buttonStyle(.plain)
            }
            .font(.caption)
        }
        .padding(12)
        .frame(width: 280)
    }
}

struct NodeMenuItemView: View {
    let node: Node
    
    var body: some View {
        HStack(spacing: 8) {
            Circle()
                .fill(node.status == "online" ? Color.green : Color.gray)
                .frame(width: 8, height: 8)
            
            VStack(alignment: .leading, spacing: 2) {
                Text(node.name)
                    .font(.caption)
                    .fontWeight(.medium)
                Text(node.status.capitalized)
                    .font(.system(size: 11))
                    .foregroundColor(.secondary)
            }
            
            Spacer()
            
            Button(action: {}) {
                Image(systemName: "arrow.up.right.square")
                    .font(.caption)
            }
            .buttonStyle(.plain)
        }
        .padding(6)
        .background(Color(.controlBackgroundColor))
        .cornerRadius(4)
    }
}

#Preview {
    MenuBarView()
        .environmentObject({
            let state = AppState()
            state.connectedNodes = [
                Node(id: "1", name: "Mac Mini", status: "online"),
                Node(id: "2", name: "iMac", status: "offline")
            ]
            state.isConnected = true
            return state
        }())
}
