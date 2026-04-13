import { accessToken } from "@/lib/auth";

function toWsBase(apiUrl: string): string {
  if (apiUrl.startsWith("https://")) return apiUrl.replace("https://", "wss://");
  return apiUrl.replace("http://", "ws://");
}

export function connectNotifications(onMessage: (payload: any) => void): () => void {
  const token = accessToken();
  if (!token) return () => undefined;

  const base = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
  const wsUrl = `${toWsBase(base)}/ws/notifications?token=${encodeURIComponent(token)}`;

  const socket = new WebSocket(wsUrl);

  socket.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      onMessage(data);
    } catch {
      // ignore malformed payload
    }
  };

  const heartbeat = window.setInterval(() => {
    if (socket.readyState === WebSocket.OPEN) {
      socket.send("ping");
    }
  }, 25000);

  return () => {
    window.clearInterval(heartbeat);
    socket.close();
  };
}
