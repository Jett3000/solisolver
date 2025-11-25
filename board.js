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



    _possibleMoves() {
        // gather possible destinations
        let destinations = [];

        // check build piles
        for (const b of this.buildpiles) {
            if (b.length > 0) {
                destinations.push(b[b.length - 1])
            } else {
                destinations.push(new Card('F', -2))
            }
        }


        for (const c of this.columns) {
            if (c.length > 0) {
                destinations.push(c[c.length - 1])
            }
        }

        // check each column for moveable cards
        for (const c of this.columns) {
            if (c.length == 0) continue;
            // find the highest eligble card in the stack
            let movingCard;
            if (c.length == 1) {
                movingCard = c[0];
            } else {
                for (let i = c.length - 1; i >= 0; i--) {
                    movingCard = c[i];
                    if (i == 0 || !c[i].covers(c[i - 1])) break;
                }
            }

            // test against destinations
            for (const d of destinations) {
                if (movingCard.covers(d)) {
                    console.log("Move " + movingCard + " over " + d);
                }
            }
        }
    }

    possibleMoves() {
        // tpyes of moves: 
        // tableau to build pile, draw pile to build pile,
        // draw pile to tableau stack, tableau stack to tableasu stack,
        // tableau stack to free space, draw pile to free space, reveal more cards
        var moves = [];
        var destinations = [];

        // add build piles to destinations
        for (const b of this.buildpiles) {
            destinations.push(b);
        }

        // check lowest card of each uncovered stack for build pile moves
        for (const col of this.columns) {
            if (!col.length) continue;
            let lowestCard = col[col.length - 1].lowCard();
            for (const dest of destinations) {
                if (lowestCard.buildsOn(dest.highCard())) {
                    moves.push(new Move('deposit', col[col.length - 1], dest))
                }
            }
        }
        // check the top draw pile card for build pile moves
        if (this.drawpile.length) {
            let drawPileTopCard = this.drawpile[this.drawpile.length - 1].highCard();
            for (const dest of destinations) {
                if (drawPileTopCard.buildsOn(dest.highCard())) {
                    moves.push(new Move('deposit', this.drawpile[this.drawpile.length - 1], dest))
                }
            }
        }
        // buildpile move seach complete


        // replace destinations with each tableau columns' lowest stack, ignore free spaces for now
        destinations = [];
        for (const col of this.columns) {
            if (col.length > 0) {
                const bottomStack = col[col.length - 1];
                destinations.push(bottomStack);
            }
        }
        // check for moving from draw pile to tableau columns
        if (this.drawpile.length) {
            let drawPileTopCard = this.drawpile[this.drawpile.length - 1].highCard();
            for (const dest of destinations) {
                if (drawPileTopCard.covers(dest.lowCard())) {
                    moves.push(new Move('depo', this.drawpile[this.drawpile.length - 1], dest))
                }
            }
        }
        // check each column's last stack for moves to other columns
        for (const col of this.columns) {
            if (col.length == 0) continue; // skip empty columns
            let moveableStack = col[col.length - 1]
            for (const dest of destinations) {
                if (moveableStack == dest) continue; // can't move onto self
                if (moveableStack.highCard().covers(dest.lowCard())) {
                    moves.push(new Move('move', moveableStack, dest));
                }
            }
        }
        // intra-tableau move search complete

        // replace destinations with free spaces in tableau
        destinations = [];
        for (const col of this.columns) {

        }


        // if deck is not depleted, possible to reveal more cards
        if (this.deck.length) {
            moves.push(new Move('reveal', null, null))
        }
        return moves;
    }

    // places stack s0 onto the end of stack s1, then deletes s0
    performMove(move) {
        if (move.type == 'reveal') {
            let c = 3;
            while (c--) {
                this.drawpile.push(new Stack([this.deck.pop()]))
            }
            return;
        }

        if (move.type == 'deposit') {
            move.destination.addStack(move.stack);
            if (this.drawpile[this.drawpile.length - 1] == move.stack) {
                this.drawpile.pop();
                return;
            }
            // search cols for stack to delete
            for (const c of this.columns) {
                let index = c.findIndex(x => x == move.stack);
                if (index != -1) {
                    c.splice(index, 1);
                }
            }
        }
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
        console.log("largest stack is " + maxStack + " | " + maxStackContents);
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

    highCard() {
        return this.cards[0];
    }

    lowCard() {
        return this.cards[this.cards.length - 1];
    }

    addCard(card) {
        this.addStack([card])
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




class Move {
    constructor(type, stack, destination) {
        this.type = type;
        this.stack = stack;
        this.destination = destination;
    }

    toString() {
        if (this.stack || this.destination) {
            return this.type + " | " + this.stack.highCard() + " onto " + this.destination.lowCard();
        } else {
            return this.type;
        }
    }
}

