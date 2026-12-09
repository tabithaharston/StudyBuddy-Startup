const { WebSocketServer, WebSocket } = require('ws');

function peerProxy(httpServer) {
  // Attach a WebSocket server to the same server Express uses.
  // It catches HTTP "Upgrade" requests and turns them into WebSocket connections.
  const socketServer = new WebSocketServer({ server: httpServer });
  const { WebSocketServer, WebSocket } = require('ws');

function peerProxy(httpServer) {
  // Attach a WebSocket server to the same server Express uses.
  // It catches HTTP "Upgrade" requests and turns them into WebSocket connections.
  const socketServer = new WebSocketServer({ server: httpServer });

  // When a browser connects...
  socketServer.on('connection', (socket) => {
    socket.isAlive = true;

    // ...forward its messages to everyone else
    socket.on('message', (data) => {
      socketServer.clients.forEach((client) => {
        if (client !== socket && client.readyState === WebSocket.OPEN) {
          client.send(data);
        }
      });
    });
  });
}

module.exports = { peerProxy };
}

module.exports = { peerProxy };