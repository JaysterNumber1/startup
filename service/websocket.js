const { URL } = require('node:url');
const { randomUUID } = require('node:crypto');
const { WebSocket, WebSocketServer } = require('ws');
const { getUserByToken, getGameRoomForPlayer } = require('./database');

const authCookieName = 'token';
const maxChatMessageLength = 500;
const chatRateLimitWindowMs = 5000;
const maxChatMessagesPerWindow = 5;

function readAuthToken(cookieHeader) {
    if (typeof cookieHeader !== 'string') {
        return null;
    }

    const tokenCookie = cookieHeader
        .split(';')
        .map((cookie) => cookie.trim())
        .find((cookie) => cookie.startsWith(`${authCookieName}=`));

    return tokenCookie ? tokenCookie.slice(authCookieName.length + 1) : null;
}

function attachWebSocketServer(server) {
    const webSocketServer = new WebSocketServer({ noServer: true, maxPayload: 4096 });
    const gameSockets = new Map();
    const gameRoomSnapshots = new Map();

    server.on('upgrade', (request, socket, head) => {
        const requestUrl = new URL(request.url, 'http://localhost');
        if (requestUrl.pathname !== '/ws') {
            socket.destroy();
            return;
        }

        webSocketServer.handleUpgrade(request, socket, head, (webSocket) => {
            webSocketServer.emit('connection', webSocket, request);
        });
    });

    webSocketServer.on('connection', (webSocket, request) => {
        webSocket.on('error', (error) => {
            console.error('Game room WebSocket error:', error);
        });
        void authenticateAndJoin(webSocket, request).catch((error) => {
            console.error('Unable to authenticate game room WebSocket:', error);
            if (webSocket.readyState === WebSocket.OPEN) {
                webSocket.close(1011, 'Unable to join game room');
            }
        });
    });

    async function authenticateAndJoin(webSocket, request) {
        const token = readAuthToken(request.headers.cookie);
        const requestUrl = new URL(request.url, 'http://localhost');
        const gameId = requestUrl.searchParams.get('gameId');

        if (!token || !gameId) {
            webSocket.close(1008, 'Sign in and select a game room');
            return;
        }

        const user = await getUserByToken(token);
        if (!user) {
            webSocket.close(1008, 'Authentication required');
            return;
        }

        const playerId = user._id.toString();
        const gameRoom = await getGameRoomForPlayer(gameId, playerId);
        if (!gameRoom) {
            webSocket.close(1008, 'You are not a member of this game room');
            return;
        }
        if (webSocket.readyState !== WebSocket.OPEN) {
            return;
        }

        const role = gameRoom.players.sente === playerId ? 'sente' : 'gote';
        webSocket.gameId = gameId;
        webSocket.role = role;
        webSocket.playerId = playerId;
        webSocket.authToken = token;
        gameRoomSnapshots.set(gameId, gameRoom);

        if (!gameSockets.has(gameId)) {
            gameSockets.set(gameId, new Set());
        }
        gameSockets.get(gameId).add(webSocket);

        webSocket.on('message', (data) => {
            void handleMessage(webSocket, data).catch((error) => {
                console.error('Unable to process game chat message:', error);
                if (webSocket.readyState === WebSocket.OPEN) {
                    webSocket.close(1011, 'Unable to process chat message');
                }
            });
        });
        webSocket.on('close', () => {
            const sockets = gameSockets.get(gameId);
            if (!sockets) {
                return;
            }

            sockets.delete(webSocket);
            if (sockets.size === 0) {
                gameSockets.delete(gameId);
                gameRoomSnapshots.delete(gameId);
                return;
            }

            sendRoomUpdate(gameRoomSnapshots.get(gameId) ?? gameRoom);
        });
        sendRoomUpdate(gameRoom);
    }

    async function handleMessage(webSocket, data) {
        const user = await getUserByToken(webSocket.authToken);
        if (!user || user._id.toString() !== webSocket.playerId) {
            webSocket.close(1008, 'Authentication expired');
            return;
        }

        let message;
        try {
            message = JSON.parse(data.toString());
        } catch {
            sendSocketMessage(webSocket, {
                type: 'chat:error',
                message: 'Message must be valid JSON.'
            });
            return;
        }

        if (message?.type !== 'chat:send' || typeof message.text !== 'string') {
            sendSocketMessage(webSocket, {
                type: 'chat:error',
                message: 'Unsupported chat message.'
            });
            return;
        }

        const text = message.text.trim();
        if (!text || text.length > maxChatMessageLength) {
            sendSocketMessage(webSocket, {
                type: 'chat:error',
                message: `Chat messages must be 1-${maxChatMessageLength} characters.`
            });
            return;
        }

        const gameRoom = gameRoomSnapshots.get(webSocket.gameId);
        if (!gameRoom || gameRoom.status !== 'active') {
            sendSocketMessage(webSocket, {
                type: 'chat:error',
                message: 'Chat is available after both players join.'
            });
            return;
        }

        const now = Date.now();
        webSocket.chatMessageTimes = (webSocket.chatMessageTimes ?? [])
            .filter((timestamp) => now - timestamp < chatRateLimitWindowMs);
        if (webSocket.chatMessageTimes.length >= maxChatMessagesPerWindow) {
            sendSocketMessage(webSocket, {
                type: 'chat:error',
                message: 'Please wait before sending another message.'
            });
            return;
        }
        webSocket.chatMessageTimes.push(now);

        const chatMessage = {
            id: randomUUID(),
            senderRole: webSocket.role,
            text,
            sentAt: new Date(now).toISOString()
        };
        const sockets = gameSockets.get(webSocket.gameId);
        if (!sockets) {
            return;
        }

        for (const recipient of sockets) {
            sendSocketMessage(recipient, {
                type: 'chat:message',
                message: chatMessage
            });
        }
    }

    function sendSocketMessage(webSocket, message) {
        if (webSocket.readyState === WebSocket.OPEN) {
            webSocket.send(JSON.stringify(message));
        }
    }

    function sendRoomUpdate(gameRoom) {
        const sockets = gameSockets.get(gameRoom.gameId);
        if (!sockets) {
            return;
        }

        for (const webSocket of sockets) {
            if (webSocket.readyState !== WebSocket.OPEN) {
                continue;
            }

            sendSocketMessage(webSocket, {
                type: 'game:room',
                gameId: gameRoom.gameId,
                status: gameRoom.status,
                role: webSocket.role,
                seats: {
                    sente: Boolean(gameRoom.players.sente),
                    gote: Boolean(gameRoom.players.gote)
                }
            });
        }
    }

    return {
        broadcastGameRoom(gameRoom) {
            gameRoomSnapshots.set(gameRoom.gameId, gameRoom);
            sendRoomUpdate(gameRoom);
        }
    };
}

module.exports = { attachWebSocketServer };
