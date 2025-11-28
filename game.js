// game.js
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { NewBoard } from "./better-board.js";

const rl = readline.createInterface({ input, output });

async function gameloop() {
    let board = new NewBoard();
    board.prettyPrint();

    while (true) {
        let moves = board.findAllLegalMoves();
        if (!moves.length) {
            // console.dir(board.gatherSources(), { depth: null });
            // console.dir(board.gatherDestinations(), { depth: null });
            console.log('gg');

            break;
        }

        for (const [i, m] of moves.entries()) {
            console.log(`${i + 1}. ${m.toString()}`);
        }

        const userMove = (await rl.question("Next Move?\t"));

        if (/^\d+$/.test(userMove)) {
            const idx = parseInt(userMove, 10) - 1;
            if (moves[idx]) board.performMove(moves[idx]);
            else console.log("Invalid move number.");
        } else if (userMove.toLowerCase() === "q") {
            break;
        } else if (userMove.toLowerCase() === "r") {
            board = new NewBoard(); // restart cleanly
            board.prettyPrint();
            continue;
        } else if (userMove.toLowerCase() === "p") {
            console.dir(board.gatherSources(), { depth: null });
            console.dir(board.gatherDestinations(), { depth: null });
            continue;
        } else {
            // default: perform first suggested move
            board.performMove(moves[0]);
        }
        board.prettyPrint();
    }
    rl.close();
}

gameloop();
