import { Server } from "socket.io";

// The same handler is used by the live server and the isolated socket test.
export function disconnectClientSockets(io: Server, clientId: number): void {
	for (const socket of io.sockets.sockets.values()) {
		if (socket.data.identity?.clientId === clientId) {
			socket.emit("session-ended", { reason: "client_inactive" });
			socket.disconnect(true);
		}
	}
}
