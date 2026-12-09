class Notifier {
    observers = [];

    constructor() {
        this.connect();
    }

    connect() {
        // Use ws:// on localhost and wss:// on your real https site
        const protocol = window.location.protocol === 'http:' ? 'ws' : 'wss';
        this.socket = new WebSocket(`${protocol}://${window.location.host}/ws`);

        // When a message arrives, tell everyone who is listening
        this.socket.onmessage = async (event) => {
            try {
                const text = typeof event.data === 'string' ? event.data : await event.data.text();
                const msg = JSON.parse(text);
                this.observers.forEach((observer) => observer(msg));
            } catch (e) {
                console.error('Failed to parse WebSocket message', e);
            }
        };

        // If the connection drops, try again in 3 seconds
        this.socket.onclose = () => {
            console.log('WebSocket closed. Reconnecting...');
            setTimeout(() => this.connect(), 3000);
        };
    }

    // Send a message to all the other users
    broadcast(msg) {
        if (this.socket.readyState === WebSocket.OPEN) {
            this.socket.send(JSON.stringify(msg));
        }
    }

    addObserver(observer) {
        this.observers.push(observer);
    }

    removeObserver(observer) {
        this.observers = this.observers.filter((o) => o !== observer);
    }
}

// One shared connection for the whole app
export const notifier = new Notifier();