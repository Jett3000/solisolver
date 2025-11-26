// card.js
export class Card {
    constructor(suit, rank) {
        this.suit = suit;
        this.rank = rank;

        // readable id used for printing (A/J/Q/K, FS, build pile placeholders)
        if (rank === -1) {
            this.stringID = "FS";
        } else if (rank === 0) {
            this.stringID = ` ${suit}`; // build pile placeholder
        } else if ([1, 11, 12, 13].includes(rank)) {
            const bank = { 1: "A", 11: "J", 12: "Q", 13: "K" };
            this.stringID = `${bank[rank]}${suit}`;
        } else {
            this.stringID = `${rank}${suit}`;
        }

        // colorize red suits for console output
        if (this.isRed()) {
            this.stringID = `\x1b[31m${this.stringID}\x1b[0m`;
        }
    }

    toString() {
        return this.stringID;
    }

    isRed() {
        return this.suit === "H" || this.suit === "D";
    }

    // can this card be placed onto `other` in the tableau?
    covers(other) {
        // a free space
        if (other.rank === -1) return true;

        // normal case: alternate colors and rank is one less
        return this.isRed() !== other.isRed() && this.rank === other.rank - 1;
    }

    // can this card go onto the build pile (same suit, rank +1)?
    buildsOn(other) {
        return this.suit === other.suit && this.rank === other.rank + 1;
    }
}
