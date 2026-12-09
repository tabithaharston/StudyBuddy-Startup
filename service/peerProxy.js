const { WebSocketServer, WebSocket } = require('ws');

function peerProxy(httpServer) {
  // Attach a WebSocket server to the same server Express uses.
  // It catches HTTP "Upgrade" requests and turns them into WebSocket connections.
  const socketServer = new WebSocketServer({ server: httpServer });
}

module.exports = { peerProxy };