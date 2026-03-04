"use client";

import { useEffect, useRef, useState } from "react";

export default function Home() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const [status, setStatus] = useState("Disconnected");

  useEffect(() => {
    const ws = new WebSocket(`ws://${typeof window !== 'undefined' ? window.location.host : 'localhost:3000'}/api/ws`);

    ws.onopen = () => {
      setStatus("Connected");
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

    ws.onerror = () => setStatus("Error");
    ws.onclose = () => setStatus("Disconnected");

    wsRef.current = ws;

    return () => ws.close();
  }, []);

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <div className="p-6">
        <h1 className="text-3xl font-bold mb-4">OpenClaw Screen Control</h1>
        <p className="mb-4">Status: <span className={status === "Connected" ? "text-green-500" : "text-red-500"}>{status}</span></p>
        
        <div className="bg-gray-800 rounded-lg p-4">
          <canvas
            ref={canvasRef}
            width={1920}
            height={1080}
            className="w-full border border-gray-600 rounded"
          />
        </div>

        <div className="mt-6 space-y-2 text-sm text-gray-400">
          <p>• Real-time screen streaming via WebSocket</p>
          <p>• Mouse/keyboard control coming soon</p>
          <p>• Cross-platform (macOS, Linux, Windows)</p>
        </div>
      </div>
    </div>
  );
}
