const { URL } = require('node:url');
const { randomUUID } = require('node:crypto');
const { WebSocket, WebSocketServer } = require('ws');
const { getUserByToken, getGameRoomForPlayer } = require('./database');

const authCookieName = 'token';
const maxChatMessageLength = 500;
const chatRateLimitWindowMs = 5000;
const maxChatMessagesPerWindow = 5;
const maxSynchronizedMoves = 1000;
const playerSides = new Set(['sente', 'gote']);
const pieceTypes = new Set([
    '歩', '香', '桂', '銀', '金', '王', '玉', '飛', '角',
    'と', '杏', '圭', '全', '竜', '馬'
]);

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
    const webSocketServer = new WebSocketServer({ noServer: true, maxPayload: 262144 });
    const gameSockets = new Map();
    const gameRoomSnapshots = new Map();
    const gameStates = new Map();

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
        if (!gameStates.has(gameId)) {
            gameStates.set(gameId, {
                ply: 0,
                activePlayer: 'sente',
                snapshot: null
            });
        }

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
        const currentGameState = gameStates.get(gameId);
        if (currentGameState.snapshot) {
            sendSocketMessage(webSocket, {
                type: 'game:state',
                state: currentGameState.snapshot
            });
        }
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

        if (message?.type === 'game:sync') {
            handleGameSync(webSocket, message.state);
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

    function handleGameSync(webSocket, snapshot) {
        const gameRoom = gameRoomSnapshots.get(webSocket.gameId);
        const gameState = gameStates.get(webSocket.gameId);
        if (!gameRoom || gameRoom.status !== 'active' || !gameState) {
            sendSocketMessage(webSocket, {
                type: 'game:error',
                message: 'The game is not ready to receive moves.'
            });
            return;
        }

        if (
            gameState.activePlayer !== webSocket.role ||
            !isValidGameSnapshot(snapshot, gameState.ply + 1, webSocket.role)
        ) {
            sendSocketMessage(webSocket, {
                type: 'game:error',
                message: 'That move is out of turn or the game state is invalid.',
                state: gameState.snapshot
            });
            return;
        }

        gameState.ply = snapshot.ply;
        gameState.activePlayer = snapshot.timerState.activePlayer;
        gameState.snapshot = snapshot;

        const sockets = gameSockets.get(webSocket.gameId);
        if (!sockets) {
            return;
        }

        for (const recipient of sockets) {
            sendSocketMessage(recipient, {
                type: 'game:state',
                state: snapshot
            });
        }
    }

    function isValidGameSnapshot(snapshot, expectedPly, senderRole) {
        if (
            !snapshot ||
            !Number.isInteger(snapshot.ply) ||
            snapshot.ply !== expectedPly ||
            snapshot.ply > maxSynchronizedMoves ||
            !Array.isArray(snapshot.board) ||
            snapshot.board.length !== 9 ||
            !snapshot.board.every((row) =>
                Array.isArray(row) &&
                row.length === 9 &&
                row.every((piece) => piece === null || isValidPiece(piece))
            ) ||
            !snapshot.capturedPieces ||
            !isValidHand(snapshot.capturedPieces.sente, 'sente') ||
            !isValidHand(snapshot.capturedPieces.gote, 'gote') ||
            !snapshot.timerState ||
            !Number.isInteger(snapshot.timerState.sente) ||
            !Number.isInteger(snapshot.timerState.gote) ||
            snapshot.timerState.sente < 0 ||
            snapshot.timerState.gote < 0 ||
            snapshot.timerState.sente > 3600 ||
            snapshot.timerState.gote > 3600 ||
            !playerSides.has(snapshot.timerState.activePlayer) ||
            snapshot.timerState.activePlayer === senderRole ||
            !Array.isArray(snapshot.moveHistory) ||
            snapshot.moveHistory.length !== snapshot.ply ||
            !snapshot.moveHistory.every((move, index) =>
                isValidMove(move) &&
                move.player === (index % 2 === 0 ? 'sente' : 'gote')
            ) ||
            !isValidMove(snapshot.lastMove) ||
            snapshot.lastMove.player !== senderRole ||
            !(
                snapshot.winnerSide === null ||
                playerSides.has(snapshot.winnerSide)
            ) ||
            !(
                snapshot.endReason === null ||
                snapshot.endReason === 'checkmate' ||
                snapshot.endReason === 'timeout'
            ) ||
            (snapshot.winnerSide === null) !== (snapshot.endReason === null) ||
            (snapshot.winnerSide !== null && snapshot.winnerSide !== senderRole)
        ) {
            return false;
        }

        const lastRecordedMove = snapshot.moveHistory[snapshot.moveHistory.length - 1];
        return lastRecordedMove.id === snapshot.lastMove.id &&
            lastRecordedMove.player === senderRole;
    }

    function isValidPiece(piece) {
        return Boolean(
            piece &&
            typeof piece.id === 'string' &&
            piece.id.length > 0 &&
            piece.id.length <= 100 &&
            pieceTypes.has(piece.type) &&
            playerSides.has(piece.player) &&
            typeof piece.promoted === 'boolean'
        );
    }

    function isValidHand(hand, owner) {
        return Array.isArray(hand) && hand.every(
            (piece) => isValidPiece(piece) && piece.player === owner
        );
    }

    function isValidMove(move) {
        return Boolean(
            move &&
            typeof move.id === 'string' &&
            typeof move.turnLabel === 'string' &&
            playerSides.has(move.player) &&
            pieceTypes.has(move.pieceType) &&
            (move.from === null || isValidSquare(move.from)) &&
            isValidSquare(move.to)
        );
    }

    function isValidSquare(square) {
        return Boolean(
            square &&
            Number.isInteger(square.row) &&
            square.row >= 0 &&
            square.row < 9 &&
            Number.isInteger(square.col) &&
            square.col >= 0 &&
            square.col < 9
        );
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
