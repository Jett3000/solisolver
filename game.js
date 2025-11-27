// game.js
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { Board, Move } from "./board.js";
import { Card, Stack } from "./card.js"
import { log } from "node:console";




const rl = readline.createInterface({ input, output });

function aceInStacks(cardStacks) {
    let cardsSeen = 0;
    for (const stack of cardStacks) {
        for (const card of stack.cards) {
            if (card.rank == 1) return 10 - cardsSeen;
        }
    }
    return 0;
}

// ---------------------------------------------
// RULE DEFINITIONS
// ---------------------------------------------
const RULES = [

    // ===== add to build pile =====

    {
        sourceTypes: ["tableau"],
        destTypes: ["buildpile"],
        condition: (src, dest) =>
            src.stack.lowCard().buildsOn(dest.stack.lowCard()),
        create: (board, src, dest) => new Move(
            "depo",
            board,
            (board) => {
                board.cols[src.columnIndex].cards.pop()
            }),
    },

    {
        sourceTypes: ["drawpile"],
        destTypes: ["buildpile"],
        condition: (src, dest) =>
            src.stack.lowCard().buildsOn(dest.stack.lowCard()),
        create: (src, dest) => new Move("draw", src.stack, dest.stack, 100)
    },

    {
        sourceTypes: ["deckSlot"],
        destTypes: ["buildpile"],
        condition: (src, dest) =>
            src.stack.lowCard().buildsOn(dest.stack.lowCard()),
        create: (src, dest) => new Move("depo", src.stack, dest.stack, 100, src.columnIndex)
    },

    // ===== move stacks from within the tableau =====

    {
        sourceTypes: ["tableau"],
        destTypes: ["tableau"],
        condition: (src, dest) =>
            src.stack.highCard().covers(dest.stack.lowCard()) &&
            src.stack.highCard().rank !== 1, // no ace moves
        create: (src, dest) => new Move("move", src.stack, dest.stack, (src.onlyStackFlag ? 90 : 65) + aceInStacks(src.columnContents), src.columnIndex)
    },

    {
        sourceTypes: ["tableau"],
        destTypes: ["freespace"],
        condition: (src, dest) => src.onlyStackFlag ? false : true,
        create: (src, dest) => new Move("fill", src.stack, dest.stack, src.stack.cards[0].rank + (src.freeSpaces > 1 ? 30 : 0) + aceInStacks(src.columnContents), src.columnIndex)
    },

    // ===== bank cards in the deck slot =====

    {
        sourceTypes: ["tableau", "buildpile"],
        destTypes: ["deckSlot"],
        condition: (src, dest) => true,
        create: (src, dest) => new Move("bank", src.stack, dest.stack, (src.onlyStackFlag && src.stack.cards.length == 1 && src.stack.cards[0].rank > 1) ? 50 : 10, src.columnIndex)
    },

    // ===== draw from the top of the draw pile =====

    {
        sourceTypes: ["drawpile"],
        destTypes: ["tableau"],
        condition: (src, dest) =>
            src.stack.lowCard().covers(dest.stack.lowCard()),
        create: (src, dest) => new Move("draw", src.stack, dest.stack, 40 + (13 - src.stack.cards[0].rank))
    },

    {
        sourceTypes: ["drawpile"],
        destTypes: ["freespace", "deckSlot"],
        condition: () => true,
        create: (src, dest) => new Move("draw", src.stack, dest.stack, 10)
    },

    // ===== move cards out of the deck slot =====

    {
        sourceTypes: ["deckSlot"],
        destTypes: ["tableau"],
        condition: (src, dest) =>
            src.stack.lowCard().covers(dest.stack.lowCard()),
        create: (src, dest) => new Move("free", src.stack, dest.stack, 80),

    },

    {
        sourceTypes: ["deckSlot"],
        destTypes: ["freespace"],
        condition: () => true,
        create: (src, dest) => new Move("free", src.stack, dest.stack, 5),

    },
];

// Special rule — reveal from deck
const REVEAL_RULE = board =>
    board.deck.length > 0 ? [new Move("reveal")] : [];

async function gameloop() {
    let board = new Board();
    board.prettyPrint();

    while (true) {
        let moves = generateMoves(board);
        if (!moves.length) break;

        for (const [i, m] of moves.entries()) {
            console.log(`${i + 1}. ${m.toString()}`);
            // if (i >= 5) break;
        }

        const userMove = (await rl.question("Next Move?\t"));

        if (/^\d+$/.test(userMove)) {
            const idx = parseInt(userMove, 10) - 1;
            if (moves[idx]) board.performMove(moves[idx]);
            else console.log("Invalid move number.");
        } else if (userMove.toLowerCase() === "q") {
            break;
        } else if (userMove.toLowerCase() === "o") {
            let moves = generateMoves(board)
            for (const [i, m] of moves.entries()) {
                console.log(`${i + 1}. ${m.toString()}`);
            }
        } else if (userMove.toLowerCase() === "r") {
            board = new Board(); // restart cleanly
            board.prettyPrint();
            continue;
        } else if (userMove.toLowerCase() === "p") {
            console.dir(board, { depth: null, colors: true });
            continue;
        } else {
            // default: perform first suggested move
            board.performMove(moves[0]);
        }
        board.prettyPrint();
    }
    rl.close();
}

gameloop().catch((err) => {
    console.error("Error in game loop:", err);
    rl.close();
});



// move functions

// returns list of moveable stacks
function generateSources(board) {
    const sources = [];

    // 1) Reveal move
    if (board.deck.length > 0) {
        sources.push({ type: "reveal" }); // special non-stack action
    }

    // 2) Deckslot as source (if card present)
    if (board.deckSlot.cards[0].rank !== -1) {
        sources.push({
            type: "deckSlot",
            stack: new Stack([board.deckSlot.cards[0]]), // one-card stack
            columnIndex: -1, // flag for moving out of deck slot
        });
    }

    // 3) Drawpile top
    if (board.drawpile.length > 0) {
        const topStack = board.drawpile[board.drawpile.length - 1];
        sources.push({
            type: "drawpile",
            stack: new Stack([...topStack.cards]) // should already be 1 card
        });
    }

    // 4) Tableau movable stacks
    board.columns.forEach((col, i) => {
        if (!board.colIsFreeSpace(col)) {
            const movable = col[col.length - 1];
            sources.push({
                type: "tableau",
                stack: new Stack([...movable.cards]),
                columnIndex: i,
                onlyStackFlag: col.length === 1,
                columnContents: col,
                freeSpaces: board.columns.reduce((sum, curr) => curr.length == 1 && curr[0].cards[0].rank == -1 ? sum + 1 : sum)
            });
        }
    });

    // 5) Buildpile reversible extraction
    board.buildpiles.forEach((pile, i) => {
        const top = pile.lowCard();
        if (top.rank > 0) {
            sources.push({
                type: "buildpile",
                stack: new Stack([top]),
                pileIndex: i,
            });
        }
    });

    return sources;
}


// returns list of legal destinations
function generateDestinations(board) {
    const destinations = [];

    // 1) Buildpiles (foundation)
    board.buildpiles.forEach((pile, i) => {
        destinations.push({
            type: "buildpile",
            stack: pile, // existing full stack
            index: i
        });
    });

    // 2) Tableau columns
    board.columns.forEach((col, i) => {
        if (board.colIsFreeSpace(col)) {
            destinations.push({
                type: "freespace",
                stack: col[0],
                columnIndex: i
            });
        } else {
            destinations.push({
                type: "tableau",
                stack: col[col.length - 1],
                columnIndex: i,
                columnContents: col,
            });
        }
    });

    // 3) Deck slot as destination (if unlocked and empty)
    if (board.deck == 0 && board.deckSlot.cards[0].rank === -1) {
        destinations.push({
            type: "deckSlot",
            stack: board.deckSlot
        });
    }

    return destinations;
}



export function generateMoves(board) {
    const sources = generateSources(board);
    const destinations = generateDestinations(board);

    const moves = [...REVEAL_RULE(board)];
    if (moves.length) moves[0].score = board.drawpile.length == 0 && board.deck.length ? 200 : 20;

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
    return moves.toSorted((a, b) => b.score - a.score);
}