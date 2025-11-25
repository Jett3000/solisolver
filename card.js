export class Card {
    constructor(suit, rank) {
        this.suit = suit;
        this.rank = rank;

        this.stringID = "" + this.rank + this.suit;
        if ([1, 11, 12, 13].includes(rank)) {
            let bank = { 1: "A", 11: "J", 12: "Q", 13: "K" }
            this.stringID = bank[rank] + this.suit;
        }
        if (rank == -1) this.stringID = "FS" // free space
        if (rank == 0) this.stringID = " " + suit; // build pile

        if (this.isRed()) {
            this.stringID = "\x1b[31m" + this.stringID + "\x1b[0m";
        }
    }

    toString() {
        return this.stringID;
    }

    isRed() {
        return this.suit == 'H' || this.suit == 'D';
    }

    // return true if this card can cover the given card or game space in the tableau
    covers(other) {
        // special case: free space in tableau
        if (other.rank == -1) return true;
        // special case: a free ace spot
        if (other.rank == 0 && this.rank == 1
            && other.suit == this.suit) return true;

        // general case
        return (this.isRed() != other.isRed()) && (this.rank == other.rank - 1)
    }

    // return true if this card can lie on top of the given card in the build pile
    buildsOn(other) {
        return this.suit == other.suit && this.rank == other.rank + 1;
    }
}