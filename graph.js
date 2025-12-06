
import { Board } from "./board.js";
import { Octree } from "./octree.js";


var boardDisplay = document.getElementById('board-display')
var optionsContainer = document.getElementById('options-container')
var speedSlider = document.getElementById('speed-slider')
var fastPhysicsButton = document.getElementById('fast-physics');
var cameraButton = document.getElementById('toggle-camera')
var bestNodeButton = document.getElementById('hs')
var backtrackButton = document.getElementById('df')
var oldestButton = document.getElementById('old')
var nodeInfoLabl = document.getElementById('node-label')
var automateButton = document.getElementById('automate-button');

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
    var trackingVector;
    var fastMode = false;
    var fastPhysics = false;
    var centerAttraction = true;
    var searchBacktrack = false;
    var searchBestNode = true;
    var searchOldest = false;

    p.removeButtonClasses = () => {
        bestNodeButton.classList.remove('toggled')
        backtrackButton.classList.remove('toggled')
        oldestButton.classList.remove('toggled')
    }

    automateButton.onclick = () => {
        if (autoAllowance < 1) {
            autoAllowance += 500;
            automateButton.classList.add('toggled')
        } else {
            autoAllowance = 0;
        }
    }

    bestNodeButton.onclick = () => {
        searchBestNode = !searchBestNode
        if (searchBestNode) {
            p.removeButtonClasses();
            searchBacktrack = false;
            searchOldest = false;
            bestNodeButton.classList.add('toggled')
        } else {
            if (!(searchBacktrack || searchOldest)) {
                searchBestNode = true //force on, can only switch modes not turn off
            }
        }
    }

    backtrackButton.onclick = () => {
        searchBacktrack = !searchBacktrack
        if (searchBacktrack) {
            p.removeButtonClasses();
            searchBestNode = false;
            searchOldest = false;
            backtrackButton.classList.add('toggled')
        } else {
            if (!(searchBestNode || searchOldest)) {
                searchBacktrack = true //force on, can only switch modes not turn off
            }
        }
    }
    oldestButton.onclick = () => {
        searchOldest = !searchOldest
        if (searchOldest) {
            p.removeButtonClasses();
            searchBestNode = false;
            searchBacktrack = false;
            oldestButton.classList.add('toggled')
        } else {
            if (!(searchBacktrack || searchBestNode)) {
                searchOldest = true //force on, can only switch modes not turn off
            }
        }
    }

    fastPhysicsButton.onclick = () => {
        fastPhysics = !fastPhysics;
        if (fastPhysics) {
            fastPhysicsButton.classList.add('toggled')
            speedSlider.style.display = 'block'

        } else {
            fastPhysicsButton.classList.remove('toggled')
            speedSlider.style.display = 'none'
        }
    }

    cameraButton.onclick = () => {
        trackingCamera = !trackingCamera;
        if (trackingCamera) {
            trackingVector = lastNode.position.copy().mult(-1);
            cameraButton.classList.add('toggled')
        } else {
            cameraButton.classList.remove('toggled')
        }
    }

    p.setup = () => {
        let c = p.createCanvas(p.windowWidth, p.windowHeight, p.WEBGL);
        c.parent('canvas-container')
        p.colorMode(p.HSB)
        p.noFill()
        p.background(0);

        trackingVector = rootNode.position.copy()
        p.playFromNode(rootNode);

        console.dir(p._renderer)
    };

    p.windowResized = () => {
        p.resizeCanvas(p.windowWidth, p.windowHeight)
    }

    p.draw = () => {
        p.background(0);
        p.orbitControl(1, 1, 0.05);

        // --- repulsion ---
        // barnes–hut repulsion
        const THETA = 0.9;   // lower = more accurate, slower
        const BH_K = 100;   // repulsion strength

        // compute bounds
        let minX = Infinity, minY = Infinity, minZ = Infinity;
        let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
        for (const n of graphNodes) {
            if (n.position.x < minX) minX = n.position.x; if (n.position.x > maxX) maxX = n.position.x;
            if (n.position.y < minY) minY = n.position.y; if (n.position.y > maxY) maxY = n.position.y;
            if (n.position.z < minZ) minZ = n.position.z; if (n.position.z > maxZ) maxZ = n.position.z;
        }

        const center = p.createVector(
            (minX + maxX) / 2,
            (minY + maxY) / 2,
            (minZ + maxZ) / 2
        );

        const halfSize = Math.max(
            maxX - minX,
            maxY - minY,
            maxZ - minZ
        ) / 2 + 1;

        // build octree
        const tree = new Octree(center, halfSize, p);
        for (const n of graphNodes) {
            tree.insert(n);
        }
        tree.computeMass();

        // apply repulsion to all nodes
        for (const n of graphNodes) {
            tree.applyForce(n, THETA, BH_K);
            if (centerAttraction) n.applyForce(n.position.copy().mult(-.01 / graphNodes.length))
        }

        // update position of all nodes
        for (const node of graphNodes) {
            node.update(fastPhysics ? speedSlider.value : 1);
        }

        // position camera
        if (trackingCamera) {
            trackingVector.lerp(-lastNode.position.x, -lastNode.position.y, -lastNode.position.z, .1)
            p.translate(...trackingVector.array());
        } else {
            let x = 0, y = 0, z = 0;
            for (const n of graphNodes) {
                x += n.position.x
                y += n.position.y
                z += n.position.z
            }
            let c = p._renderer._curCamera
            p.rotate(p.millis() / 30000, [0, 1, 0])

            p.translate(-x / graphNodes.length, -y / graphNodes.length, -z / graphNodes.length);
        }
        rootNode.position.mult(.99) // always bring root node to world center


        // visit each node, draw it, for each of its children, calculate a spring link force for next frame and draw the link
        let springForce = fastPhysics ? 0.01 : .01
        p.beginShape(p.LINES)
        p.stroke(255)
        for (let node of graphNodes) {
            p.push()
            p.noStroke();
            p.fill(288 * node.score / 51, 50, 100)
            p.translate(...node.position.array())
            p.sphere(5, 4, 4)
            p.pop()


            const nx = node.position.x;
            const ny = node.position.y;
            const nz = node.position.z;
            for (let child of node.children) {
                const cx = child.position.x;
                const cy = child.position.y;
                const cz = child.position.z;

                let dx = cx - nx;
                let dy = cy - ny;
                let dz = cz - nz;

                let dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

                let desired = node.children.length > 2 ? 10 : 1;
                let f = (dist - desired) * 0.9 * springForce / dist;

                dx *= f; dy *= f; dz *= f;

                node.acceleration.x += dx;
                node.acceleration.y += dy;
                node.acceleration.z += dz;

                child.acceleration.x -= dx;
                child.acceleration.y -= dy;
                child.acceleration.z -= dz;

                p.vertex(nx, ny, nz);
                p.vertex(cx, cy, cz);
            }
        }
        p.endShape()

        // updadte info label
        if (p.frameCount % 10 == 0) {
            nodeInfoLabl.innerHTML =
                `${fastPhysics ? speedSlider.value : 1}x sim speed<br>-<br>
                 ${graphNodes.length} shown of <br>
                  ${Object.keys(visitedSet).length} node(s)<br>
              fps: ${Math.round(p.frameRate())}<br>
              <br>-<br>
             explore budget: ${autoAllowance}<br>
           
           `;
        }

        // automatically explore the tree
        if (autoAllowance > 0) {
            autoAllowance--

            while (fastMode && autoAllowance && lastNode.potentialMoves.length) {
                autoAllowance--
                p.progressNode(lastNode, lastNode.potentialMoves.shift());
            }

            if (lastNode.potentialMoves.length) {
                p.progressNode(lastNode, lastNode.potentialMoves.shift());
                return;
            } else if (lastNode.oddMoves.length) {
                p.progressNode(lastNode, lastNode.oddMoves.shift());
                return;
            }
            for (const key of Object.keys(visitedSet).reverse()) {
                if (visitedSet[key].potentialMoves.length) {
                    p.progressNode(visitedSet[key], visitedSet[key].potentialMoves.shift());
                    return;
                } else if (visitedSet[key].oddMoves.length) {
                    p.progressNode(visitedSet[key], visitedSet[key].oddMoves.shift());
                    return;
                }
            }
        } else {
            automateButton.classList.remove('toggled')
        }
    }

    p.getBestUnfinishedNode = () => {
        let maxScore = -99;
        let maxNode = rootNode;
        for (const g of graphNodes) {
            if (g.score > maxScore) {
                maxScore = g.score;
                if (g.potentialMoves.length || g.oddMoves.length) {
                    maxNode = g;
                }
            }
        }
        if (maxNode.potentialMoves.length || maxNode.oddMoves.length) {
            return maxNode;
        } else {
            for (const key in visitedSet) {
                if (visitedSet[key].potentialMoves.length || (allowOddMoves && visitedSet[key].oddMoves.length)) {
                    return visitedSet[key];
                }
            }
        }

        // if we get here, the statespace is fully explored, kill automation for safety
        autoAllowance = 0;
        return false;
    }

    p.keyPressed = () => {
        switch (p.key) {
            // node selectors
            case 'r':
                p.playFromNode(rootNode);
                break;
            case 'e':
                p.playFromNode(p.getBestUnfinishedNode());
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
                autoAllowance += 500;
                automateButton.classList.add('toggled')
                break;
            case 's':
                autoAllowance += 1;
                break;
            case 'q':
                autoAllowance = 0;
                break;
            case 'm':
                fastMode = !fastMode;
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
            case 'x':
                centerAttraction = !centerAttraction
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
                if (trackingCamera) {
                    trackingVector = lastNode.position.copy().mult(-1);
                    cameraButton.classList.add('toggled')
                } else {
                    cameraButton.classList.remove('toggled')
                }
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
            if (!fastMode) graphNodes.push(newNode)
            visitedSet[newBoard.hashString()] = newNode;
            p.playFromNode(newNode)
            if (newBoard.inWinState()) {
                autoAllowance = 0;
                // winNode = newNode;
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
            ? parent.position.copy().add(new p5.Vector.random3D().setMag(10))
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

    update(crankFactor = 1) {
        this.velocity.add(this.acceleration);
        if (this.velocity.magSq() > 400) this.velocity.setMag(20); // speed limit
        let vcopy = this.velocity.mult(0.9).copy();   // damping
        vcopy.x *= crankFactor;
        vcopy.y *= crankFactor;
        vcopy.z *= crankFactor;
        this.position.add(vcopy);
        this.acceleration.mult(0);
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
