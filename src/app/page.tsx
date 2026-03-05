"use client";

import { useEffect, useRef, useState } from "react";

export default function Home() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [status, setStatus] = useState("Disconnected");
  const [error, setError] = useState<string | null>(null);
  const [reconnectCount, setReconnectCount] = useState(0);

  const connect = () => {
    try {
      const protocol = typeof window !== 'undefined' && window.location.protocol === 'https:' ? 'wss' : 'ws';
      const host = typeof window !== 'undefined' ? window.location.host : 'localhost:3000';
      const ws = new WebSocket(`${protocol}://${host}/api/ws`);

      ws.onopen = () => {
        setStatus("Connected");
        setError(null);
        setReconnectCount(0);
      };

      ws.onmessage = (event) => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        // Decode image data
        const data = new Uint8Array(event.data);
        const blob = new Blob([data], { type: "image/jpeg" });
        const url = URL.createObjectURL(blob);

        const img = new Image();
        img.onload = () => {
          ctx.drawImage(img, 0, 0);
          URL.revokeObjectURL(url);
        };
        img.src = url;
      };

      ws.onerror = (error) => {
        console.error("WebSocket error:", error);
        setError("Connection error occurred");
        setStatus("Error");
      };

      ws.onclose = () => {
        setStatus("Disconnected");
        if (reconnectCount < 5) {
          // Exponential backoff: 1s, 2s, 4s, 8s, 16s
          const delay = Math.min(1000 * Math.pow(2, reconnectCount), 16000);
          reconnectTimeoutRef.current = setTimeout(() => {
            setReconnectCount(reconnectCount + 1);
            connect();
          }, delay);
        } else {
          setError("Failed to reconnect after 5 attempts");
        }
      };

      wsRef.current = ws;
    } catch (err) {
      setError(`Connection failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
      setStatus("Error");
    }
  };

  useEffect(() => {
    connect();

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  return (
    <main className="flex flex-col h-screen w-screen bg-black p-4">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-white text-2xl font-bold">Screen Control</h1>
        <div className="flex items-center gap-2">
          <div
            className={`w-3 h-3 rounded-full ${
              status === "Connected" ? "bg-green-500" : status === "Error" ? "bg-red-500" : "bg-yellow-500"
            }`}
          />
          <span className="text-white text-sm">{status}</span>
        </div>
      </div>

      {error && (
        <div className="bg-red-900 border border-red-700 text-red-200 px-4 py-2 rounded mb-4 text-sm">
          {error}
        </div>
      )}

      {reconnectCount > 0 && status === "Disconnected" && (
        <div className="bg-yellow-900 border border-yellow-700 text-yellow-200 px-4 py-2 rounded mb-4 text-sm">
          Reconnecting... (Attempt {reconnectCount}/5)
        </div>
      )}

      <div className="flex-1 bg-gray-900 rounded border border-gray-700 overflow-hidden">
        <canvas
          ref={canvasRef}
          className="w-full h-full object-contain"
          style={{ display: "block" }}
        />
      </div>
    </main>
  );
}
