import React from 'react';
import { PieceText } from '../play/PieceText';

const goldMoves = [[1, 1], [1, 2], [1, 3], [2, 1], [2, 3], [3, 2]];

const pieceExamples = [
    {
        id: 'pawn',
        name: 'Pawn',
        type: '歩',
        legalMoves: [[1, 2]],
        description: 'Moves one square straight forward.',
        promotion: {
            type: 'と',
            name: 'Tokin',
            legalMoves: goldMoves,
            description: 'Moves like a gold general.'
        }
    },
    {
        id: 'lance',
        name: 'Lance',
        type: '香',
        legalMoves: [[0, 2], [1, 2]],
        description: 'Moves any number of clear squares straight forward.',
        promotion: {
            type: '杏',
            name: 'Promoted Lance',
            legalMoves: goldMoves,
            description: 'Moves like a gold general.'
        }
    },
    {
        id: 'knight',
        name: 'Knight',
        type: '桂',
        legalMoves: [[0, 1], [0, 3]],
        description: 'Jumps two squares forward and one square sideways.',
        promotion: {
            type: '圭',
            name: 'Promoted Knight',
            legalMoves: goldMoves,
            description: 'Moves like a gold general.'
        }
    },
    {
        id: 'silver',
        name: 'Silver General',
        type: '銀',
        legalMoves: [[1, 1], [1, 2], [1, 3], [3, 1], [3, 3]],
        description: 'Moves one square diagonally or straight forward.',
        promotion: {
            type: '全',
            name: 'Promoted Silver',
            legalMoves: goldMoves,
            description: 'Moves like a gold general.'
        }
    },
    {
        id: 'rook',
        name: 'Rook',
        type: '飛',
        legalMoves: [[0, 2], [1, 2], [2, 0], [2, 1], [2, 3], [2, 4], [3, 2], [4, 2]],
        description: 'Moves any distance horizontally or vertically, if its path is clear.',
        promotion: {
            type: '竜',
            name: 'Dragon',
            legalMoves: [
                [0, 2], [1, 1], [1, 2], [1, 3], [2, 0], [2, 1], [2, 3], [2, 4],
                [3, 1], [3, 2], [3, 3], [4, 2]
            ],
            description: 'Keeps rook movement and gains one-square diagonal moves.'
        }
    },
    {
        id: 'bishop',
        name: 'Bishop',
        type: '角',
        legalMoves: [[0, 0], [0, 4], [1, 1], [1, 3], [3, 1], [3, 3], [4, 0], [4, 4]],
        description: 'Moves any distance diagonally, if its path is clear.',
        promotion: {
            type: '馬',
            name: 'Horse',
            legalMoves: [
                [0, 0], [0, 4], [1, 1], [1, 2], [1, 3], [2, 1], [2, 3], [3, 1],
                [3, 2], [3, 3], [4, 0], [4, 4]
            ],
            description: 'Keeps bishop movement and gains one-square orthogonal moves.'
        }
    }
];

const nonPromotingPieces = [
    {
        id: 'king',
        name: 'King',
        type: '王',
        alternateType: '玉',
        legalMoves: [[1, 1], [1, 2], [1, 3], [2, 1], [2, 3], [3, 1], [3, 2], [3, 3]],
        description: 'Moves one square in any direction. Both king types move the same way.'
    },
    {
        id: 'gold',
        name: 'Gold General',
        type: '金',
        legalMoves: goldMoves,
        description: 'Moves one square forward, sideways, diagonally forward, or straight backward.'
    }
];

function MovementGrid({ piece, gamePieceStyle }) {
    return (
        <table className="shogi-board rules-piece-board" aria-label={`${piece.name} movement example`}>
            <tbody>
                {Array.from({ length: 5 }, (_, row) => (
                    <tr key={row}>
                        {Array.from({ length: 5 }, (_, col) => {
                            const isSelectedPiece = row === 2 && col === 2;
                            const isLegalMove = piece.legalMoves.some(
                                ([moveRow, moveCol]) => moveRow === row && moveCol === col
                            );

                            return (
                                <td
                                    key={col}
                                    className={
                                        isSelectedPiece
                                            ? 'shogi-selected-piece'
                                            : isLegalMove
                                                ? 'shogi-legal-move'
                                                : ''
                                    }
                                >
                                    <button
                                        type="button"
                                        aria-label={
                                            isSelectedPiece
                                                ? `${piece.name} piece`
                                                : isLegalMove
                                                    ? 'Example legal move'
                                                    : 'Empty square'
                                        }
                                    >
                                        {isSelectedPiece ? (
                                            <PieceText
                                                type={piece.type}
                                                gamePieceStyle={gamePieceStyle}
                                            />
                                        ) : (
                                            <span aria-hidden="true">　</span>
                                        )}
                                    </button>
                                </td>
                            );
                        })}
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

function PieceExample({ piece, isPromoted = false, gamePieceStyle }) {
    const form = isPromoted ? piece.promotion : piece;
    const { type, name, legalMoves, description } = form;
    const showAlternateType = piece.alternateType && gamePieceStyle !== 'english-names';

    return (
        <section
            id={isPromoted ? `${piece.id}-promoted` : piece.id}
            className={`rules-piece-card${isPromoted ? ' promoted' : ''}`}
        >
            <h2>
                {piece.name} (<PieceText type={type} gamePieceStyle={gamePieceStyle} />
                {showAlternateType && (
                    <> / <PieceText type={piece.alternateType} gamePieceStyle={gamePieceStyle} /></>
                )})
            </h2>
            <div className="rules-piece-layout">
                <MovementGrid
                    piece={{ ...piece, type, legalMoves }}
                    gamePieceStyle={gamePieceStyle}
                />
                <div className="rules-piece-details">
                    {isPromoted && <h3>Promoted</h3>}
                    <p className="rules-piece-symbol">
                        <PieceText type={type} gamePieceStyle={gamePieceStyle} />
                        {showAlternateType && (
                            <> / <PieceText type={piece.alternateType} gamePieceStyle={gamePieceStyle} /></>
                        )}
                    </p>
                    <p className="rules-piece-name"><strong>{name}</strong></p>
                    <p>{description}</p>
                </div>
            </div>
        </section>
    );
}

export function Rules({ user }) {
    const gamePieceStyle = user?.gamePieceStyle;

    return (
        <main className="container py-5">
            <section id="rules-introduction">
                <h2>How to Play Shogi</h2>
                <p>
                    Shogi is a two-player strategy game played on a 9 by 9 board.
                    Each player takes turns moving their pieces across the board.
                    The goal of the game is to checkmate your opponent's king.
                </p>
                <p>
                    The highlighted piece is shown in the center of each 5 by 5 grid.
                    Green squares show its movement. Promoted forms are paired with their pieces;
                    the King and Gold General are shown together because neither promotes.
                </p>
            </section>

            <div id="rules-pieces">
                {pieceExamples.map((piece) => (
                    <div className="rules-piece-pair" key={piece.id}>
                        <PieceExample piece={piece} gamePieceStyle={gamePieceStyle} />
                        <PieceExample
                            piece={piece}
                            isPromoted
                            gamePieceStyle={gamePieceStyle}
                        />
                    </div>
                ))}
                <div className="rules-piece-pair" key="non-promoting-pieces">
                    {nonPromotingPieces.map((piece) => (
                        <PieceExample
                            key={piece.id}
                            piece={piece}
                            gamePieceStyle={gamePieceStyle}
                        />
                    ))}
                </div>
            </div>

            <section id="piece-promotion">
                <h2>Promoting Pieces</h2>
                <p>
                    Each player has a promotion zone made up of the three ranks on the opponent's
                    side. A piece can promote when its move starts or ends in that zone. If
                    promotion is optional, the game asks you after a qualifying move.
                </p>
                <p>
                    Pawns, Lances, Knights, Silver Generals, Rooks, and Bishops can promote. Kings
                    and Gold Generals cannot.
                </p>
                <ul>
                    <li>A Pawn or Lance must promote when it reaches the last rank.</li>
                    <li>A Knight must promote when it reaches either of the last two ranks.</li>
                    <li>In other qualifying moves, promotion is optional.</li>
                </ul>
                <p>
                    A promoted Pawn, Lance, Knight, or Silver General moves like a Gold General.
                    A promoted Rook keeps its Rook moves and gains one-square diagonal moves; a
                    promoted Bishop keeps its Bishop moves and gains one-square orthogonal moves.
                    Captured promoted pieces return to their unpromoted form.
                </p>
            </section>

            <section id="piece-drops">
                <h2>Dropping Captured Pieces</h2>
                <p>
                    A captured piece changes sides and goes into the capturer's hand. If it was
                    promoted, it returns to its unpromoted form. On your turn, select a piece from
                    your captured pieces, then choose a highlighted empty square to drop it onto.
                    Dropping a piece uses your turn.
                </p>
                <ul>
                    <li>You can only drop a piece onto an empty square.</li>
                    <li>
                        A Pawn or Lance cannot be dropped on the last rank in its forward
                        direction, and a Knight cannot be dropped on either of the last two ranks.
                    </li>
                    <li>
                        You cannot drop an unpromoted Pawn on a file (column) that already has one
                        of your unpromoted Pawns.
                    </li>
                </ul>
                <p>
                    A dropped piece is unpromoted, but may promote on a later move that starts or
                    ends in the promotion zone. Standard Shogi also forbids a Pawn drop that
                    immediately checkmates; this game does not yet enforce that restriction.
                </p>
            </section>

            <section id="more-rules">
                <h2>More Rules Coming Soon</h2>
                <p>
                    Check, checkmate, and other special situations will be explained here as the
                    rules section is expanded.
                </p>
            </section>
        </main>
    );
}
