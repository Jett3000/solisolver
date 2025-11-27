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
        switch (move.type) {
            case 'reveal': { // draw three cards from deck into drawpile
                let c = 3;
                while (c-- && this.deck.length) {
                    this.drawpile.push(new Stack([this.deck.pop()]))
                }
                return;
            }
            case 'draw': { // move the top drawpile stack (always one card) to the target stack
                // add the target stack to it's destination 
                move.dest.addStack(move.stack);
                // pop the draw pile to cleanup
                this.drawpile.pop();
                return;
            }
            case 'fill':
            case 'move': { // move a stack in the tableau to a destination
                // append target stack to destination stack
                move.dest.addStack(move.stack);
                // remove target stack from tableau column
                this.columns[move.data].pop();
                // if deleting target stack empties column, populate with a free space stack
                if (this.columns[move.data].length === 0) {
                    this.columns[move.data].push(new Stack([new Card('FS', -1)]))
                }
                return;
            }
            case 'bank':
            case 'depo': { // move a single card from the tableau to a destination
                // append target stack's lowCard to destination stack
                move.


                    dest.addCard(move.stack.cards.pop());
                if (move.data === 'undefined') return;
                if (move.data >= 0) { // card originated from tableau
                    this.columns[move.data].pop();
                    if (this.columns[move.data].length == 0) { // card was the only card in column
                        this.columns[move.data].push(new Stack([new Card('FS', -1)])); // replace with free space
                    }
                } else if (move.data == -1) { // card is coming out of deck slot
                    this.deckSlot = new Stack([new Card('FS', -1)]);
                }
                return;
            }
            case 'free': { // move a single card from the deck slot to a destination
                // append target stack's lowCard to destination stack
                move.dest.addCard(move.stack.cards.pop());
                // reset the deckslot to a free space
                this.deckSlot = new Stack([new Card('FS', -1)]);
                return;
            }
        }
        console.log("couldnt handle move: " + move);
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





// represents a move in the game
// type: 
// stack: the stack to either move, or extract a card from to move
// dest:  the destination to move the stack or card to
// data:  contextual data for move types | 
//      "move" > target's column index
//      
export class Move {
    constructor(type, stack, dest, score = 0, data = null) {
        this.type = type;
        this.stack = stack;
        this.dest = dest;
        this.score = score;
        this.data = data;
    }

    toString() {
        if (this.type == 'depo' || this.type == 'bank') {
            return `${this.type} | ${this.stack.lowCard()} onto ${this.dest.lowCard()} | ${this.score}`;
        } else if (this.stack || this.dest) {
            return `${this.type} | ${this.stack.highCard()} onto ${this.dest.lowCard()} | ${this.score}`;
        } else {
            return this.type;
        }
    }
}

