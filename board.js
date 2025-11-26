import { Card } from "./card.js"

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
    }


    // possible moves refactor
    possibleMoves() {
        var moves = [];

        // gather all destinations as objects containing a stack and stack-type descriptor
        var destinations = [];
        // build piles
        for (const bp of this.buildpiles) {
            destinations.push(
                { type: "buildpile", stack: bp }
            )
        }
        // tableau columns
        for (const col of this.columns) {
            if (this.colIsFreeSpace(col)) {
                destinations.push(
                    { type: "freespace", stack: col[0] }
                )
            } else {
                destinations.push(
                    { type: "tableaustack", stack: col[col.length - 1] }
                )
            }
        }
        // deck slot
        if (this.deck.length == 0 && this.deckSlot.cards[0].rank == -1) {
            destinations.push(
                { type: "deckslot", stack: this.deckSlot }
            )
        }

        // consider each source against each destination
        // source: deck slot
        if (this.deckSlot.cards[0].rank != -1) {
            let deckSlotCard = this.deckSlot.cards[0];
            for (const dest of destinations) {
                if (dest.type == 'buildpile' && deckSlotCard.buildsOn(dest.stack)) {
                    moves.push(new Move('depo', this.deckSlot, dest.stack))
                    continue;
                }
                if (dest.type == 'tableaustack' && deckSlotCard.covers(dest.stack.lowCard())) {
                    moves.push(new Move('free', this.deckSlot, dest.stack))
                    continue;
                }
                if (dest.type == 'freespace') {
                    moves.push(new Move('free', this.deckSlot, dest.stack))
                    continue;
                }
            }
        }
        // source: drawpile
        if (this.drawpile.length) {
            let drawpileCard = this.drawpile[this.drawpile.length - 1].cards[0];
            for (const dest of destinations) {
                if (dest.type == 'buildpile' && drawpileCard.buildsOn(dest.stack.lowCard())) {
                    moves.push(new Move('draw', this.drawpile[this.drawpile.length - 1], dest.stack))
                    continue;
                }
                if (dest.type == 'tableaustack' && drawpileCard.covers(dest.stack.lowCard())) {
                    moves.push(new Move('draw', this.drawpile[this.drawpile.length - 1], dest.stack))
                    continue;
                }
                if (dest.type == 'freespace' ||
                    dest.type == 'deckslot') {
                    moves.push(new Move('draw', this.drawpile[this.drawpile.length - 1], dest.stack))
                    continue;
                }
            }
        }
        // source: each tableau column's bottom stacks
        for (const [i, col] of this.columns.entries()) {
            if (this.colIsFreeSpace(col)) continue;
            let moveableStack = col[col.length - 1];
            for (const dest of destinations) {
                if (dest.type == 'buildpile' && moveableStack.lowCard().buildsOn(dest.stack.lowCard())) {
                    moves.push(new Move('depo', moveableStack, dest.stack, i))
                    continue;
                }
                if (dest.type == 'tableaustack' && moveableStack.highCard().covers(dest.stack.lowCard())) {
                    if (moveableStack.highCard().rank == 1) continue // special case, dont move aces to tableau stacks
                    moves.push(new Move('move', moveableStack, dest.stack, i))
                    continue;
                }
                if (dest.type == 'freespace' && col.length > 1) {
                    moves.push(new Move('fill', moveableStack, dest.stack, i))
                    continue;
                }
                if (dest.type == 'deckslot') {
                    moves.push(new Move('bank', moveableStack, dest.stack, i))
                    continue;
                }
            }
        }
        if (this.deck.length) {
            moves.push(new Move('reveal'));
        }

        // move priority
        // adding cards to build piles
        let sortedMoves = moves.filter((m) => m.type == 'depo');
        sortedMoves = sortedMoves.concat(moves.filter((m) => m.type == 'draw' && this.buildpiles.includes(m.dest)));
        sortedMoves = sortedMoves.concat(moves.filter((m) => m.type == 'free' && this.buildpiles.includes(m.dest)));

        sortedMoves = sortedMoves.concat(moves.filter((m) => m.type == 'move'));
        sortedMoves = sortedMoves.concat(moves.filter((m) => m.type == 'free' && !sortedMoves.includes(m)));
        sortedMoves = sortedMoves.concat(moves.filter((m) => m.type == 'draw' && !sortedMoves.includes(m)));
        sortedMoves = sortedMoves.concat(moves.filter((m) => m.type == 'fill'));
        sortedMoves = sortedMoves.concat(moves.filter((m) => m.type == 'bank'));
        sortedMoves = sortedMoves.concat(moves.filter((m) => !sortedMoves.includes(m)));

        // console.log(sortedMoves);

        return sortedMoves;
    }

    stackIsFreeSpace(stack) {
        return stack.cards[0].rank == -1;
    }
    colIsFreeSpace(col) {
        return col[0].cards[0].rank == -1;
    }

    // places stack s0 onto the end of stack s1, then deletes s0
    performMove(move) {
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
                move.dest.addCard(move.stack.cards.pop());
                // handle case where depo'ing card empties stack
                if (move.stack.cards.length == 0) {
                    if (this.columns[move.data].length == 1) { // card was the only card in column
                        this.columns[move.data][0].addCard(new Card('FS', -1));
                    } else { // card's empty stack needs to be removed
                        this.columns[move.data].pop();
                    }
                }
                return;
            }
            case 'free': { // move a single card from the deck slot to a destination
                // append target stack's lowCard to destination stack
                move.dest.addCard(move.stack.cards.pop());
                // reset the deckslot to a free space
                this.deckSlot.addCard(new Card('FS', -1));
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


class Stack {
    constructor(cards) {
        this.cards = cards;
    }

    toString() {
        return this.cards.join(',')
    }

    highCard() {
        return this.cards[0];
    }

    lowCard() {
        return this.cards[this.cards.length - 1];
    }

    addCard(card) {
        this.addStack(new Stack([card]))
    }

    addStack(other) {
        // if stack is a free space
        if (this.cards.length == 1 && this.cards[0].rank == -1) {
            // override with the incoming cards
            this.cards = other.cards;
        } else {
            // otherwise concatenate cards
            this.cards = this.cards.concat(other.cards);
        }
    }
}



// represents a move in the game
// type: 
// stack: the stack to either move, or extract a card from to move
// dest:  the destination to move the stack or card to
// data:  contextual data for move types | 
//      "move" > target's column index
//      
class Move {
    constructor(type, stack, dest, data = null) {
        this.type = type;
        this.stack = stack;
        this.dest = dest;
        this.data = data;
    }

    toString() {
        if (this.type == 'depo' || this.type == 'bank') {
            return this.type + " | " + this.stack.lowCard() + " onto " + this.dest.lowCard();
        } else if (this.stack || this.dest) {
            return this.type + " | " + this.stack.highCard() + " onto " + this.dest.lowCard();
        } else {
            return this.type;
        }
    }
}

