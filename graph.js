
import { Board } from "./board.js";

var boardDisplay = document.getElementById('board-display')
var optionsContainer = document.getElementById('options-container')


const sketch = (p) => {
    // initialize graph
    var graphNodes = [];
    var initBoard = new Board();
    var rootNode = new Node(p, initBoard);
    graphNodes.push(rootNode);
    var visitedSet = {};
    visitedSet[rootNode.board.hashString()] = rootNode;
    // initialize sketch variables
    var autoAllowance = 0;
    var allowOddMoves = true;
    var trackingCamera = false;
    var lastNode;
    var winNode;
    var trackingVector;


    p.setup = () => {
        let c = p.createCanvas(p.windowWidth, p.windowHeight, p.WEBGL);
        c.parent('canvas-container')
        p.background(0);


        trackingVector = rootNode.position.copy()
        p.playFromNode(rootNode);
    };

    p.draw = () => {
        p.background(0);
        p.orbitControl();

        // --- repulsion ---
        for (let i = 0; i < graphNodes.length; i++) {
            let a = graphNodes[i];
            if (a.children.length == 1 && a != rootNode) continue;

            for (let j = i + 1; j < graphNodes.length; j++) {
                let b = graphNodes[j];
                let dir = p5.Vector.sub(a.position, b.position);
                let distSq = dir.magSq()
                let force = dir.setMag(500 / distSq);
                a.applyForce(force);
                b.applyForce(p5.Vector.mult(force, -1));
            }
        }

        // --- spring edges ---
        for (let node of graphNodes) {
            for (let child of node.children) {
                let dir = p5.Vector.sub(child.position, node.position);
                let distance = dir.mag();
                let desired = node.children.length > 2 ? 30 : 1;              // spring rest length
                let force = dir.setMag((distance - desired) * 0.05);
                node.applyForce(force);
                child.applyForce(p5.Vector.mult(force, -1));
            }
        }

        // position camera
        if (trackingCamera) {
            trackingVector.lerp(-lastNode.position.x, -lastNode.position.y, -lastNode.position.z, .05)

            p.translate(...trackingVector.array());
        } else {
            let x = 0, y = 0, z = 0;
            for (const n of graphNodes) {
                x += n.position.x
                y += n.position.y
                z += n.position.z
            }
            p.translate(-x / graphNodes.length, -y / graphNodes.length, -z / graphNodes.length)
        }



        // --- update & draw other nodes ---
        for (const node of graphNodes) {
            node.update();
            node.draw(p, node == lastNode);
        }

        // updadte info label
        document.getElementById('node-label').innerHTML =
            `discovered nodes: ${Object.keys(visitedSet).length}<br>
             showing: ${graphNodes.length}<br>
             explore budget: ${autoAllowance}
           `;

        // automatically explore the tree
        if (autoAllowance > 0) {
            autoAllowance--

            if (lastNode.potentialMoves.length) {
                p.progressNode(lastNode, lastNode.potentialMoves.shift());
            } else if (allowOddMoves && lastNode.oddMoves.length) {
                p.progressNode(lastNode, lastNode.oddMoves.shift());
            } else if (lastNode.parent != null) {
                // if move can't be made, traverse backwards and undo counter decrement
                lastNode = lastNode.parent;
                autoAllowance++
            } else {
                // if we've hit root node, attempt to find any move
                for (const key in visitedSet) {
                    if (visitedSet[key].potentialMoves.length || (allowOddMoves && visitedSet[key].oddMoves.length)) {
                        lastNode = visitedSet[key]
                        return;
                    }
                }
            }
        }
    };

    p.keyPressed = () => {
        switch (p.key) {
            // node selectors
            case 'r':
                p.playFromNode(rootNode);
                break;
            case 'e':
                if (winNode) p.playFromNode(winNode);
                break;
            case 'b':
                for (const key in visitedSet) {
                    const node = visitedSet[key];
                    if (node.potentialMoves.length || node.oddMoves.length) {
                        p.playFromNode(node);
                        return;
                    }
                }
                break;
            case 'z':
                if (lastNode.parent) p.playFromNode(lastNode.parent)
                break

            // automation
            case 'a':
                autoAllowance += 100;
                break;

            case 's':
                autoAllowance += 1;
                break;
            case 'q':
                autoAllowance = 0;
                break;

            // node graph simulation
            case 'd':
                p.filterTopScores();
                break;

            case 'f':
                graphNodes = [];
                for (const key in visitedSet) {
                    graphNodes.push(visitedSet[key]);
                }
                break;

            case 'w':
                let scale = graphNodes[graphNodes.length - 1].position.mag() / 2;
                for (const node of graphNodes) {
                    node.position = p5.Vector.random3D().mult(scale);
                }
                break;

            // camera
            case 'c':
                trackingCamera = !trackingCamera;
                if (trackingCamera) trackingVector = lastNode.position.copy().mult(-1);
                break;
        }
    };


    p.playFromNode = (node) => {
        node.optionsToHTML(optionsContainer, p.progressNode)
        node.board.toHTML(boardDisplay)
        lastNode = node;
    }

    p.progressNode = (node, move) => {
        let newBoard = node.board.clone();
        newBoard.performMove(move);

        if (visitedSet[newBoard.hashString()]) {
            let collidingNode = visitedSet[newBoard.hashString()]
            node.children.push(collidingNode)
            p.playFromNode(collidingNode)
        } else {
            let newNode = new Node(p, newBoard, node)
            node.children.push(newNode);
            graphNodes.push(newNode)
            visitedSet[newBoard.hashString()] = newNode;
            p.playFromNode(newNode)
            if (newBoard.inWinState()) {
                autoAllowance = 0;
                winNode = newNode;
            }
        }
    }

    p.filterTopScores = () => {
        let topScore = -9999;
        for (const [key, val] of Object.entries(visitedSet)) {
            topScore = Math.max(topScore, val.score);
        }
        graphNodes = graphNodes.filter((n) => { return n.score >= topScore });
        lastNode = p.random(graphNodes);
        p.playFromNode(lastNode)
    }
};


class Node {
    constructor(p, board, parent = null) {
        this.p = p;
        this.board = board;
        this.parent = parent;
        this.children = [];

        this.score = board.score();
        // moves
        this.allMoves = board.findAllLegalMoves();
        this.analyzeMoves(this.allMoves);


        // --- 3D graph physics fields ---
        this.position = parent
            ? p.createVector().add(parent.position).add(new p5.Vector.random3D().mult(20))
            : p.createVector(0, 0, 0);

        if (parent && parent.parent) {
            let dir = p.createVector().add(parent.position).sub(parent.parent.position).setMag(20);
            this.position = p.createVector().add(parent.position).add(dir);
        }

        this.velocity = p.createVector(0, 0, 0);
        this.acceleration = p.createVector(0, 0, 0);
    }

    // --- 3D physics & rendering ---
    applyForce(force) {
        this.acceleration.add(force);
    }

    update() {
        this.velocity.add(this.acceleration);
        this.velocity.mult(0.95);   // damping
        if (this.velocity.magSq() > 400) this.velocity.setMag(20)
        this.position.add(this.velocity);
        this.acceleration.mult(0);
    }

    draw(p, highlight = false) {
        // draw node
        p.push();
        p.translate(this.position.x, this.position.y, this.position.z);
        p.noStroke();
        if (highlight) { p.fill(255) } else {
            p.colorMode(p.HSB)
            p.fill(288 * this.score / 52, 50, 100);
        }

        if (this.score >= 52) { p.sphere(10); } else { p.sphere(5); }
        p.pop();

        // draw edges to children
        p.stroke(200);
        for (const child of this.children) {
            p.line(
                this.position.x, this.position.y, this.position.z,
                child.position.x, child.position.y, child.position.z
            );

        }
    }

    optionsToHTML(element, handlerFn) {
        element.innerHTML = '';


        for (const move of this.allMoves) {
            const option = document.createElement('p');
            option.classList.add('option');
            if (this.potentialMoves.includes(move) == false && this.oddMoves.includes(move) == false) option.classList.add('explored');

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

            option.onclick = () => {
                handlerFn(this, move)
                if (this.potentialMoves.includes(move)) {
                    this.potentialMoves.splice(this.potentialMoves.indexOf(move), 1)
                } else {
                    this.oddMoves.splice(this.oddMoves.indexOf(move), 1)
                }
            }
            element.appendChild(option);
        };
    }

    analyzeMoves(moveSet) {
        this.potentialMoves = [];
        this.oddMoves = [];

        this.potentialMoves = this.potentialMoves.concat(moveSet.filter((m) => { return m.string.includes('build pile') }))
        if (this.potentialMoves.length) return; // special case: always deposit

        this.potentialMoves = this.potentialMoves.concat(moveSet.filter((m) => { return m.string.includes('move') && !m.string.includes('FS') }))
        this.potentialMoves = this.potentialMoves.concat(moveSet.filter((m) => { return m.string.includes('draw') && !m.string.includes('FS') }))

        this.potentialMoves = this.potentialMoves.concat(moveSet.filter((m) => { return m.string.includes('reveal') }))

        this.oddMoves = moveSet.filter((m) => { return !this.potentialMoves.includes(m) })
    }
}


// run sketch
new p5(sketch)










