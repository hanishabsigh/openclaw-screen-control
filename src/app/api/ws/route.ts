import { handleRemoteCommand, parseCommand } from "@/lib/command-handler";

export async function GET(request: Request) {
  const { socket } = await request.upgrade?.();
  
  if (!socket) {
    return new Response("WebSocket connection failed", { status: 400 });
  }

  socket.accept();

  socket.send(JSON.stringify({ 
    type: "connected", 
    message: "Screen control ready",
    timestamp: new Date().toISOString()
  }));

  socket.onmessage = async (event) => {
    const command = parseCommand(event.data);
    
    if (command) {
      try {
        // TODO: Extract nodeId from query params or auth token
        await handleRemoteCommand(command);
        
        // Send acknowledgment
        socket.send(JSON.stringify({
          type: "ack",
          commandType: command.type,
          status: "success"
        }));
      } catch (error) {
        console.error("Command execution failed:", error);
        socket.send(JSON.stringify({
          type: "error",
          message: `Failed to execute command: ${String(error)}`
        }));
      }
    } else {
      socket.send(JSON.stringify({
        type: "error",
        message: "Invalid command format"
      }));
    }
  };

  socket.onerror = (error) => {
    console.error("WebSocket error:", error);
  };

  socket.onclose = () => {
    console.log("WebSocket closed");
  };

  return new Response(null, { status: 101 });
}
