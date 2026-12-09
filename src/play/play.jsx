import { useState, useEffect, useRef, useCallback } from 'react';
import '/src/app.css';
import { Piece } from './Piece';
import { PieceText } from './PieceText';
import { createGameRoom, joinGameRoom, saveGameHistory } from '../auth';

const createInitialBoard = () => [
    // Row 0: Gote back row
    [
        new Piece('gote-lance-1', '香', 'gote'),
        new Piece('gote-knight-1', '桂', 'gote'),
        new Piece('gote-silver-1', '銀', 'gote'),
        new Piece('gote-gold-1', '金', 'gote'),
        new Piece('gote-king', '玉', 'gote'),
        new Piece('gote-gold-2', '金', 'gote'),
        new Piece('gote-silver-2', '銀', 'gote'),
        new Piece('gote-knight-2', '桂', 'gote'),
        new Piece('gote-lance-2', '香', 'gote')
    ],
    // Row 1: Gote Rook & Bishop
    [
        null,
        new Piece('gote-rook', '飛', 'gote'),
        null, null, null, null, null,
        new Piece('gote-bishop', '角', 'gote'),
        null
    ],
    // Row 2: Gote Pawns
    Array(9).fill(null).map((_, i) => new Piece(`gote-pawn-${i + 1}`, '歩', 'gote')),

    // Rows 3, 4, 5: Empty squares
    Array(9).fill(null),
    Array(9).fill(null),
    Array(9).fill(null),

    // Row 6: Sente Pawns
    Array(9).fill(null).map((_, i) => new Piece(`sente-pawn-${i + 1}`, '歩', 'sente')),

    // Row 7: Sente Bishop & Rook
    [
        null,
        new Piece('sente-bishop', '角', 'sente'),
        null, null, null, null, null,
        new Piece('sente-rook', '飛', 'sente'),
        null
    ],

    // Row 8: Sente back row
    [
        new Piece('sente-lance-1', '香', 'sente'),
        new Piece('sente-knight-1', '桂', 'sente'),
        new Piece('sente-silver-1', '銀', 'sente'),
        new Piece('sente-gold-1', '金', 'sente'),
        new Piece('sente-king', '王', 'sente'),
        new Piece('sente-gold-2', '金', 'sente'),
        new Piece('sente-silver-2', '銀', 'sente'),
        new Piece('sente-knight-2', '桂', 'sente'),
        new Piece('sente-lance-2', '香', 'sente')
    ]
];

const pieceNames = {
    '歩': 'Pawn',
    '香': 'Lance',
    '桂': 'Knight',
    '銀': 'Silver',
    '金': 'Gold',
    '王': 'King',
    '玉': 'King',
    '飛': 'Rook',
    '角': 'Bishop',
    'と': 'Promoted pawn',
    '杏': 'Promoted lance',
    '圭': 'Promoted knight',
    '全': 'Promoted silver',
    '竜': 'Dragon',
    '馬': 'Horse'
};

const describeSquare = ({ row, col }) =>
    `${String.fromCharCode('a'.charCodeAt(0) + col)}${9 - row}`;

const MoveNotation = ({ move, gamePieceStyle, mySide }) => (
    <span className="move-history-entry">
        <strong>{move.turnLabel}</strong>{' '}
        <span className={`move-history-side ${move.player}`}>
            {move.player === 'sente' ? 'Sente' : 'Gote'}
        </span>
        <span
            className={`move-history-piece${move.player !== mySide ? ' opponent' : ''}`}
            aria-hidden="true"
        >
            <PieceText type={move.pieceType} gamePieceStyle={gamePieceStyle} />
        </span>{' '}
        {pieceNames[move.pieceType] ?? 'Piece'} ({move.pieceType}):{' '}
        {move.from ? describeSquare(move.from) : 'hand'} → {describeSquare(move.to)}
    </span>
);

const isPseudoLegalMove = (board, piece, from, to) => {
    const rowDelta = to.row - from.row;
    const colDelta = to.col - from.col;
    const absRowDelta = Math.abs(rowDelta);
    const absColDelta = Math.abs(colDelta);
    const forward = piece.player === 'sente' ? -1 : 1;
    const targetPiece = board[to.row][to.col];

    if (
        (rowDelta === 0 && colDelta === 0) ||
        targetPiece?.player === piece.player
    ) {
        return false;
    }

    const pathIsClear = () => {
        const rowStep = Math.sign(rowDelta);
        const colStep = Math.sign(colDelta);
        let row = from.row + rowStep;
        let col = from.col + colStep;

        while (row !== to.row || col !== to.col) {
            if (board[row][col] !== null) {
                return false;
            }
            row += rowStep;
            col += colStep;
        }
        return true;
    };

    const isGoldMovement = () =>
        (rowDelta === forward && absColDelta <= 1) ||
        (rowDelta === 0 && absColDelta === 1) ||
        (rowDelta === -forward && colDelta === 0);

    switch (piece.type) {
        case '歩':
            return rowDelta === forward && colDelta === 0;
        case '香':
            return colDelta === 0 && rowDelta * forward > 0 && pathIsClear();
        case '桂':
            return rowDelta === 2 * forward && absColDelta === 1;
        case '銀':
            return (
                (rowDelta === forward && absColDelta <= 1) ||
                (rowDelta === -forward && absColDelta === 1)
            );
        case '金':
        case 'と':
        case '杏':
        case '圭':
        case '全':
            return isGoldMovement();
        case '王':
        case '玉':
            return absRowDelta <= 1 && absColDelta <= 1;
        case '飛':
            return (
                ((rowDelta === 0) !== (colDelta === 0)) && pathIsClear()
            );
        case '竜':
            return (
                (((rowDelta === 0) !== (colDelta === 0)) && pathIsClear()) ||
                (absRowDelta === 1 && absColDelta === 1)
            );
        case '角':
            return absRowDelta === absColDelta && pathIsClear();
        case '馬':
            return (
                (absRowDelta === absColDelta && pathIsClear()) ||
                (absRowDelta + absColDelta === 1)
            );
        default:
            return false;
    }
};

const isKing = (piece) => piece?.type === '王' || piece?.type === '玉';

const getOpponent = (player) => player === 'sente' ? 'gote' : 'sente';

const findKing = (board, player) => {
    for (let row = 0; row < board.length; row++) {
        for (let col = 0; col < board[row].length; col++) {
            const piece = board[row][col];
            if (piece?.player === player && isKing(piece)) {
                return { row, col };
            }
        }
    }
    return null;
};

const isSquareAttacked = (board, square, attackingPlayer) =>
    board.some((row, fromRow) =>
        row.some((piece, fromCol) =>
            piece?.player === attackingPlayer &&
            isPseudoLegalMove(board, piece, { row: fromRow, col: fromCol }, square)
        )
    );

const isKingInCheck = (board, player) => {
    const king = findKing(board, player);
    return !king || isSquareAttacked(board, king, getOpponent(player));
};

const isLegalMove = (board, piece, from, to) => {
    if (!isPseudoLegalMove(board, piece, from, to) || isKing(board[to.row][to.col])) {
        return false;
    }

    const nextBoard = board.map((row) => [...row]);
    nextBoard[from.row][from.col] = null;
    nextBoard[to.row][to.col] = piece;
    return !isKingInCheck(nextBoard, piece.player);
};

const isValidDrop = (board, piece, row, col) => {
    if (board[row][col] !== null) {
        return false;
    }

    const lastRow = piece.player === 'sente' ? 0 : 8;
    const lastTwoRows = piece.player === 'sente' ? [0, 1] : [7, 8];

    if (
        ((piece.type === '歩' || piece.type === '香') && row === lastRow) ||
        (piece.type === '桂' && lastTwoRows.includes(row))
    ) {
        return false;
    }

    if (
        piece.type === '歩' &&
        board.some((boardRow) =>
            boardRow[col]?.player === piece.player &&
            boardRow[col]?.type === '歩'
        )
    ) {
        return false;
    }

    return true;
};

const isLegalDrop = (board, piece, row, col, hands) => {
    if (!isValidDrop(board, piece, row, col)) {
        return false;
    }

    const nextBoard = board.map((boardRow) => [...boardRow]);
    nextBoard[row][col] = piece;
    if (isKingInCheck(nextBoard, piece.player)) {
        return false;
    }

    if (piece.type === '歩') {
        const opponent = getOpponent(piece.player);
        const opponentKing = findKing(nextBoard, opponent);
        const pawnGivesCheck = opponentKing &&
            isPseudoLegalMove(nextBoard, piece, { row, col }, opponentKing);
        if (pawnGivesCheck) {
            const nextHands = {
                ...hands,
                [piece.player]: hands[piece.player].filter(
                    (handPiece) => handPiece.id !== piece.id
                )
            };
            if (isCheckmate(nextBoard, opponent, nextHands)) {
                return false;
            }
        }
    }

    return true;
};

const getLegalMoveSquares = (board, piece, from) => {
    const legalSquares = new Set();

    board.forEach((row, rowIndex) => {
        row.forEach((_, colIndex) => {
            if (isLegalMove(board, piece, from, { row: rowIndex, col: colIndex })) {
                legalSquares.add(`${rowIndex},${colIndex}`);
            }
        });
    });

    return legalSquares;
};

const getLegalDropSquares = (board, piece, hands) => {
    const legalSquares = new Set();

    board.forEach((row, rowIndex) => {
        row.forEach((_, colIndex) => {
            if (isLegalDrop(board, piece, rowIndex, colIndex, hands)) {
                legalSquares.add(`${rowIndex},${colIndex}`);
            }
        });
    });

    return legalSquares;
};

const hasLegalAction = (board, player, hands) => {
    for (let row = 0; row < board.length; row++) {
        for (let col = 0; col < board[row].length; col++) {
            const piece = board[row][col];
            if (piece?.player !== player) {
                continue;
            }

            for (let targetRow = 0; targetRow < board.length; targetRow++) {
                for (let targetCol = 0; targetCol < board[targetRow].length; targetCol++) {
                    if (isLegalMove(
                        board,
                        piece,
                        { row, col },
                        { row: targetRow, col: targetCol }
                    )) {
                        return true;
                    }
                }
            }
        }
    }

    for (const piece of hands[player]) {
        for (let row = 0; row < board.length; row++) {
            for (let col = 0; col < board[row].length; col++) {
                if (isLegalDrop(board, piece, row, col, hands)) {
                    return true;
                }
            }
        }
    }

    return false;
};

const isCheckmate = (board, player, hands) =>
    isKingInCheck(board, player) && !hasLegalAction(board, player, hands);

const formatTime = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
};

export function Play({ user, isActive = true }) {
    const [board, setBoard] = useState(createInitialBoard);
    const [selectedSquare, setSelectedSquare] = useState(null);
    const [gameResult, setGameResult] = useState(null);
    const [gameEndReason, setGameEndReason] = useState(null);
    const [isGameResultDialogOpen, setIsGameResultDialogOpen] = useState(false);
    const [historyError, setHistoryError] = useState('');
    const [isSavingHistory, setIsSavingHistory] = useState(false);
    const gameFinishedRef = useRef(false);
    const promotionTriggerRef = useRef(null);
    const [timerState, setTimerState] = useState({
        sente: 600,
        gote: 600,
        activePlayer: 'sente'
    });
    const [lastMove, setLastMove] = useState(null);
    const [moveHistory, setMoveHistory] = useState([]);
    const moveHistoryRef = useRef(null);
    const boardColumnRef = useRef(null);
    const [boardColumnHeight, setBoardColumnHeight] = useState(null);
    const [capturedPieces, setCapturedPieces] = useState({ sente: [], gote: [] });
    const [selectedCapturedPiece, setSelectedCapturedPiece] = useState(null);
    const [promotionPrompt, setPromotionPrompt] = useState(null);
    const [gameRoom, setGameRoom] = useState(null);
    const [inviteCodeInput, setInviteCodeInput] = useState('');
    const [gameRoomError, setGameRoomError] = useState('');
    const [gameRoomConnection, setGameRoomConnection] = useState('disconnected');
    const [isGameRoomRequestPending, setIsGameRoomRequestPending] = useState(false);
    const [gameSyncError, setGameSyncError] = useState('');
    const [chatMessages, setChatMessages] = useState([]);
    const [chatDraft, setChatDraft] = useState('');
    const [chatError, setChatError] = useState('');
    const gameRoomSocketRef = useRef(null);
    const liveChatRef = useRef(null);
    const applyGameStateRef = useRef(null);
    const finishGameRef = useRef(null);
    const nextMoveId = useRef(1);
    const selectedBoardPiece = selectedSquare
        ? board[selectedSquare.row]?.[selectedSquare.col]
        : null;
    const selectedHandPiece = selectedCapturedPiece
        ? capturedPieces[selectedCapturedPiece.player].find(
              (piece) => piece.id === selectedCapturedPiece.id
          )
        : null;
    const legalMoveSquares = selectedBoardPiece
        ? getLegalMoveSquares(board, selectedBoardPiece, selectedSquare)
        : selectedHandPiece
          ? getLegalDropSquares(board, selectedHandPiece, capturedPieces)
          : new Set();
    const checkedKings = {
        sente: isKingInCheck(board, 'sente'),
        gote: isKingInCheck(board, 'gote')
    };
    const mySide = gameRoom?.role ?? 'sente';
    const opponentSide = getOpponent(mySide);
    const hasGameStarted = moveHistory.length > 0;
    const boardRows = board.map((_, rowIndex) => rowIndex);
    const boardColumns = board[0].map((_, colIndex) => colIndex);
    const visualRows = mySide === 'gote' ? [...boardRows].reverse() : boardRows;
    const visualColumns = mySide === 'gote' ? [...boardColumns].reverse() : boardColumns;

    useEffect(() => () => {
        gameRoomSocketRef.current?.close();
    }, []);

    useEffect(() => {
        if (liveChatRef.current) {
            liveChatRef.current.scrollTop = liveChatRef.current.scrollHeight;
        }
    }, [chatMessages]);

    const connectToGameRoom = useCallback((room) => {
        gameRoomSocketRef.current?.close();
        gameFinishedRef.current = false;
        nextMoveId.current = 1;
        setBoard(createInitialBoard());
        setCapturedPieces({ sente: [], gote: [] });
        setTimerState({ sente: 600, gote: 600, activePlayer: 'sente' });
        setMoveHistory([]);
        setLastMove(null);
        setSelectedSquare(null);
        setSelectedCapturedPiece(null);
        setPromotionPrompt(null);
        setGameResult(null);
        setGameEndReason(null);
        setIsGameResultDialogOpen(false);
        setHistoryError('');
        setGameRoom(room);
        setGameRoomError('');
        setGameRoomConnection('connecting');
        setGameSyncError('');
        setChatMessages([]);
        setChatDraft('');
        setChatError('');

        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const socket = new WebSocket(
            `${protocol}//${window.location.host}/ws?gameId=${encodeURIComponent(room.gameId)}`
        );
        gameRoomSocketRef.current = socket;

        socket.onmessage = (event) => {
            let message;
            try {
                message = JSON.parse(event.data);
            } catch {
                setGameRoomError('Received an invalid game room update.');
                return;
            }

            if (message.type === 'game:room' && message.gameId === room.gameId) {
                setGameRoomConnection('connected');
                setGameRoom((currentRoom) => currentRoom
                    ? {
                        ...currentRoom,
                        status: message.status,
                        role: message.role,
                        seats: message.seats
                    }
                    : currentRoom);
            } else if (message.type === 'game:state') {
                applyGameStateRef.current?.(message.state);
            } else if (message.type === 'game:error') {
                if (message.state) {
                    applyGameStateRef.current?.(message.state);
                }
                setGameSyncError(message.message);
            } else if (message.type === 'chat:message' && message.message?.id) {
                setChatMessages((previous) => [...previous, message.message].slice(-100));
            } else if (message.type === 'chat:error') {
                setChatError(message.message);
            }
        };
        socket.onerror = () => {
            setGameRoomError('Unable to connect to the game room.');
        };
        socket.onclose = (event) => {
            if (gameRoomSocketRef.current === socket) {
                setGameRoomConnection('disconnected');
                if (event.code === 1008) {
                    setGameRoomError('You are not authorized to join this game room.');
                }
            }
        };
    }, []);

    function sendGameState(state) {
        if (!gameRoom) {
            return;
        }

        const socket = gameRoomSocketRef.current;
        if (
            gameRoom.status !== 'active' ||
            gameRoomConnection !== 'connected' ||
            !socket ||
            socket.readyState !== WebSocket.OPEN
        ) {
            setGameSyncError('The game room is disconnected; this move was not synchronized.');
            return;
        }

        try {
            socket.send(JSON.stringify({ type: 'game:sync', state }));
            setGameSyncError('');
        } catch (error) {
            setGameSyncError(`Unable to synchronize move: ${error.message}`);
        }
    }

    async function handleCreateGameRoom() {
        setIsGameRoomRequestPending(true);
        setGameRoomError('');
        try {
            const room = await createGameRoom();
            connectToGameRoom(room);
        } catch (error) {
            setGameRoomError(error.message);
        } finally {
            setIsGameRoomRequestPending(false);
        }
    }

    async function handleJoinGameRoom(event) {
        event.preventDefault();
        setIsGameRoomRequestPending(true);
        setGameRoomError('');
        try {
            const room = await joinGameRoom(inviteCodeInput);
            connectToGameRoom(room);
        } catch (error) {
            setGameRoomError(error.message);
        } finally {
            setIsGameRoomRequestPending(false);
        }
    }

    function handleChatSubmit(event) {
        event.preventDefault();
        const text = chatDraft.trim();
        const socket = gameRoomSocketRef.current;
        if (!text || text.length > 500) {
            setChatError('Enter a message between 1 and 500 characters.');
            return;
        }
        if (!socket || socket.readyState !== WebSocket.OPEN) {
            setChatError('Connect to the game room before sending a message.');
            return;
        }

        try {
            socket.send(JSON.stringify({ type: 'chat:send', text }));
            setChatDraft('');
            setChatError('');
        } catch (error) {
            setChatError(`Unable to send message: ${error.message}`);
        }
    }

    const userEmail = user?.email;
    const finishGame = useCallback((winner, reason) => {
        if (gameFinishedRef.current) {
            return;
        }

        gameFinishedRef.current = true;
        setGameResult(winner);
        setGameEndReason(reason);
        setIsGameResultDialogOpen(true);
        setPromotionPrompt(null);
        setSelectedSquare(null);
        setSelectedCapturedPiece(null);

        if (userEmail) {
            setIsSavingHistory(true);
            const gameHistory = gameRoom?.gameId
                ? { gameId: gameRoom.gameId, winner }
                : { opponent: 'Opponent', winner };
            saveGameHistory(gameHistory)
                .catch((error) => setHistoryError(error.message))
                .finally(() => setIsSavingHistory(false));
        }
    }, [gameRoom?.gameId, userEmail]);

    finishGameRef.current = finishGame;

    const applySynchronizedGameState = useCallback((state) => {
        if (
            !state ||
            !Array.isArray(state.board) ||
            !state.capturedPieces ||
            !state.timerState ||
            !Array.isArray(state.moveHistory)
        ) {
            setGameSyncError('Received an invalid synchronized game state.');
            return;
        }

        const restorePiece = (piece) => piece
            ? new Piece(piece.id, piece.type, piece.player, piece.promoted)
            : null;
        const restoredBoard = state.board.map((row) => row.map(restorePiece));
        const restoredCapturedPieces = {
            sente: state.capturedPieces.sente.map(restorePiece),
            gote: state.capturedPieces.gote.map(restorePiece)
        };

        setBoard(restoredBoard);
        setCapturedPieces(restoredCapturedPieces);
        setTimerState(state.timerState);
        setMoveHistory(state.moveHistory);
        setLastMove(state.lastMove);
        setSelectedSquare(null);
        setSelectedCapturedPiece(null);
        setPromotionPrompt(null);
        nextMoveId.current = state.ply + 1;
        setGameSyncError('');

        if (state.winnerSide && finishGameRef.current) {
            const winner = state.winnerSide === mySide ? 'you' : 'opponent';
            finishGameRef.current(winner, state.endReason);
        }
    }, [mySide]);

    applyGameStateRef.current = applySynchronizedGameState;

    const recordMove = (player, pieceType, from, to) => {
        const moveNumber = nextMoveId.current++;
        const move = {
            id: `move-${moveNumber}`,
            turnLabel: `${Math.ceil(moveNumber / 2)}${player === 'sente' ? 'a' : 'b'}`,
            player,
            pieceType,
            from,
            to
        };
        setLastMove(move);
        setMoveHistory((previous) => [...previous, move]);
        return move;
    };

    useEffect(() => {
        if (!hasGameStarted) {
            return undefined;
        }

        const intervalId = window.setInterval(() => {
            setTimerState((previous) => {
                const activeTime = previous[previous.activePlayer];
                if (gameFinishedRef.current || activeTime <= 0) {
                    return previous;
                }

                return {
                    ...previous,
                    [previous.activePlayer]: activeTime - 1
                };
            });
        }, 1000);

        return () => window.clearInterval(intervalId);
    }, [hasGameStarted]);

    useEffect(() => {
        if (
            !hasGameStarted ||
            gameFinishedRef.current ||
            timerState[timerState.activePlayer] > 0
        ) {
            return;
        }

        const winnerSide = getOpponent(timerState.activePlayer);
        const winner = winnerSide === mySide ? 'you' : 'opponent';
        finishGame(winner, 'timeout');
    }, [finishGame, hasGameStarted, mySide, timerState]);

    useEffect(() => {
        const moveHistoryList = moveHistoryRef.current;
        if (moveHistoryList) {
            moveHistoryList.scrollTop = moveHistoryList.scrollHeight;
        }
    }, [moveHistory]);

    useEffect(() => {
        const boardColumn = boardColumnRef.current;
        if (!boardColumn) {
            return undefined;
        }

        const resizeObserver = new ResizeObserver(([entry]) => {
            setBoardColumnHeight(entry.contentRect.height);
        });
        resizeObserver.observe(boardColumn);

        return () => resizeObserver.disconnect();
    }, []);

    useEffect(() => {
        if (!promotionPrompt && promotionTriggerRef.current) {
            if (!gameResult) {
                promotionTriggerRef.current.focus();
            }
            promotionTriggerRef.current = null;
        }
    }, [promotionPrompt, gameResult]);

    const handleCapturedPieceClick = (player, piece) => {
        if (
            gameFinishedRef.current ||
            promotionPrompt ||
            player !== timerState.activePlayer ||
            (gameRoom && (
                gameRoom.status !== 'active' ||
                gameRoomConnection !== 'connected' ||
                player !== mySide
            ))
        ) {
            return;
        }
        setSelectedSquare(null);
        setSelectedCapturedPiece((selected) =>
            selected?.id === piece.id ? null : { id: piece.id, player }
        );
    };

    const completeBoardMove = (row, col, shouldPromote) => {
        if (!selectedSquare) {
            return;
        }

        const newBoard = board.map((r) => [...r]);
        const movingPiece = newBoard[selectedSquare.row][selectedSquare.col];
        const targetPiece = board[row][col];
        if (!movingPiece) {
            setSelectedSquare(null);
            return;
        }

        let nextCapturedPieces = capturedPieces;

        if (targetPiece && targetPiece.player !== movingPiece.player) {
            const capturedPiece = new Piece(
                targetPiece.id,
                targetPiece.type,
                targetPiece.player,
                targetPiece.promoted
            );
            capturedPiece.capture(movingPiece.player);
            nextCapturedPieces = {
                ...capturedPieces,
                [movingPiece.player]: [...capturedPieces[movingPiece.player], capturedPiece]
            };
            setCapturedPieces(nextCapturedPieces);
        }

        newBoard[selectedSquare.row][selectedSquare.col] = null;
        newBoard[row][col] = movingPiece;

        if (shouldPromote) {
            movingPiece.promote();
        }

        const move = recordMove(movingPiece.player, movingPiece.type, selectedSquare, { row, col });
        const nextMoveHistory = [...moveHistory, move];
        setBoard(newBoard);
        const nextPlayer = getOpponent(movingPiece.player);
        const nextTimerState = { ...timerState, activePlayer: nextPlayer };
        setTimerState(nextTimerState);
        setSelectedSquare(null);

        const isMate = isCheckmate(newBoard, nextPlayer, nextCapturedPieces);
        sendGameState({
            ply: nextMoveHistory.length,
            board: newBoard,
            capturedPieces: nextCapturedPieces,
            timerState: nextTimerState,
            moveHistory: nextMoveHistory,
            lastMove: move,
            winnerSide: isMate ? movingPiece.player : null,
            endReason: isMate ? 'checkmate' : null
        });

        if (isMate) {
            const winner = movingPiece.player === mySide ? 'you' : 'opponent';
            finishGame(winner, 'checkmate');
        }
    };

    const handlePromotionChoice = (shouldPromote) => {
        if (!promotionPrompt) {
            return;
        }

        const { row, col } = promotionPrompt.destination;
        setPromotionPrompt(null);
        completeBoardMove(row, col, shouldPromote);
    };

    const handleSquareClick = (row, col) => {
        if (
            gameFinishedRef.current ||
            promotionPrompt ||
            (gameRoom && (
                gameRoom.status !== 'active' ||
                gameRoomConnection !== 'connected' ||
                timerState.activePlayer !== mySide
            ))
        ) {
            return;
        }

        const targetPiece = board[row][col];

        if (selectedCapturedPiece) {
            if (selectedCapturedPiece.player !== timerState.activePlayer) {
                setSelectedCapturedPiece(null);
                return;
            }

            if (targetPiece !== null) {
                if (
                    targetPiece.player === selectedCapturedPiece.player &&
                    targetPiece.player === timerState.activePlayer
                ) {
                    setSelectedCapturedPiece(null);
                    setSelectedSquare({ row, col });
                }
                return;
            }

            const hand = capturedPieces[selectedCapturedPiece.player];
            const pieceToDrop = hand.find((piece) => piece.id === selectedCapturedPiece.id);
            if (!pieceToDrop) {
                setSelectedCapturedPiece(null);
                return;
            }
            if (!isLegalDrop(board, pieceToDrop, row, col, capturedPieces)) {
                return;
            }

            const newBoard = board.map((r) => [...r]);
            newBoard[row][col] = new Piece(
                pieceToDrop.id,
                pieceToDrop.type,
                pieceToDrop.player,
                pieceToDrop.promoted
            );
            const nextCapturedPieces = {
                ...capturedPieces,
                [selectedCapturedPiece.player]: capturedPieces[
                    selectedCapturedPiece.player
                ].filter((piece) => piece.id !== selectedCapturedPiece.id)
            };
            const nextPlayer = getOpponent(pieceToDrop.player);
            const nextTimerState = { ...timerState, activePlayer: nextPlayer };
            const move = recordMove(pieceToDrop.player, pieceToDrop.type, null, { row, col });
            const nextMoveHistory = [...moveHistory, move];
            setBoard(newBoard);
            setCapturedPieces(nextCapturedPieces);
            setTimerState(nextTimerState);
            setSelectedCapturedPiece(null);
            const isMate = isCheckmate(newBoard, nextPlayer, nextCapturedPieces);
            sendGameState({
                ply: nextMoveHistory.length,
                board: newBoard,
                capturedPieces: nextCapturedPieces,
                timerState: nextTimerState,
                moveHistory: nextMoveHistory,
                lastMove: move,
                winnerSide: isMate ? pieceToDrop.player : null,
                endReason: isMate ? 'checkmate' : null
            });
            if (isMate) {
                const winner = pieceToDrop.player === mySide ? 'you' : 'opponent';
                finishGame(winner, 'checkmate');
            }
            return;
        }

        if (!selectedSquare) {
            if (targetPiece?.player === timerState.activePlayer) {
                setSelectedSquare({ row, col });
            }
        } else {
            const movingPiece = board[selectedSquare.row][selectedSquare.col];
            if (!movingPiece) {
                setSelectedSquare(null);
                return;
            }
            if (movingPiece.player !== timerState.activePlayer) {
                setSelectedSquare(null);
                return;
            }
            if (targetPiece?.player === movingPiece.player) {
                setSelectedSquare(null);
                return;
            }
            if (!isLegalMove(board, movingPiece, selectedSquare, { row, col })) {
                return;
            }

            const lastRow = movingPiece.player === 'sente' ? 0 : 8;
            const isInPromotionZone = (squareRow) =>
                movingPiece.player === 'sente' ? squareRow <= 2 : squareRow >= 6;
            const canPromote = ['歩', '香', '桂', '銀', '飛', '角'].includes(movingPiece.type);
            const mustPromote =
                ((movingPiece.type === '歩' || movingPiece.type === '香') && row === lastRow) ||
                (movingPiece.type === '桂' &&
                    (movingPiece.player === 'sente' ? row <= 1 : row >= 7));
            const entersPromotionZone =
                isInPromotionZone(selectedSquare.row) || isInPromotionZone(row);

            if (
                canPromote &&
                !movingPiece.promoted &&
                !mustPromote &&
                entersPromotionZone
            ) {
                promotionTriggerRef.current = document.activeElement;
                setPromotionPrompt({
                    pieceType: movingPiece.type,
                    destination: { row, col }
                });
                return;
            }

            completeBoardMove(row, col, mustPromote);
        }
    };

    return (
        <main id="play-page" className="container" hidden={!isActive}>
            <section id="play-area">
                {gameResult && (isSavingHistory || !user?.email || historyError) && (
                    <p role="status">
                        {isSavingHistory && ' Saving game history...'}
                        {!user?.email && ' Sign in to save game history.'}
                        {historyError && ` Unable to save game history: ${historyError}`}
                    </p>
                )}

                <section id="player-info" className="play-area-sub-section">
                    <div id="player">
                        <h3>{gameRoom ? `You (${mySide})` : 'Player'}</h3>
                    </div>
                    <span aria-hidden="true">|</span>
                    <div id="opponent">
                        <h3>{gameRoom ? `Opponent (${opponentSide})` : 'Opponent'}</h3>
                    </div>
                </section>

                <div id="board-chat-layout">
                    <div
                        id="timer-history-column"
                        style={{ height: boardColumnHeight ? `${boardColumnHeight}px` : undefined }}
                    >
                        <section id="move-notation" className="play-area-sub-section">
                            <h3>Game History</h3>
                            <ol
                                id="move-history-list"
                                ref={moveHistoryRef}
                                aria-live="polite"
                            >
                                {moveHistory.map((move) => (
                                    <li key={move.id}>
                                        <MoveNotation
                                            move={move}
                                            gamePieceStyle={user?.gamePieceStyle}
                                            mySide={mySide}
                                        />
                                    </li>
                                ))}
                            </ol>
                        </section>
                    </div>

                    <div id="board-column" ref={boardColumnRef}>
                        <section id="opponent-captured" className="play-area-sub-section">
                            <h4>Opponent's Captured Pieces</h4>
                            <div className="captured-pieces">
                                {capturedPieces[opponentSide].map((piece) => (
                                    <div className="shogi-board-piece" key={piece.id}>
                                        <button
                                            className={
                                                selectedCapturedPiece?.id === piece.id ? 'selected' : ''
                                            }
                                            disabled={
                                                Boolean(gameRoom) ||
                                                timerState.activePlayer !== opponentSide ||
                                                Boolean(gameResult)
                                            }
                                            aria-label={`Select opponent's captured ${piece.type}`}
                                            onClick={() => handleCapturedPieceClick(opponentSide, piece)}
                                        >
                                            <PieceText
                                                type={piece.type}
                                                gamePieceStyle={user?.gamePieceStyle}
                                            />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </section>

                        <section id="board-section" className="play-area-sub-section">
                            <h3>Shogi Board</h3>

                            <div className="shogi-board-layout">
                                <div className="shogi-file-labels">
                                    {visualColumns.map((colIndex) => (
                                        <span key={colIndex}>
                                            {String.fromCharCode('a'.charCodeAt(0) + colIndex)}
                                        </span>
                                    ))}
                                </div>
                                <div className="shogi-rank-labels">
                                    {visualRows.map((rowIndex) => (
                                        <span key={rowIndex}>{9 - rowIndex}</span>
                                    ))}
                                </div>
                                <table
                                    className={`shogi-board${mySide === 'gote' ? ' gote-perspective' : ''}`}
                                >
                                    <tbody>
                                        {board.map((row, rowIndex) => (
                                            <tr key={rowIndex}>
                                                {row.map((cell, colIndex) => {
                                                    const isSelected =
                                                        selectedSquare?.row === rowIndex &&
                                                        selectedSquare?.col === colIndex;
                                                    const isLegalMove = legalMoveSquares.has(
                                                        `${rowIndex},${colIndex}`
                                                    );
                                                    const kingIsChecked =
                                                        cell && isKing(cell) && checkedKings[cell.player];

                                                    return (
                                                        <td key={colIndex}>
                                                            <button
                                                                className={[
                                                                    isSelected && 'selected',
                                                                    kingIsChecked && 'in-check'
                                                                ].filter(Boolean).join(' ')}
                                                                aria-label={
                                                                    kingIsChecked
                                                                        ? cell.player === mySide
                                                                            ? 'Your king is in check'
                                                                            : "Opponent's king is in check"
                                                                        : undefined
                                                                }
                                                                onClick={() => handleSquareClick(rowIndex, colIndex)}
                                                            >
                                                                {isLegalMove && (
                                                                    <span
                                                                        className={`legal-move-indicator${cell ? ' capture' : ''}`}
                                                                        aria-hidden="true"
                                                                    />
                                                                )}
                                                                {cell ? (
                                                                    <span
                                                                        className={
                                                                            user?.gamePieceStyle === 'cartoony'
                                                                                ? 'board-piece-label cartoon-piece-label'
                                                                                : 'board-piece-label'
                                                                        }
                                                                        style={{
                                                                            display: 'inline-block',
                                                                            transform:
                                                                                cell.player === 'gote'
                                                                                    ? 'rotate(180deg)'
                                                                                    : 'none'
                                                                        }}
                                                                    >
                                                                        <PieceText
                                                                            type={cell.type}
                                                                            gamePieceStyle={user?.gamePieceStyle}
                                                                        />
                                                                    </span>
                                                                ) : (
                                                                    ''
                                                                )}
                                                            </button>
                                                        </td>
                                                    );
                                                })}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </section>

                        <section id="player-captured" className="play-area-sub-section">
                            <h4>Your Captured Pieces</h4>
                            <div className="captured-pieces">
                                {capturedPieces[mySide].map((piece) => (
                                    <div className="shogi-board-piece" key={piece.id}>
                                        <button
                                            className={
                                                selectedCapturedPiece?.id === piece.id ? 'selected' : ''
                                            }
                                            disabled={
                                                timerState.activePlayer !== mySide ||
                                                Boolean(gameResult)
                                            }
                                            aria-label={`Select your captured ${piece.type}`}
                                            onClick={() => handleCapturedPieceClick(mySide, piece)}
                                        >
                                            <PieceText
                                                type={piece.type}
                                                gamePieceStyle={user?.gamePieceStyle}
                                            />
                                        </button>
                                    </div>
                                ))}
                            </div>
                            <p>Select a captured piece to replay it onto the board.</p>
                        </section>
                    </div>

                    <div
                        id="right-info-column"
                        style={{ height: boardColumnHeight ? `${boardColumnHeight}px` : undefined }}
                    >
                        <section id="timer-section" className="play-area-sub-section">
                            <h3>Timer</h3>
                            <p>Opponent: {formatTime(timerState[opponentSide])}</p>
                            <p>
                                Current Turn: {timerState.activePlayer === mySide ? 'You' : 'Opponent'}
                            </p>
                            <p>You: {formatTime(timerState[mySide])}</p>
                            <div id="last-move">
                                <h3>Last Move</h3>
                                <p>
                                    {lastMove
                                        ? (
                                            <MoveNotation
                                                move={lastMove}
                                                gamePieceStyle={user?.gamePieceStyle}
                                                mySide={mySide}
                                            />
                                        )
                                        : 'No moves yet'}
                                </p>
                            </div>
                        </section>
                        <section id="game-chat" className="play-area-sub-section">
                            <h3>Game Room</h3>
                            {!gameRoom ? (
                                <>
                                    <p>Create a room and share its invite code, or join another player’s room.</p>
                                    <div className="game-room-controls">
                                        <button
                                            type="button"
                                            className="btn btn-primary"
                                            onClick={handleCreateGameRoom}
                                            disabled={!user || isGameRoomRequestPending}
                                        >
                                            {isGameRoomRequestPending ? 'Please wait...' : 'Create game room'}
                                        </button>
                                        <form onSubmit={handleJoinGameRoom}>
                                            <label htmlFor="game-room-invite-code">Invite code</label>
                                            <div className="game-room-join-controls">
                                                <input
                                                    id="game-room-invite-code"
                                                    type="text"
                                                    value={inviteCodeInput}
                                                    onChange={(event) => setInviteCodeInput(
                                                        event.target.value.toUpperCase()
                                                    )}
                                                    maxLength={12}
                                                    pattern="[A-Fa-f0-9]{12}"
                                                    autoComplete="off"
                                                    required
                                                    disabled={!user || isGameRoomRequestPending}
                                                />
                                                <button
                                                    type="submit"
                                                    className="btn btn-secondary"
                                                    disabled={!user || isGameRoomRequestPending}
                                                >
                                                    Join
                                                </button>
                                            </div>
                                        </form>
                                    </div>
                                    {!user && <p>Sign in to create or join a game room.</p>}
                                </>
                            ) : (
                                <div className="game-room-status" aria-live="polite">
                                    <p>
                                        Invite code:{' '}
                                        <strong className="game-room-invite-code">
                                            {gameRoom.inviteCode}
                                        </strong>
                                    </p>
                                    <p>
                                        Room: {gameRoom.status === 'active'
                                            ? 'Both players have joined.'
                                            : 'Waiting for an opponent.'}
                                    </p>
                                    <p>Connection: {gameRoomConnection}</p>
                                    <p>
                                        Seats: Sente {gameRoom.seats?.sente ? 'filled' : 'open'} · Gote{' '}
                                        {gameRoom.seats?.gote ? 'filled' : 'open'}
                                    </p>
                                    <p className="game-room-notice">
                                        {gameRoom.status === 'active' && gameRoomConnection === 'connected'
                                            ? 'Moves sync with your opponent in this room.'
                                            : 'Waiting for both players to connect.'}
                                    </p>
                                </div>
                            )}
                            {gameRoomError && <p role="alert">{gameRoomError}</p>}
                            {gameSyncError && <p role="alert">{gameSyncError}</p>}
                            <div id="live-chat" ref={liveChatRef} aria-live="polite">
                                {chatMessages.length === 0 ? (
                                    <p>
                                        {gameRoom?.status === 'active'
                                            ? 'No messages yet.'
                                            : 'Chat is available after both players join.'}
                                    </p>
                                ) : (
                                    chatMessages.map((message) => (
                                        <p className="game-chat-message" key={message.id}>
                                            <strong>
                                                {message.senderRole === gameRoom?.role
                                                    ? 'You'
                                                    : message.senderRole === 'sente'
                                                      ? 'Sente'
                                                      : 'Gote'}
                                                :
                                            </strong>{' '}
                                            {message.text}
                                            <time dateTime={message.sentAt}>
                                                {new Date(message.sentAt).toLocaleTimeString()}
                                            </time>
                                        </p>
                                    ))
                                )}
                            </div>
                            <form className="game-chat-form" onSubmit={handleChatSubmit}>
                                <label className="visually-hidden" htmlFor="game-chat-input">
                                    Chat message
                                </label>
                                <input
                                    id="game-chat-input"
                                    type="text"
                                    maxLength={500}
                                    value={chatDraft}
                                    onChange={(event) => {
                                        setChatDraft(event.target.value);
                                        setChatError('');
                                    }}
                                    placeholder="Write a message..."
                                    disabled={
                                        !gameRoom ||
                                        gameRoom.status !== 'active' ||
                                        gameRoomConnection !== 'connected'
                                    }
                                />
                                <button
                                    className="btn btn-primary"
                                    type="submit"
                                    disabled={
                                        !gameRoom ||
                                        gameRoom.status !== 'active' ||
                                        gameRoomConnection !== 'connected'
                                    }
                                >
                                    Send
                                </button>
                            </form>
                            {chatError && <p role="alert">{chatError}</p>}
                        </section>
                    </div>
                </div>

            </section>
            {promotionPrompt && (
                <div
                    className="promotion-dialog-backdrop"
                    onKeyDown={(event) => {
                        if (event.key === 'Escape') {
                            event.preventDefault();
                            handlePromotionChoice(false);
                        } else if (event.key === 'Tab') {
                            const buttons = event.currentTarget.querySelectorAll(
                                'button:not(:disabled)'
                            );
                            const firstButton = buttons[0];
                            const lastButton = buttons[buttons.length - 1];
                            if (event.shiftKey && document.activeElement === firstButton) {
                                event.preventDefault();
                                lastButton.focus();
                            } else if (!event.shiftKey && document.activeElement === lastButton) {
                                event.preventDefault();
                                firstButton.focus();
                            }
                        }
                    }}
                >
                    <div
                        className="promotion-dialog"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="promotion-dialog-title"
                        aria-describedby="promotion-dialog-description"
                    >
                        <p className="promotion-dialog-eyebrow">Promotion available</p>
                        <h2 id="promotion-dialog-title">
                            Promote your {pieceNames[promotionPrompt.pieceType]?.toLowerCase()}?
                        </h2>
                        <p id="promotion-dialog-description">
                            Promoting changes how this piece moves. You can also keep it as it is.
                        </p>
                        <div className="promotion-dialog-actions">
                            <button
                                type="button"
                                className="promotion-dialog-secondary"
                                onClick={() => handlePromotionChoice(false)}
                            >
                                Keep unpromoted
                            </button>
                            <button
                                type="button"
                                className="promotion-dialog-primary"
                                autoFocus
                                onClick={() => handlePromotionChoice(true)}
                            >
                                Promote
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {gameResult && isGameResultDialogOpen && (
                <div
                    className="promotion-dialog-backdrop"
                    onKeyDown={(event) => {
                        if (event.key === 'Escape') {
                            event.preventDefault();
                            setIsGameResultDialogOpen(false);
                        } else if (event.key === 'Tab') {
                            const buttons = event.currentTarget.querySelectorAll(
                                'button:not(:disabled)'
                            );
                            const firstButton = buttons[0];
                            const lastButton = buttons[buttons.length - 1];
                            if (event.shiftKey && document.activeElement === firstButton) {
                                event.preventDefault();
                                lastButton.focus();
                            } else if (!event.shiftKey && document.activeElement === lastButton) {
                                event.preventDefault();
                                firstButton.focus();
                            }
                        }
                    }}
                >
                    <div
                        className="promotion-dialog"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="game-result-title"
                        aria-describedby="game-result-description"
                    >
                        <p className="promotion-dialog-eyebrow">Game over</p>
                        <h2 id="game-result-title">
                            {gameResult === 'you' ? 'You won!' : 'Opponent won!'}
                        </h2>
                        <p id="game-result-description">
                            {gameEndReason === 'timeout' ? 'Won by timeout.' : 'Won by checkmate.'}
                        </p>
                        {gameEndReason === 'checkmate' && (
                            <p className="game-result-last-move">
                                <strong>Last move:</strong>{' '}
                                {lastMove
                                    ? (
                                        <MoveNotation
                                            move={lastMove}
                                            gamePieceStyle={user?.gamePieceStyle}
                                            mySide={mySide}
                                        />
                                    )
                                    : 'No moves recorded.'}
                            </p>
                        )}
                        <div
                            className="game-result-timers"
                            role="group"
                            aria-label="Final timer values"
                        >
                            <p><strong>You:</strong> {formatTime(timerState.sente)}</p>
                            <p><strong>Opponent:</strong> {formatTime(timerState.gote)}</p>
                        </div>
                        <div className="promotion-dialog-actions">
                            <button
                                type="button"
                                className="promotion-dialog-primary"
                                autoFocus
                                onClick={() => setIsGameResultDialogOpen(false)}
                            >
                                Done
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </main>
    );
}