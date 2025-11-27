import { Card, Stack } from "./card.js"

export class Board {
    constructor() {
        // create and shuffle a new deck for the game
        this.deck = [];
        for (let r = 1; r <= 13; r++) {
            for (let s of ['S', 'D', 'C', 'H']) {
                let card = new Card(s, r);
                this.deck.push(card)
            }
        };
        this.deck = this._shuffle(this.deck);

        // deal the tableau
        this.columns = [];
        for (let i = 1; i <= 7; i++) {
            let cards = [];
            let c = i;
            while (c--) {
                cards.push(this.deck.pop());
            }
            this.columns.push(this.cardsToStacks(cards));
        }

        this.drawpile = [];
        this.buildpiles = [
            new Stack([new Card('S', 0)]),
            new Stack([new Card('D', 0)]),
            new Stack([new Card('C', 0)]),
            new Stack([new Card('H', 0)])
        ];
        this.deckSlot = new Stack([new Card('FS', -1)]) // special limited free space

        this.moveHistory = [];
    }

    copyBoard() {
        let newBoard = new Board();
        newBoard.deck = this.deck.map(c => new Card(c.suit, c.rank));
        newBoard.columns = this.columns.map(col =>
            col.map(stack => new Stack(stack.cards.map(c => new Card(c.suit, c.rank))))
        );
        newBoard.drawpile = this.drawpile.map(stack =>
            new Stack(stack.cards.map(c => new Card(c.suit, c.rank)))
        );
        newBoard.buildpiles = this.buildpiles.map(stack =>
            new Stack(stack.cards.map(c => new Card(c.suit, c.rank)))
        );
        newBoard.deckSlot = new Stack(this.deckSlot.cards.map(c => new Card(c.suit, c.rank)));
        newBoard.moveHistory = [...this.moveHistory]; // shallow copy is fine if moves are immutable

        return newBoard;
    }


    colIsFreeSpace(col) {
        return col[0].cards[0].rank == -1;
    }

    performMove(move) {
        this.moveHistory.push(move);
        move.execute(this);
    }

    // takes an array of cards, returns an array of stacks, 
    // combining valid cards into one stack where possible
    cardsToStacks(cardArray) {
        let stacks = [];
        let stack = new Stack([cardArray.shift()]);
        while (cardArray.length) {
            let curr = cardArray.shift();
            if (curr.covers(stack.lowCard())) {
                stack.addStack(new Stack([curr]));
            } else {
                stacks.push(stack)
                stack = new Stack([curr]);
            }
        }
        stacks.push(stack);
        return stacks;
    };



    prettyPrint() {
        /* build piles */
        let bpString = "\t\t\t";
        for (const bp of this.buildpiles) {
            bpString += bp.lowCard() + '\t';
        }
        console.log(bpString + '\n');

        /* draw pile */
        let deckCounter = this.deck.length ? "" + this.deck.length + " | " : this.deckSlot.cards[0].toString() + " | "
        let drawpileString = "";
        for (const stack of this.drawpile) {
            if (stack.highCard().isRed()) {
                drawpileString += stack.highCard().toString() + ', ';
            } else {
                drawpileString += stack.highCard().toString() + ', ';
            }
        }
        drawpileString = drawpileString.trim().slice(0, -1) // remove trailing comma
        console.log(deckCounter + drawpileString + '\n');

        /* tableau */
        // unpack stacked representation
        let cardColumns = [];
        let maxStack = 0;
        let maxStackContents = ''
        for (const c of this.columns) {
            let col = [];
            for (const stack of c) {
                col = col.concat(stack.cards);

                if (stack.cards.length >= maxStack) {
                    maxStack = stack.cards.length;
                    maxStackContents = stack.cards.join(',')
                }
            }
            cardColumns.push(col)
        }

        // find the longest column
        let maxCol = 0;
        for (let c of cardColumns) {
            maxCol = Math.max(maxCol, c.length)
        }

        // print the game
        for (let i = 0; i < maxCol; i++) {
            let string = "";
            for (let c of cardColumns) {
                if (c[i]) {
                    if (c[i].isRed()) {
                        string += c[i].toString() + "\t"
                    } else {
                        string += c[i].toString() + '\t'
                    }
                } else {
                    string += ' \t'
                }
            }
            console.log(string);
        }
        console.log();
    }

    resetDeckSlot() {
        this.deckSlot = new Stack([new Card('FS', -1)]);
    }


    _shuffle(array) {
        let m = array.length, i, temp;

        while (m > 0) {
            i = Math.floor(Math.random() * m--);
            temp = array[m];
            array[m] = array[i];
            array[i] = temp;
        }

        return array;
    }
}





export class Move {
    constructor(type, string, board, execute) {
        this.type = type;
        this.string = string;
        this.board = board;
        this.execute = execute;
    }

    toString() {
        return this.string;
    }
}

