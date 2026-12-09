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
                    client.send(data, (err) => { if (err) console.error('Send error', err); });
                }
            });
        });

        // The browser answered our ping, so it's still connected
        socket.on('pong', () => {
            socket.isAlive = true;
        });
    });

    // Every 10 seconds, ping every browser and remove dead ones
    setInterval(() => {
        socketServer.clients.forEach((client) => {
            if (client.isAlive === false) return client.terminate();
            client.isAlive = false;
            client.ping();
        });
    }, 10000);
}

module.exports = { peerProxy };