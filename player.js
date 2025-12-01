import { Board } from "./board.js";

var boardDisplay = document.getElementById('board-display');

export class Node {
    constructor(board, parent = null, moveToHere = null) {
        this.board = board;
        this.parent = parent;
        this.moveToHere = moveToHere;

        this.edges = [];                          // child links
        this.unexploredMoves = board.findAllLegalMoves();
    }

    expandNext(visited) {
        if (this.unexploredMoves.length === 0) return undefined;

        const move = this.unexploredMoves.shift();
        const nextBoard = this.board.clone();
        move.execute(nextBoard);

        const hash = nextBoard.hash();            // ← simple hash version
        if (visited.has(hash)) return this.expandNext(visited);

        visited.add(hash);
        const child = new Node(nextBoard, this, move);
        this.edges.push({ move, node: child });
        return child;
    }

    expandMove(move) {
        const idx = this.unexploredMoves.indexOf(move);
        if (idx === -1) return null;

        this.unexploredMoves.splice(idx, 1);

        const nextBoard = this.board.clone();
        move.execute(nextBoard);

        const child = new Node(nextBoard, this, move);
        this.edges.push({ move, node: child });
        return child;
    }

    path() {
        let p = [], n = this;
        while (n && n.moveToHere) {
            p.push(n.moveToHere.toString());
            n = n.parent;
        }
        return p.reverse();
    }
}


// --- Initialize interactive exploration ---
const init = new Board();
let current = new Node(init);
let root = current;

const visited = new Set();
visited.add(init.hashString());       // using simple hash
init.toHTML(boardDisplay);
displayMoves(current);


console.log(`Graph started with root; unique states tracked = ${visited.size}`);


// ------- UI: list selectable moves -------
function displayMoves(node) {
    console.dir(root, { depth: null });

    const moveContainer = document.getElementById('options-container');
    moveContainer.innerHTML = '';

    for (const move of node.unexploredMoves) {
        const option = document.createElement('p');
        option.classList.add('option');

        // --- red card color parsing preserved ---
        let str = move.string, span;
        while (str.includes('\x1b[31m')) {
            let idx = str.indexOf('\x1b[31m');
            span = document.createElement('span');
            span.innerText = str.slice(0, idx);
            option.appendChild(span);

            span = document.createElement('span');
            span.innerText = str.slice(idx + 5, idx + 8);
            span.style.color = 'red';
            option.appendChild(span);

            str = str.slice(idx + 12);
        }
        if (str) {
            span = document.createElement('span');
            span.innerText = str;
            option.appendChild(span);
        }

        // --- click executes move + advances state ---
        option.onclick = () => {
            const next = node.expandMove(move);
            if (next) {
                current = next;
                current.board.toHTML(boardDisplay);
                displayMoves(current);
            }
        };

        moveContainer.appendChild(option);
    }
}
