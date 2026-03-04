export async function GET(request: Request) {
  const { socket } = await request.upgrade?.();
  
  if (!socket) {
    return new Response("WebSocket connection failed", { status: 400 });
  }

  socket.accept();

  socket.send(JSON.stringify({ type: "connected", message: "Screen control ready" }));

  socket.onmessage = (event) => {
    // TODO: Route commands to OpenClaw nodes
    console.log("Received command:", event.data);
  };

  return new Response(null, { status: 101 });
}
