import { io } from "socket.io-client";
import { SOCKET_URL } from "./api";

let sharedSocket = null;

/**
 * Returns a single shared Socket.IO client instance across the entire app
 * to avoid opening multiple concurrent polling/WebSocket connections per tab.
 */
export function getSharedSocket() {
  if (!sharedSocket) {
    sharedSocket = io(SOCKET_URL, {
      transports: ["polling", "websocket"],
      upgrade: true,
      reconnection: true,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 15000,
      reconnectionAttempts: 10,
      timeout: 10000,
    });
  }
  return sharedSocket;
}
