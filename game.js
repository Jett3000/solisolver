// game.js
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { Board, Move } from "./board.js";
import { Card, Stack } from "./card.js"
import { log } from "node:console";

const rl = readline.createInterface({ input, output });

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
            "tab→depo",
            `deposit ${src.stack.lowCard()} to build pile`, // each move needs a human readable sentence
            board,
            (board) => {
                if (src.stack.cards.length > 1) {
                    board.buildpiles[dest.pileIndex].addCard(board.columns[src.columnIndex][board.columns[src.columnIndex].length - 1].cards.pop());
                } else {
                    board.buildpiles[dest.pileIndex].addStack(board.columns[src.columnIndex].pop())
                    // handle case where this creates a free space
                    if (src.onlyStackFlag) {
                        board.columns[src.columnIndex] = [new Stack([new Card('FS', -1)])]
                    }
                }
            }),
    },
    {
        sourceTypes: ["drawpile"],
        destTypes: ["buildpile"],
        condition: (src, dest) =>
            src.stack.lowCard().buildsOn(dest.stack.lowCard()),
        create: (board, src, dest) => new Move(
            "draw→depo",
            `draw ${src.stack.lowCard()} to build pile`,
            board,
            (board) => {
                board.buildpiles[dest.pileIndex].addStack(board.drawpile.pop());
            }),
    },

    {
        sourceTypes: ["deckSlot"],
        destTypes: ["buildpile"],
        condition: (src, dest) =>
            src.stack.lowCard().buildsOn(dest.stack.lowCard()),
        create: (board, src, dest) => new Move(
            "bank→depo",
            `free ${src.stack.lowCard()} to build pile`,
            board,
            (board) => {
                board.buildpiles[dest.pileIndex].addStack(board.deckSlot);
                board.resetDeckSlot();
            }),
    },

    // ===== move stacks from within the tableau =====

    {
        sourceTypes: ["tableau"],
        destTypes: ["tableau"],
        condition: (src, dest) =>
            src.stack.highCard().covers(dest.stack.lowCard()) &&
            src.stack.highCard().rank !== 1, // no ace moves
        create: (board, src, dest) => new Move(
            "growstack",
            `move ${src.stack.highCard()} onto ${dest.stack.lowCard()} \t| ${src.columnIndex} → ${dest.columnIndex}`,
            board,
            (board) => {
                let targetStack = board.columns[dest.columnIndex][board.columns[dest.columnIndex].length - 1];

                targetStack.addStack(board.columns[src.columnIndex].pop())
                // handle case where this creates a free space (moves the only stack of any size off the column)
                if (board.columns[src.columnIndex].length == 0) {
                    board.columns[src.columnIndex].push(new Stack([new Card('FS', -1)]))
                }
            }),
    },

    {
        sourceTypes: ["tableau"],
        destTypes: ["freespace"],
        condition: (src, dest) => src.onlyStackFlag ? false : true, // block pointless FS to FS moves
        create: (board, src, dest) => new Move(
            "uncover",
            `shift ${src.stack.highCard()}, uncovers ${src.columnContents[src.columnContents.length - 2].lowCard()}`,
            board,
            (board) => {
                board.columns[dest.columnIndex] = [board.columns[src.columnIndex].pop()]
            }),
    },

    // ===== bank cards in the deck slot =====

    {
        sourceTypes: ["tableau"],
        destTypes: ["deckSlot"],
        condition: (src, dest) => true,
        create: (board, src, dest) => new Move(
            "bank",
            `bank ${src.stack.lowCard()} in deckslot`,
            board,
            (board) => {
                if (src.stack.cards.length > 1) {
                    board.deckSlot = new Stack([board.columns[src.columnIndex][board.columns[src.columnIndex].length - 1].cards.pop()])
                } else {
                    board.deckSlot = new Stack([board.columns[src.columnIndex].pop()])
                    // handle case where this creates a free space
                    if (src.onlyStackFlag) {
                        board.columns[src.columnIndex] = [new Stack([new Card('FS', -1)])]
                    }
                }
            }
        )
    },

    // ===== draw from the top of the draw pile =====

    {
        sourceTypes: ["drawpile"],
        destTypes: ["tableau"],
        condition: (src, dest) =>
            src.stack.lowCard().covers(dest.stack.lowCard()),
        create: (board, src, dest) => new Move(
            "draw",
            `draw ${src.stack.lowCard()} onto ${dest.stack.lowCard()}`,
            board,
            (board) => {
                board.columns[dest.columnIndex][board.columns[dest.columnIndex].length - 1].addStack(board.drawpile.pop());
            }
        )
    },

    {
        sourceTypes: ["drawpile"],
        destTypes: ["freespace"],
        condition: () => true,
        create: (board, src, dest) => new Move(
            "draw→fs",
            `draw ${src.stack.lowCard()} to free space in column ${dest.columnIndex + 1}`,
            board,
            (board) => {
                board.columns[dest.columnIndex][0] = board.drawpile.pop();
            }
        )
    },


    {
        sourceTypes: ["drawpile"],
        destTypes: ["deckSlot"],
        condition: () => true,
        create: (board, src, dest) => new Move(
            "draw→bank",
            `draw to deckslot`,
            board,
            (board) => {
                board.deckSlot = board.drawpile.pop()
            }
        )
    },

    // ===== move cards out of the deck slot =====

    {
        sourceTypes: ["deckSlot"],
        destTypes: ["tableau"],
        condition: (src, dest) =>
            src.stack.lowCard().covers(dest.stack.lowCard()),
        create: (board, src, dest) => new Move(
            "growstacks",
            `free ${src.stack.lowCard()} onto ${dest.stack.lowCard()}`,
            board,
            (board) => {
                board.columns[dest.columnIndex].addStack(board.deckSlot);
                board.resetDeckSlot();
            }
        )
    },
    {
        sourceTypes: ["deckSlot"],
        destTypes: ["freespace"],
        condition: () => true,
        create: (board, src, dest) => new Move(
            "bank→fs",
            `free ${src.stack.lowCard()} onto column ${dest.columnIndex + 1}`,
            board,
            (board) => {
                board.columns[dest.columnIndex][0] = board.deckSlot;
                board.resetDeckSlot();
            }
        )
    },
];

// Special rule — reveal from deck
const ADD_REVEAL_RULE = board =>
    board.deck.length > 0 ? [new Move("reveal", "reveal", board, (board) => {
        let cardCount = 3;
        while (cardCount--) {
            board.drawpile.push(new Stack([board.deck.pop()]));
        }
    })] : [];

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
            pileIndex: i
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

    const moves = [...ADD_REVEAL_RULE(board)];
    if (moves.length) moves[0].score = board.drawpile.length == 0 && board.deck.length ? 200 : 20;

    for (const src of sources) {
        for (const rule of RULES) {
            if (!rule.sourceTypes.includes(src.type)) continue;

            if (src.type == 'drawpile' && destinations.length > 11) {
                let pause = 2;
            }

            for (const dest of destinations) {



                if (!rule.destTypes.includes(dest.type)) continue;
                if (!rule.condition(src, dest)) continue;

                moves.push(rule.create(board, src, dest));
            }
        }
    }
    return moves.toSorted((a, b) => b.string - a.string);
}