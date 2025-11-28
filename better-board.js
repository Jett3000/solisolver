import { type } from "node:os";
import { Card } from "./card.js"; // keep Card only if needed for debugging
import { log } from "node:console";

export class NewBoard {
    constructor() {
        // ---------- Create and shuffle deck ----------
        // Card IDs: 0–51 → suit*13 + (rank-1)
        this.deck = [];
        for (let suit = 0; suit < 4; suit++) {
            for (let rank = 1; rank <= 13; rank++) {
                this.deck.push(suit * 13 + (rank - 1));
            }
        }
        this._shuffle(this.deck);

        // ---------- deal tableau ----------
        // columns[i] = array of card IDs, from top of column to bottom
        this.columns = Array.from({ length: 7 }, (_, i) => {
            const cards = [];
            for (let j = 0; j <= i; j++) {
                cards.push(this.deck.pop());
            }
            return cards; // each column starts as array of card IDs
        });

        // ---------- build piles ----------
        // each pile simply stores its high card
        this.buildpiles = [-2, -3, -4, -5] // special flags for each initial buildpile

        // ---------- draw pile ----------
        // Initially empty; we reveal from deck
        this.drawpile = [];

        // ---------- deck slot (bank) ----------
        // -1 = empty
        this.deckslot = -1;

        // ---------- remaining deck (hidden cards) ----------
        // after dealing tableau, remaining cards go into the hidden deck
        this.deck = [...this.deck];

        // ---------- Move history ----------
        this.moveHistory = [];
    }

    gatherSources() {
        const sources = [];

        // tableau columns
        for (const [i, col] of this.columns.entries()) {
            if (col[0] < 0) continue; // skip free spaces
            // always push the lowest card in the column
            sources.push({
                type: "tableau",
                card: col[col.length - 1],
                col: col,
                pos: col.length - 1,
                toString() {
                    return cardToString(this.card);
                }
            });

            if (col.length < 2) continue; // solo card
            if (!covers(col[col.length - 1], col[col.length - 2])) continue; // doesnt stack

            // push the highest card in the lowest stack of cards on the column
            let traverseIndex = col.length - 1;
            while (traverseIndex > 0 && covers(col[traverseIndex], col[traverseIndex - 1])) {
                traverseIndex--;
            }
            sources.push({
                type: "tableau",
                card: col[traverseIndex],
                col: col,
                pos: traverseIndex,
                toString() {
                    return cardToString(this.card);
                }
            });
        }

        // drawpile
        if (this.drawpile.length > 0) {
            sources.push({
                type: "drawpile",
                card: this.drawpile[this.drawpile.length - 1],
                toString() {
                    return cardToString(this.card);
                }
            });
        }

        // deckslot if not empty
        if (this.deckslot > 0) {
            sources.push({
                type: "deckslot",
                card: this.deckslot,
                toString() {
                    return cardToString(this.card);
                }
            });
        }

        // build piles if not empty or aces
        for (const pile of this.buildpiles) {
            if (pile < 2) continue;
            sources.push({
                type: "buildpile",
                card: pile,
                toString() {
                    return cardToString(this.card);
                }
            });
        }
        return sources;
    }

    gatherDestinations() {
        const destinations = [];

        // tableau destinations 
        // limit to one free space considered each move
        let freespaceGathered = false;
        for (const [i, col] of this.columns.entries()) {
            if (col[0] == -1) {
                if (freespaceGathered) {
                    continue
                }
                freespaceGathered = true;
            }
            destinations.push({
                type: "tableau",
                card: col[col.length - 1],
                col: col
            });
        }

        // build piles
        for (const [i, pile] of this.buildpiles.entries()) {
            destinations.push({
                type: "buildpile",
                card: pile,
                pileIndex: i
            });
        }

        // deckslot
        if (this.deck.length === 0 && this.deckslot == -1) {
            destinations.push({
                type: "deckslot",
                card: this.deckslot
            });
        }
        return destinations;
    }

    findAllLegalMoves() {
        const sources = this.gatherSources()
        const destinations = this.gatherDestinations()

        const moves = [];
        for (const src of sources) {
            for (const rule of RULES) {
                if (!rule.sourceTypes.includes(src.type)) continue;
                for (const dest of destinations) {
                    if (!rule.destTypes.includes(dest.type)) continue;
                    if (!rule.condition(src, dest)) continue;

                    moves.push(rule.create(src, dest));
                }
            }
        }
        if (this.deck.length > 0) moves.push(new Move(
            `reveal cards`, // each move needs a human readable sentence
            (board) => {
                let c = 3;
                while (c--) {
                    board.drawpile.push(board.deck.pop())
                }
            }));

        return moves.sort();
    }

    performMove(move) {
        move.execute(this);
    }


    // ---------------- Shuffle helper ----------------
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


    prettyPrint() {
        // ----- Build Piles -----
        const suits = ["♠", "♦", "♣", "♥"];
        const buildPileStr = this.buildpiles.map((bp, i) => {
            if (bp < 0) return `[${suits[i]}]`; // empty build pile with suit
            return cardToString(bp);          // top card if present
        }).join("\t");
        console.log("\t\t\t" + buildPileStr + "\n");

        // ----- Draw Pile / Deck Slot -----
        let drawSectionString = (this.deck.length > 0 ? `${this.deck.length}` : `${cardToString(this.deckslot)}`) + ' | ';
        this.drawpile.forEach((card, i) => { drawSectionString += cardToString(card) + ', ' });
        console.log(drawSectionString + '\n');


        // ----- Tableau -----
        const maxColHeight = Math.max(...this.columns.map(col => col.length));
        for (let row = 0; row < maxColHeight; row++) {
            let line = "";
            for (let col = 0; col < this.columns.length; col++) {
                const cardID = this.columns[col][row];
                if (cardID !== undefined) {
                    line += cardToString(cardID) + "\t";
                } else {
                    line += " \t";
                }
            }
            console.log(line);
        }
        console.log();
    }
}

// card helpers
function cardToString(cardId) {
    if (cardId < 0) return cardId === -1 ? "FS" : "--"; // empty or invalid
    const suits = ["♠", "♦", "♣", "♥"]
    const rank = cardRank(cardId);
    const suit = suits[cardSuit(cardId)];
    const rankStr = rank === 1 ? "A" :
        rank == 10 ? "T" :
            rank === 11 ? "J" :
                rank === 12 ? "Q" :
                    rank === 13 ? "K" : rank;
    const colString = isRed(cardId) ? `\x1b[31m${rankStr} ${suit}\x1b[0m` : `${rankStr} ${suit}`;
    return colString
}

function cardSuit(cardId) {
    return Math.floor(cardId / 13);
}

function isRed(cardId) {
    if (cardId < 0) return false;
    const suit = cardSuit(cardId)
    return suit === 1 || suit === 3; // Diamonds or Hearts
}

function covers(lowCard, highCard) {
    if (highCard == -1) return true // can always cover free spaces
    return isRed(lowCard) != isRed(highCard) && cardRank(highCard) - cardRank(lowCard) == 1;
}

function buildsOn(card, pile) {
    if (pile < 0 && cardRank(card) == 1 && -2 - cardSuit(card) == pile) return true; // empty build pile special cases
    return cardSuit(card) == cardSuit(pile) && cardRank(pile) == cardRank(card) - 1;
}

function cardRank(cardID) {
    return (cardID % 13) + 1;
}


const RULES = [
    // ===== move cards or stacks of cards within the tableau =====
    {
        sourceTypes: ["tableau"],
        destTypes: ["tableau"],
        condition: (src, dest) =>
            covers(src.card, dest.card) && // solitaire alternating pattern
            cardRank(src.card) !== 1 && // no moving aces
            !(src.pos == 0 && dest.card == -1) && // no bouncing between freespaces
            !(covers(src.card, src.col[src.pos - 1]) && dest.card > 0), // no moving off the stack unless to free space

        create: (src, dest) => new Move(
            `move ${cardToString(src.card)} onto ${cardToString(dest.card)}`,
            (board) => {
                // if column is a freespace, remove the freespace card
                if (dest.col[0] == -1) {
                    dest.col.pop();
                }
                dest.col.push(...src.col.splice(src.pos));
                // handle case where this creates a free space (moves the only stack of any size off the column)
                if (src.col.length == 0) {
                    src.col.push(-1);
                }
            }),
    },

    // ===== pop a single card from a tableau column =====
    {
        sourceTypes: ["tableau"],
        destTypes: ["buildpile"],
        condition: (src, dest) =>
            buildsOn(src.card, dest.card) &&
            src.pos == src.col.length - 1,
        create: (src, dest) => new Move(
            `deposit ${cardToString(src.card)} to build pile`, // each move needs a human readable sentence
            (board) => {
                board.buildpiles[dest.pileIndex] = src.col.pop();
                // handle case where this creates free space
                if (src.col.length == 0) {
                    src.col.push(-1)
                }
            }),
    },
    {
        sourceTypes: ["tableau"],
        destTypes: ["deckslot"],
        condition: (src, dest) =>
            cardRank(src.card) > 1 &&       // dont bank aces
            src.pos == src.col.length - 1,  // only the last card in each column is valid
        create: (src, dest) => new Move(
            `bank ${cardToString(src.card)} in deckslot`,
            (board) => {
                board.deckslot = src.col.pop()
                // handle case where this creates free space
                if (src.col.length == 0) {
                    src.col.push(-1)
                }
            }
        )
    },

    // ===== draw from the top of the draw pile =====
    {
        sourceTypes: ["drawpile"],
        destTypes: ["tableau"],
        condition: (src, dest) => covers(src.card, dest.card) && cardRank(src.card) > 1,
        create: (src, dest) => new Move(
            `draw ${cardToString(src.card)} onto ${cardToString(dest.card)}`,
            (board) => {
                // handle case where drawing onto freespace
                if (dest.card == -1) dest.col.pop();

                dest.col.push(board.drawpile.pop())
            }
        )
    },
    {
        sourceTypes: ["drawpile"],
        destTypes: ["deckslot"],
        condition: () => true,
        create: (src, dest) => new Move(
            `draw to deckslot`,
            (board) => {
                board.deckslot = board.drawpile.pop()
            }
        )
    },
    {
        sourceTypes: ["drawpile"],
        destTypes: ["buildpile"],
        condition: (src, dest) => buildsOn(src.card, dest.card),
        create: (src, dest) => new Move(
            `draw ${cardToString(src.card)} to build pile`,
            (board) => {
                board.buildpiles[dest.pileIndex] = board.drawpile.pop();
            }),
    },

    // ===== move cards out of the deck slot =====
    {
        sourceTypes: ["deckslot"],
        destTypes: ["tableau"],
        condition: (src, dest) => covers(src.card, dest.card),
        create: (src, dest) => new Move(
            `free ${cardToString(src.card)} onto ${cardToString(dest.card)}`,
            (board) => {
                dest.col.push(board.deckslot)
                board.deckslot = -1;
            }
        )
    },
    {
        sourceTypes: ["deckslot"],
        destTypes: ["buildpile"],
        condition: (src, dest) => buildsOn(src.card, dest.card),
        create: (src, dest) => new Move(
            `free ${cardToString(src.card)} to build pile`,
            (board) => {
                board.buildpiles[dest.pileIndex] = board.deckslot;
                board.deckslot = -1
            }),
    },

];

class Move {
    constructor(string, execute) {
        this.string = string;
        this.execute = execute;
    }

    toString() {
        return this.string;
    }
}