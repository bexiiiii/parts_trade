from collections import defaultdict

from fastapi import WebSocket


class NotificationHub:
    def __init__(self) -> None:
        self.connections: dict[int, set[WebSocket]] = defaultdict(set)

    async def connect(self, user_id: int, websocket: WebSocket) -> None:
        await websocket.accept()
        self.connections[user_id].add(websocket)

    def disconnect(self, user_id: int, websocket: WebSocket) -> None:
        if user_id not in self.connections:
            return
        self.connections[user_id].discard(websocket)
        if not self.connections[user_id]:
            del self.connections[user_id]

    async def push(self, user_id: int, payload: dict) -> None:
        sockets = list(self.connections.get(user_id, []))
        for socket in sockets:
            try:
                await socket.send_json(payload)
            except Exception:
                self.disconnect(user_id, socket)


hub = NotificationHub()
