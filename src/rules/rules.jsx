import React from 'react';
import { PieceText } from '../play/PieceText';

const pieceExamples = [
    {
        id: 'pawn',
        name: 'Pawn',
        type: '歩',
        legalMoves: [[1, 2]],
        description: 'Moves one square forward. Pawns capture straight ahead.',
        promotion: {
            type: 'と',
            name: 'Tokin',
            legalMoves: [[1, 1], [1, 2], [1, 3], [2, 1], [2, 3], [3, 2]],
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

function PieceExample({ piece, isPromoted, gamePieceStyle }) {
    const type = isPromoted ? piece.promotion.type : piece.type;
    const name = isPromoted ? piece.promotion.name : piece.name;
    const legalMoves = isPromoted ? piece.promotion.legalMoves : piece.legalMoves;
    const description = isPromoted ? piece.promotion.description : piece.description;

    return (
        <section
            id={isPromoted ? `${piece.id}-promoted` : piece.id}
            className={`rules-piece-card${isPromoted ? ' promoted' : ''}`}
        >
            <h2>{piece.name} (<PieceText type={type} gamePieceStyle={gamePieceStyle} />)</h2>
            <div className="rules-piece-layout">
                <MovementGrid
                    piece={{ ...piece, type, legalMoves }}
                    gamePieceStyle={gamePieceStyle}
                />
                <div className="rules-piece-details">
                    {isPromoted && <h3>Promoted</h3>}
                    <p className="rules-piece-symbol">
                        <PieceText type={type} gamePieceStyle={gamePieceStyle} />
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
                    Green squares show its movement. Promotion examples appear beside them.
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
            </div>

            <section id="more-rules">
                <h2>More Rules Coming Soon</h2>
                <p>
                    Other pieces, capturing, dropping captured pieces, check, and checkmate
                    will be explained here as the rules section is expanded.
                </p>
            </section>
        </main>
    );
}
