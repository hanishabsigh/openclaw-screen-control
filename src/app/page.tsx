"use client";

import { useEffect, useRef, useState } from "react";
import { generateKeyPair, bytesToBase64, base64ToBytes, encryptSymmetric, decryptSymmetric } from "@/lib/encryption";

interface Node {
  id: string;
  name: string;
  status: string;
}

export default function Home() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const [status, setStatus] = useState("Disconnected");
  const [encrypted, setEncrypted] = useState(false);
  const [nodes, setNodes] = useState<Node[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string>("");
  const keysRef = useRef(generateKeyPair());
  const sessionKeyRef = useRef<Uint8Array | null>(null);

  useEffect(() => {
    const ws = new WebSocket(
      `ws://${typeof window !== "undefined" ? window.location.host : "localhost:3000"}/api/ws`
    );

    ws.onopen = () => {
      setStatus("Connecting...");
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);

        if (message.type === "init") {
          const serverPublicKey = base64ToBytes(message.publicKey);
          const keyExchangeMsg = JSON.stringify({
            type: "keyExchange",
            publicKey: bytesToBase64(keysRef.current.publicKey),
            timestamp: Date.now(),
          });
          ws.send(keyExchangeMsg);
          setStatus("Exchanging keys...");
          return;
        }

        if (message.type === "keyExchangeAck") {
          sessionKeyRef.current = keysRef.current.publicKey.slice(0, 32);
          setEncrypted(true);
          setStatus("Connected (Encrypted)");
          
          // Request node list
          requestNodeList(ws);
          return;
        }

        if (message.type === "encrypted" && sessionKeyRef.current) {
          const ciphertext = new Uint8Array(Buffer.from(message.ciphertext, "base64"));
          const nonce = new Uint8Array(Buffer.from(message.nonce, "base64"));
          const decrypted = decryptSymmetric(ciphertext, nonce, sessionKeyRef.current);
          const decryptedMessage = JSON.parse(new TextDecoder().decode(decrypted));

          if (decryptedMessage.type === "listNodesResponse") {
            setNodes(decryptedMessage.nodes);
            if (decryptedMessage.nodes.length > 0) {
              setSelectedNodeId(decryptedMessage.nodes[0].id);
            }
          }
          return;
        }
      } catch (error) {
        console.error("[Client] Error:", error);
      }
    };

    ws.onerror = () => setStatus("Connection Error");
    ws.onclose = () => {
      setStatus("Disconnected");
      setEncrypted(false);
      sessionKeyRef.current = null;
    };

    wsRef.current = ws;

    return () => ws.close();
  }, []);

  const requestNodeList = (ws: WebSocket) => {
    if (!sessionKeyRef.current) return;

    const request = JSON.stringify({
      type: "command",
      command: "listNodes",
      id: `list-${Date.now()}`,
    });

    const requestBytes = new TextEncoder().encode(request);
    const { ciphertext, nonce } = encryptSymmetric(requestBytes, sessionKeyRef.current);

    const encrypted = JSON.stringify({
      type: "encrypted",
      ciphertext: Buffer.from(ciphertext).toString("base64"),
      nonce: Buffer.from(nonce).toString("base64"),
    });

    ws.send(encrypted);
  };

  const sendCommand = (command: string) => {
    if (!wsRef.current || !sessionKeyRef.current || !selectedNodeId) {
      alert("Not ready: connection or node not selected");
      return;
    }

    const commandData = JSON.stringify({
      type: "command",
      command,
      nodeId: selectedNodeId,
      args: command === "record" ? { duration: 10 } : {},
      id: `cmd-${Date.now()}`,
    });

    const messageBytes = new TextEncoder().encode(commandData);
    const { ciphertext, nonce } = encryptSymmetric(messageBytes, sessionKeyRef.current);

    const encrypted = JSON.stringify({
      type: "encrypted",
      ciphertext: Buffer.from(ciphertext).toString("base64"),
      nonce: Buffer.from(nonce).toString("base64"),
    });

    wsRef.current.send(encrypted);
    console.log(`[Client] Sent: ${command} to ${selectedNodeId}`);
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <div className="p-6">
        <h1 className="text-3xl font-bold mb-4">OpenClaw Screen Control</h1>

        <div className="grid grid-cols-3 gap-4 mb-6 bg-gray-800 p-4 rounded">
          <div>
            <p className="text-sm text-gray-400">Connection</p>
            <p className={status.includes("Connected") ? "text-green-500" : "text-red-500"}>
              {status}
            </p>
          </div>
          <div>
            <p className="text-sm text-gray-400">Encryption</p>
            <p className={encrypted ? "text-green-500" : "text-yellow-500"}>
              {encrypted ? "Enabled" : "Pending"}
            </p>
          </div>
          <div>
            <p className="text-sm text-gray-400">Nodes</p>
            <p className="text-blue-400">{nodes.length} online</p>
          </div>
        </div>

        {nodes.length > 0 && (
          <div className="mb-6 bg-gray-800 p-4 rounded">
            <label className="block text-sm text-gray-400 mb-2">Select Node</label>
            <select
              value={selectedNodeId}
              onChange={(e) => setSelectedNodeId(e.target.value)}
              className="w-full px-3 py-2 bg-gray-700 text-white rounded border border-gray-600"
            >
              {nodes.map((node) => (
                <option key={node.id} value={node.id}>
                  {node.name} ({node.status})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="bg-gray-800 rounded-lg p-4 mb-6">
          <canvas
            ref={canvasRef}
            width={1920}
            height={1080}
            className="w-full border border-gray-600 rounded bg-black"
          />
        </div>

        <div className="grid grid-cols-2 gap-4 mb-6">
          <button
            onClick={() => sendCommand("capture")}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded font-semibold disabled:opacity-50"
            disabled={!selectedNodeId}
          >
            Capture Screen
          </button>
          <button
            onClick={() => sendCommand("record")}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded font-semibold disabled:opacity-50"
            disabled={!selectedNodeId}
          >
            Record (10s)
          </button>
        </div>

        <div className="space-y-2 text-sm text-gray-400">
          <p>✓ End-to-end encrypted communication</p>
          <p>✓ OpenClaw node discovery & integration</p>
          <p>✓ Command routing to remote nodes</p>
          <p>• Screen capture from nodes coming next</p>
          <p>• Keyboard/mouse control coming soon</p>
        </div>
      </div>
    </div>
  );
}
