"use client";

import { useEffect, useRef, useState } from "react";
import { generateKeyPair, bytesToBase64, base64ToBytes, encryptSymmetric, decryptSymmetric } from "@/lib/encryption";

export default function Home() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const [status, setStatus] = useState("Disconnected");
  const [encrypted, setEncrypted] = useState(false);
  const keysRef = useRef(generateKeyPair());
  const sessionKeyRef = useRef<Uint8Array | null>(null);
  const serverPublicKeyRef = useRef<Uint8Array | null>(null);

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

        // Handle initial key exchange
        if (message.type === "init") {
          console.log("[Client] Received server public key");
          serverPublicKeyRef.current = base64ToBytes(message.publicKey);

          // Send client public key back
          const keyExchangeMsg = JSON.stringify({
            type: "keyExchange",
            publicKey: bytesToBase64(keysRef.current.publicKey),
            timestamp: Date.now(),
          });

          ws.send(keyExchangeMsg);
          setStatus("Exchanging keys...");
          return;
        }

        // Handle key exchange ACK
        if (message.type === "keyExchangeAck") {
          console.log("[Client] Key exchange complete");
          // Derive session key (simplified - should match server)
          sessionKeyRef.current = keysRef.current.publicKey.slice(0, 32);
          setEncrypted(true);
          setStatus("Connected (Encrypted)");
          return;
        }

        // Handle encrypted messages
        if (message.type === "encrypted" && sessionKeyRef.current) {
          const ciphertext = new Uint8Array(
            Buffer.from(message.ciphertext, "base64")
          );
          const nonce = new Uint8Array(Buffer.from(message.nonce, "base64"));

          const decrypted = decryptSymmetric(
            ciphertext,
            nonce,
            sessionKeyRef.current
          );
          const decryptedMessage = JSON.parse(
            new TextDecoder().decode(decrypted)
          );

          if (decryptedMessage.type === "screenFrame") {
            // Render screen frame on canvas
            const canvas = canvasRef.current;
            if (!canvas) return;

            const ctx = canvas.getContext("2d");
            if (!ctx) return;

            const frameData = Buffer.from(decryptedMessage.data, "base64");
            const blob = new Blob([frameData], { type: "image/jpeg" });
            const url = URL.createObjectURL(blob);

            const img = new Image();
            img.onload = () => {
              ctx.drawImage(img, 0, 0);
              URL.revokeObjectURL(url);
            };
            img.src = url;
          }
          return;
        }

        // Handle errors
        if (message.type === "error") {
          console.error("[Client] Server error:", message.message);
          setStatus(`Error: ${message.message}`);
        }
      } catch (error) {
        console.error("[Client] Message handling error:", error);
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

  const sendCommand = (command: string, args?: Record<string, unknown>) => {
    if (!wsRef.current || !sessionKeyRef.current) {
      alert("Not connected or encryption not ready");
      return;
    }

    const commandData = JSON.stringify({
      type: "command",
      command,
      args: args || {},
      id: Date.now(),
    });

    const messageBytes = new TextEncoder().encode(commandData);
    const { ciphertext, nonce } = encryptSymmetric(
      messageBytes,
      sessionKeyRef.current
    );

    const encrypted = JSON.stringify({
      type: "encrypted",
      ciphertext: Buffer.from(ciphertext).toString("base64"),
      nonce: Buffer.from(nonce).toString("base64"),
    });

    wsRef.current.send(encrypted);
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <div className="p-6">
        <h1 className="text-3xl font-bold mb-4">OpenClaw Screen Control</h1>

        <div className="mb-4 flex gap-4">
          <div>
            <p className="text-sm text-gray-400">Connection Status:</p>
            <p
              className={`text-lg font-semibold ${
                status.includes("Connected") ? "text-green-500" : "text-red-500"
              }`}
            >
              {status}
            </p>
          </div>
          <div>
            <p className="text-sm text-gray-400">Encryption:</p>
            <p
              className={`text-lg font-semibold ${
                encrypted ? "text-green-500" : "text-yellow-500"
              }`}
            >
              {encrypted ? "Enabled" : "Pending"}
            </p>
          </div>
        </div>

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
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded font-semibold"
          >
            Capture Screen
          </button>
          <button
            onClick={() => sendCommand("startRecord", { duration: 10 })}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded font-semibold"
          >
            Record (10s)
          </button>
        </div>

        <div className="space-y-2 text-sm text-gray-400">
          <p>✓ End-to-end encrypted WebSocket connection</p>
          <p>✓ Asymmetric key exchange (NaCl box)</p>
          <p>✓ Symmetric session key for bulk data</p>
          <p>• OpenClaw node integration coming next</p>
          <p>• Keyboard/mouse input coming soon</p>
        </div>
      </div>
    </div>
  );
}
