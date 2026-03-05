import type { RemoteCommand } from "@/types/commands";

/**
 * Handles routing of remote commands to OpenClaw nodes
 */
export async function handleRemoteCommand(command: RemoteCommand, nodeId?: string): Promise<void> {
  // TODO: Integrate with OpenClaw nodes.run() API
  
  switch (command.type) {
    case "mouse-move":
      console.log(`[${nodeId || "default"}] Mouse move to: ${command.x}, ${command.y}`);
      // await nodes.run({ command: "xdotool mousemove", args: [command.x, command.y] })
      break;

    case "mouse-click":
      console.log(
        `[${nodeId || "default"}] Mouse click (${command.button}) at: ${command.x}, ${command.y}`
      );
      // Button mapping: left=1, middle=2, right=3 (xdotool)
      // await nodes.run({ command: "xdotool click", args: [buttonMap[command.button]] })
      break;

    case "mouse-scroll":
      console.log(
        `[${nodeId || "default"}] Mouse scroll by: ${command.deltaX}, ${command.deltaY}`
      );
      break;

    case "key-press":
      console.log(`[${nodeId || "default"}] Key press: ${command.key}`);
      // await nodes.run({ command: "xdotool key", args: [command.key] })
      break;

    case "key-release":
      console.log(`[${nodeId || "default"}] Key release: ${command.key}`);
      break;

    case "screenshot-request":
      console.log(`[${nodeId || "default"}] Screenshot requested`);
      // await nodes.camera_snap() or screen capture API
      break;

    default:
      console.warn(`Unknown command type: ${(command as any).type}`);
  }
}

/**
 * Parses incoming WebSocket message and validates command structure
 */
export function parseCommand(data: string): RemoteCommand | null {
  try {
    const command = JSON.parse(data) as RemoteCommand;

    // Validate command has required 'type' field
    if (!command.type) {
      console.error("Command missing 'type' field");
      return null;
    }

    return command;
  } catch (error) {
    console.error("Failed to parse command:", error);
    return null;
  }
}
