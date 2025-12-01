import { Board } from "./board.js";
import { generateMoves } from "./play-in-console.js";

class Node {
    constructor(board, edgeToParent = null) {
        this.board = board
        this.edgeToParent = edgeToParent;
        this.edges = [];

        this.unexploredMoves = generateMoves(this.board)
    }

    explore() {
        if (this.unexploredMoves.length) {
            let nextMove = this.unexploredMoves.shift();
            // create the next node by applying the move
            let edgeBoard = this.board.copyBoard();
            edgeBoard.performMove(nextMove)
            edgeBoard.prettyPrint();
            let node = new Node(edgeBoard)
            let edge = new Edge(this, node);
            node.edgeToParent = edge;
            this.edges.push(edge)
            node.explore();
        }
    }
}

class Edge {
    constructor(n0, n1) {
        this.n0 = n0;
        this.n1 = n1;
    }
}

let initBoard = new Board();
let rootNode = new Node(initBoard);

let currNode = rootNode;
let backupcounter = 9999;

while (currNode.unexploredMoves.length && backupcounter--) {
    currNode.board.prettyPrint();
    for (const [i, m] of currNode.unexploredMoves.entries()) {
        console.log(`${i + 1}. ${m.toString()}`);
        if (i >= 5) break;
    }

    currNode.explore();
    if (currNode.edges.length) {
        for (const edge of currNode.edges) {
            currNode = edge.n1;
        }
    }
}
