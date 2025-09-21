// p2p.js
import WebSocket, { WebSocketServer } from "ws";

export class P2P {
  constructor(port) {
    this.port = port;
    this.server = null;
    this.peers = []; // sockets
    this.onMessage = null;
  }

  startServer(onMessage) {
    this.onMessage = onMessage;
    this.server = new WebSocketServer({ port: this.port });
    console.log(`P2P server running on ws://localhost:${this.port}`);

    this.server.on("connection", (ws) => {
      this._registerSocket(ws);
      // ask peer for metadata immediately
      this._send(ws, { type: "REQUEST_METADATA" });
    });
  }

  connectToPeer(address) {
    const ws = new WebSocket(address);
    ws.on("open", () => {
      console.log(`Connected to peer ${address}`);
      this._registerSocket(ws);
      // ask peer for metadata
      this._send(ws, { type: "REQUEST_METADATA" });
    });
    ws.on("error", (err) => {
      console.error("Connection error to", address, err.message);
    });
  }

  _registerSocket(ws) {
    this.peers.push(ws);
    ws.on("message", (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (this.onMessage) this.onMessage(msg, ws);
      } catch (e) {
        console.error("Invalid JSON message from peer:", e.message);
      }
    });
    ws.on("close", () => {
      this.peers = this.peers.filter((s) => s !== ws);
    });
  }

  _send(ws, obj) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(obj));
    }
  }

  broadcast(obj) {
    const str = JSON.stringify(obj);
    for (const peer of this.peers) {
      if (peer.readyState === WebSocket.OPEN) {
        peer.send(str);
      }
    }
  }
}
