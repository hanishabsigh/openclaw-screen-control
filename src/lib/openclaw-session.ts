/**
 * OpenClaw session manager for remote node control
 */

export interface OpenClawNode {
  id: string;
  name: string;
  status: "online" | "offline" | "connecting";
  lastSeen?: number;
  capabilities?: string[];
}

export interface ScreenControlCommand {
  id: string;
  nodeId: string;
  command: "capture" | "record" | "control" | "mouse" | "keyboard";
  args?: Record<string, unknown>;
  timestamp: number;
  encrypted: boolean;
}

export interface CommandResponse {
  commandId: string;
  success: boolean;
  data?: unknown;
  error?: string;
  timestamp: number;
}

/**
 * OpenClaw session manager - manages connections and command routing
 */
export class OpenClawSessionManager {
  private gatewayUrl: string;
  private sessionId: string | null = null;
  private nodes: Map<string, OpenClawNode> = new Map();
  private pendingCommands: Map<string, ScreenControlCommand> = new Map();
  private responseHandlers: Map<string, (response: CommandResponse) => void> = new Map();

  constructor(gatewayUrl: string) {
    this.gatewayUrl = gatewayUrl;
  }

  /**
   * Initialize session with OpenClaw gateway
   */
  async initialize(sessionToken?: string): Promise<void> {
    try {
      const response = await fetch(`${this.gatewayUrl}/api/sessions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(sessionToken && { Authorization: `Bearer ${sessionToken}` }),
        },
        body: JSON.stringify({
          type: "screen-control",
          platform: this.detectPlatform(),
          capabilities: ["screen-capture", "screen-record", "mouse-control"],
        }),
      });

      if (!response.ok) {
        throw new Error(`Session init failed: ${response.statusText}`);
      }

      const data = await response.json();
      this.sessionId = data.sessionId;
      console.log("[OpenClaw] Session initialized:", this.sessionId);

      // Start polling for available nodes
      this.pollAvailableNodes();
    } catch (error) {
      console.error("[OpenClaw] Initialization failed:", error);
      throw error;
    }
  }

  /**
   * Detect platform
   */
  private detectPlatform(): string {
    if (typeof navigator === "undefined") return "unknown";
    const ua = navigator.userAgent.toLowerCase();
    if (ua.includes("mac")) return "macos";
    if (ua.includes("linux")) return "linux";
    if (ua.includes("windows") || ua.includes("win")) return "windows";
    return "unknown";
  }

  /**
   * Poll for available OpenClaw nodes
   */
  private async pollAvailableNodes(): Promise<void> {
    if (!this.sessionId) return;

    try {
      const response = await fetch(
        `${this.gatewayUrl}/api/sessions/${this.sessionId}/nodes`,
        {
          headers: { Authorization: `Bearer ${this.sessionId}` },
        }
      );

      if (!response.ok) throw new Error("Failed to fetch nodes");

      const data = await response.json();
      this.nodes.clear();
      data.nodes.forEach((node: OpenClawNode) => {
        this.nodes.set(node.id, node);
      });

      console.log("[OpenClaw] Available nodes:", Array.from(this.nodes.values()).map(n => n.name));
    } catch (error) {
      console.error("[OpenClaw] Node polling failed:", error);
    }

    setTimeout(() => this.pollAvailableNodes(), 10000);
  }

  /**
   * Get list of available nodes
   */
  getAvailableNodes(): OpenClawNode[] {
    return Array.from(this.nodes.values()).filter((n) => n.status === "online");
  }

  /**
   * Send command to node
   */
  async sendCommand(nodeId: string, command: ScreenControlCommand): Promise<CommandResponse> {
    if (!this.sessionId) {
      throw new Error("Session not initialized");
    }

    const node = this.nodes.get(nodeId);
    if (!node || node.status !== "online") {
      throw new Error(`Node ${nodeId} is offline`);
    }

    this.pendingCommands.set(command.id, command);

    try {
      const response = await fetch(`${this.gatewayUrl}/api/sessions/${this.sessionId}/commands`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.sessionId}`,
        },
        body: JSON.stringify({
          commandId: command.id,
          nodeId,
          command: command.command,
          args: command.args,
          encrypted: command.encrypted,
          timestamp: command.timestamp,
        }),
      });

      if (!response.ok) {
        throw new Error(`Command failed: ${response.statusText}`);
      }

      const data = await response.json();

      if (data.response) {
        return data.response;
      }

      // Wait for async response
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          this.responseHandlers.delete(command.id);
          reject(new Error("Command timeout"));
        }, 30000);

        this.responseHandlers.set(command.id, (response) => {
          clearTimeout(timeout);
          this.responseHandlers.delete(command.id);
          resolve(response);
        });
      });
    } catch (error) {
      this.pendingCommands.delete(command.id);
      throw error;
    }
  }

  /**
   * Handle response from OpenClaw node
   */
  handleNodeResponse(response: CommandResponse): void {
    const handler = this.responseHandlers.get(response.commandId);
    if (handler) {
      handler(response);
    }
    this.pendingCommands.delete(response.commandId);
  }

  /**
   * Capture screen from node
   */
  async captureScreen(nodeId: string): Promise<Buffer> {
    const command: ScreenControlCommand = {
      id: `capture-${Date.now()}`,
      nodeId,
      command: "capture",
      timestamp: Date.now(),
      encrypted: true,
    };

    const response = await this.sendCommand(nodeId, command);
    if (!response.success || !response.data) {
      throw new Error(response.error || "Capture failed");
    }
    return response.data as Buffer;
  }

  /**
   * Close session
   */
  async close(): Promise<void> {
    if (!this.sessionId) return;

    try {
      await fetch(`${this.gatewayUrl}/api/sessions/${this.sessionId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${this.sessionId}` },
      });
      this.sessionId = null;
      this.nodes.clear();
    } catch (error) {
      console.error("[OpenClaw] Close failed:", error);
    }
  }
}

// Singleton
let sessionManager: OpenClawSessionManager | null = null;

export function getSessionManager(gatewayUrl = process.env.OPENCLAW_GATEWAY_URL || "http://localhost:3001"): OpenClawSessionManager {
  if (!sessionManager) {
    sessionManager = new OpenClawSessionManager(gatewayUrl);
  }
  return sessionManager;
}
