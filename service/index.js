const express = require('express');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const uuid = require('uuid');
const { randomBytes } = require('node:crypto');
const { createServer } = require('node:http');
const path = require('node:path');
const { attachWebSocketServer } = require('./websocket');
const {
    getUser,
    getUserById,
    getUserByToken,
    getGameRoomForPlayer,
    addUser,
    deleteUser,
    updateUser,
    updateUserRemoveAuth,
    addGameHistory,
    getRecentGames,
    createGameRoom,
    joinGameRoom,
} = require('./database');

const app = express();
const server = createServer(app);
const apiRouter = express.Router();
const authCookieName = 'token';
const defaultGamePieceStyle = 'japanese-kanji';
const gamePieceStyles = new Set(['cartoony', 'english-names', defaultGamePieceStyle]);
const { broadcastGameRoom } = attachWebSocketServer(server);
app.locals.broadcastGameRoom = broadcastGameRoom;

app.use(express.json());
app.use(cookieParser());
app.use('/api', apiRouter);
app.use(express.static('public'));

apiRouter.post('/auth/create', async (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
        return res.status(400).send({ msg: 'Email and password are required' });
    }

    const normalizedEmail = email.trim();
    if (await getUser(normalizedEmail)) {
        return res.status(409).send({ msg: 'Existing user' });
    }

    const user = await createUser(normalizedEmail, password);
    await addUser(user);
    await setAuthCookie(res, user);
    return res.send({ email: user.email, gamePieceStyle: user.gamePieceStyle });
});

apiRouter.post('/auth/login', async (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
        return res.status(400).send({ msg: 'Email and password are required' });
    }

    const user = await getUser(email.trim());
    if (!user || !(await bcrypt.compare(password, user.password))) {
        return res.status(401).send({ msg: 'Unauthorized' });
    }

    await setAuthCookie(res, user);
    return res.send({ email: user.email, gamePieceStyle: user.gamePieceStyle });
});

apiRouter.get('/auth/me', verifyAuth, async (req, res) => {
    const gamePieceStyle = getGamePieceStyle(req.user);
    if (req.user.gamePieceStyle !== gamePieceStyle) {
        await updateUser({ ...req.user, gamePieceStyle });
    }

    return res.send({ email: req.user.email, gamePieceStyle });
});

apiRouter.delete('/account', verifyAuth, async (req, res) => {
    const result = await deleteUser(req.user.email);
    if (result.deletedCount !== 1) {
        return res.status(404).send({ msg: 'Account not found' });
    }

    res.clearCookie(authCookieName);
    return res.status(204).end();
});

apiRouter.delete('/auth/logout', async (req, res) => {
    const user = await getUserByToken(req.cookies[authCookieName]);
    if (user) {
        await updateUserRemoveAuth(user);
    }

    res.clearCookie(authCookieName);
    return res.status(204).end();
});

apiRouter.patch('/account/preferences', verifyAuth, async (req, res) => {
    const { gamePieceStyle } = req.body ?? {};
    if (!gamePieceStyles.has(gamePieceStyle)) {
        return res.status(400).send({ msg: 'A valid game piece style is required' });
    }

    await updateUser({ ...req.user, gamePieceStyle });
    return res.send({ gamePieceStyle });
});

apiRouter.patch('/account/password', verifyAuth, async (req, res) => {
    const { currentPassword, newPassword } = req.body ?? {};
    if (
        typeof currentPassword !== 'string'
        || !currentPassword
        || typeof newPassword !== 'string'
        || !newPassword
    ) {
        return res.status(400).send({ msg: 'Current and new passwords are required' });
    }

    if (!(await bcrypt.compare(currentPassword, req.user.password))) {
        return res.status(400).send({ msg: 'Current password is incorrect' });
    }

    const updatedUser = {
        ...req.user,
        password: await bcrypt.hash(newPassword, 10),
    };
    await setAuthCookie(res, updatedUser);
    return res.send({ msg: 'Password updated' });
});

apiRouter.post('/games/history', verifyAuth, async (req, res) => {
    const { gameId, opponent, winner } = req.body ?? {};
    if (
        !['you', 'opponent'].includes(winner)
    ) {
        return res.status(400).send({ msg: 'A valid winner is required' });
    }

    let opponentEmail;
    if (gameId !== undefined) {
        if (typeof gameId !== 'string' || !gameId.trim()) {
            return res.status(400).send({ msg: 'A valid game room is required' });
        }

        const playerId = req.user._id.toString();
        const gameRoom = await getGameRoomForPlayer(gameId.trim(), playerId);
        if (!gameRoom || !gameRoom.players.sente || !gameRoom.players.gote) {
            return res.status(404).send({ msg: 'Game room not found' });
        }

        const opponentId = gameRoom.players.sente === playerId
            ? gameRoom.players.gote
            : gameRoom.players.sente;
        const opponentUser = await getUserById(opponentId);
        if (!opponentUser) {
            return res.status(404).send({ msg: 'Opponent not found' });
        }
        opponentEmail = opponentUser.email;
    } else {
        if (
            typeof opponent !== 'string'
            || !opponent.trim()
            || opponent.trim().length > 100
        ) {
            return res.status(400).send({ msg: 'A valid opponent is required' });
        }
        opponentEmail = opponent.trim();
    }

    const game = {
        email: req.user.email,
        opponent: opponentEmail,
        winner: winner === 'you' ? req.user.email : opponentEmail,
        playedAt: new Date(),
    };
    const result = await addGameHistory(game);
    return res.status(201).send({ ...game, _id: result.insertedId });
});

apiRouter.get('/games/history', verifyAuth, async (req, res) => {
    res.send(await getRecentGames(req.user.email));
});

apiRouter.post('/games/rooms', verifyAuth, async (req, res) => {
    const gameRoom = {
        gameId: uuid.v4(),
        inviteCode: randomBytes(6).toString('hex').toUpperCase(),
        status: 'waiting',
        players: {
            sente: req.user._id.toString(),
            gote: null
        },
        createdAt: new Date()
    };

    await createGameRoom(gameRoom);
    return res.status(201).send({
        gameId: gameRoom.gameId,
        inviteCode: gameRoom.inviteCode,
        status: gameRoom.status,
        role: 'sente',
        seats: { sente: true, gote: false }
    });
});

apiRouter.post('/games/rooms/join', verifyAuth, async (req, res) => {
    const inviteCode = typeof req.body?.inviteCode === 'string'
        ? req.body.inviteCode.trim().toUpperCase()
        : '';
    if (!/^[A-F0-9]{12}$/.test(inviteCode)) {
        return res.status(400).send({ msg: 'Enter a valid 12-character invite code' });
    }

    const result = await joinGameRoom(inviteCode, req.user._id.toString());
    if (result.error === 'not-found') {
        return res.status(404).send({ msg: 'Game room not found' });
    }
    if (result.error === 'self-join') {
        return res.status(409).send({ msg: 'You cannot join your own game room' });
    }
    if (result.error === 'unavailable') {
        return res.status(409).send({ msg: 'This game room is no longer available' });
    }

    broadcastGameRoom(result.gameRoom);
    return res.send({
        gameId: result.gameRoom.gameId,
        inviteCode: result.gameRoom.inviteCode,
        status: result.gameRoom.status,
        role: 'gote',
        seats: { sente: true, gote: true }
    });
});

apiRouter.get('/quote', async (_req, res) => {
    const response = await fetch('https://api.animechan.io/v1/quotes/random');

    if (!response.ok) {
        return res.status(502).send({ msg: 'Quote service is unavailable' });
    }

    const result = await response.json();
    const data = result.data;

    if (!data?.content || !data?.character?.name) {
        return res.status(502).send({ msg: 'Quote service returned invalid data' });
    }

    return res.send({
        quote: data.content,
        character: data.character.name,
        anime: data.anime?.name ?? '',
    });
});

apiRouter.use((_req, res) => {
    res.status(404).send({ msg: 'Not found' });
});

const frontendPath = path.join(__dirname, 'public');
app.use(express.static(frontendPath));
app.get(/.*/, (_req, res, next) => {
    res.sendFile(path.join(frontendPath, 'index.html'), (err) => {
        if (err) {
            next(err);
        }
    });
});

app.use((err, _req, res, _next) => {
    console.error(err);
    const status = Number.isInteger(err.status) ? err.status : 500;
    res.status(status).send({
        msg: status === 404 ? 'Not found' : 'Internal server error',
    });
});

async function verifyAuth(req, res, next) {
    const user = await getUserByToken(req.cookies[authCookieName]);
    if (!user) {
        return res.status(401).send({ msg: 'Unauthorized' });
    }
    req.user = user;
    return next();
}

async function createUser(email, password) {
    return {
        email,
        password: await bcrypt.hash(password, 10),
        token: null,
        gamePieceStyle: defaultGamePieceStyle,
    };
}

async function setAuthCookie(res, user) {
    user.gamePieceStyle = getGamePieceStyle(user);
    user.token = uuid.v4();
    await updateUser(user);
    res.cookie(authCookieName, user.token, {
        secure: process.env.NODE_ENV === 'production',
        httpOnly: true,
        sameSite: 'strict',
    });
}

function getGamePieceStyle(user) {
    return gamePieceStyles.has(user.gamePieceStyle)
        ? user.gamePieceStyle
        : defaultGamePieceStyle;
}

const port = process.argv[2] || 4000;
server.listen(port, () => {
    console.log(`Listening on ${port}`);
});
