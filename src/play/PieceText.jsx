import React from 'react';

const englishPieceLabels = {
    '歩': 'P',
    '香': 'L',
    '桂': 'N',
    '銀': 'S',
    '金': 'G',
    '王': 'K',
    '玉': 'K',
    '飛': 'R',
    '角': 'B',
    'と': 'P',
    '杏': 'L',
    '圭': 'N',
    '全': 'S',
    '竜': 'R',
    '馬': 'B'
};

const promotedPieceTypes = new Set(['と', '杏', '圭', '全', '竜', '馬']);

const cartoonPieceImages = {
    '歩': 'Pawn.png',
    '香': 'Lance.png',
    '桂': 'Knight.png',
    '銀': 'Silver-General.png',
    '金': 'Gold-General.png',
    '王': 'Sente-King.png',
    '玉': 'Gote-King.png',
    '飛': 'Rook.png',
    '角': 'Bishop.png',
    'と': 'Promoted-Pawn.png',
    '杏': 'Promoted-Lance.png',
    '圭': 'Promoted-Knight.png',
    '全': 'Promoted-Silver.png',
    '竜': 'Promoted-Rook.png',
    '馬': 'Promoted-Bishop.png'
};

const pieceNames = {
    '歩': 'Pawn',
    '香': 'Lance',
    '桂': 'Knight',
    '銀': 'Silver General',
    '金': 'Gold General',
    '王': 'King',
    '玉': 'King',
    '飛': 'Rook',
    '角': 'Bishop',
    'と': 'Promoted pawn',
    '杏': 'Promoted lance',
    '圭': 'Promoted knight',
    '全': 'Promoted silver',
    '竜': 'Promoted rook',
    '馬': 'Promoted bishop'
};

export function PieceText({ type, gamePieceStyle }) {
    if (gamePieceStyle === 'cartoony' && cartoonPieceImages[type]) {
        return (
            <img
                className="cartoon-piece-image"
                src={`/images/cartoon-pieces/${cartoonPieceImages[type]}`}
                alt={`${pieceNames[type]} piece`}
                draggable="false"
            />
        );
    }

    if (gamePieceStyle !== 'english-names' || !englishPieceLabels[type]) {
        return type;
    }

    return (
        <span>
            {englishPieceLabels[type]}
            {promotedPieceTypes.has(type) && (
                <sup className="piece-promotion-mark" aria-hidden="true">+</sup>
            )}
        </span>
    );
}
