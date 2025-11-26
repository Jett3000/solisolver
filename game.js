import readline from "node:readline/promises"
import { stdin as input, stdout as output } from "node:process";
const rl = readline.createInterface(input, output)

import { Board } from "./board.js"
import { log } from "node:console";


gameloop();

async function gameloop() {
    let b = new Board();
    b.prettyPrint();
    let moveset = b.possibleMoves();

    while (moveset.length) {
        for (const [i, m] of moveset.entries()) {
            console.log("" + (i + 1) + ". " + m.toString());
        }
        let userMove = await rl.question("Next Move?\t");

        if (parseInt(userMove)) {
            b.performMove(moveset[parseInt(userMove) - 1])
        } else if (userMove.toLowerCase() === 'q') {
            break;
        } else if (userMove.toLowerCase() === 'r') {
            gameloop();
            return;
        } else if (userMove.toLowerCase() === 'p') {
            console.dir(b, { depth: null, colors: true });
            continue;
        } else {
            b.performMove(moveset[0])
        }

        // print results and find moves for next iteration
        b.prettyPrint();
        moveset = b.possibleMoves();
    }
    rl.close();
}
