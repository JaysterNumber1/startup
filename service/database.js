const { MongoClient, ObjectId } = require('mongodb');
const config = require('./dbConfig.json');

const url = `mongodb+srv://${config.userName}:${config.password}@${config.hostname}`;
const client = new MongoClient(url);
const db = client.db('startup');
const userCollection = db.collection('user');
const gameCollection = db.collection('game');
const gameRoomCollection = db.collection('gameRoom');

// This will asynchronously test the connection and exit the process if it fails
(async function testConnection() {
    try {
        await db.command({ ping: 1 });
        console.log(`Connect to database`);
    } catch (ex) {
        console.error(`Unable to connect to database (${ex.name}). Check the connection settings.`);
        process.exit(1);
    }
})();

function getUser(email) {
    return userCollection.findOne({ email: email });
}

function getUserById(id) {
    return userCollection.findOne({ _id: new ObjectId(id) });
}

function getUserByToken(token) {
    return userCollection.findOne({ token: token });
}

async function addUser(user) {
    await userCollection.insertOne(user);
}

async function deleteUser(email) {
    return userCollection.deleteOne({ email });
}

async function updateUser(user) {
    const { _id, ...userData } = user;
    await userCollection.updateOne({ _id }, { $set: userData });
}

async function updateUserRemoveAuth(user) {
    await userCollection.updateOne({ email: user.email }, { $unset: { token: 1 } });
}

async function addGameHistory(game) {
    return gameCollection.insertOne(game);
}

async function getRecentGames(email) {
    return gameCollection
        .find({ email })
        .sort({ playedAt: -1 })
        .limit(5)
        .toArray();
}

async function createGameRoom(gameRoom) {
    await gameRoomCollection.insertOne(gameRoom);
    return gameRoom;
}

async function joinGameRoom(inviteCode, playerId) {
    const existingRoom = await gameRoomCollection.findOne({ inviteCode });
    if (!existingRoom) {
        return { error: 'not-found' };
    }

    if (existingRoom.players.sente === playerId) {
        return { error: 'self-join' };
    }

    const result = await gameRoomCollection.updateOne(
        {
            _id: existingRoom._id,
            status: 'waiting',
            'players.gote': null
        },
        {
            $set: {
                'players.gote': playerId,
                status: 'active',
                startedAt: new Date()
            }
        }
    );

    if (result.modifiedCount !== 1) {
        return { error: 'unavailable' };
    }

    return { gameRoom: await gameRoomCollection.findOne({ _id: existingRoom._id }) };
}

function getGameRoomForPlayer(gameId, playerId) {
    return gameRoomCollection.findOne({
        gameId,
        status: { $in: ['waiting', 'active'] },
        $or: [
            { 'players.sente': playerId },
            { 'players.gote': playerId }
        ]
    });
}

module.exports = {
    getUser,
    getUserById,
    getUserByToken,
    addUser,
    deleteUser,
    updateUser,
    updateUserRemoveAuth,
    addGameHistory,
    getRecentGames,
    createGameRoom,
    joinGameRoom,
    getGameRoomForPlayer,
};