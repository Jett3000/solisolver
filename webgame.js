import { Board } from "./board.js"

var board = new Board();
var boardDisplay = document.getElementById('board-display')
gameloop();

function gameloop() {
    displayBoard()
    displayMoves()
}

function displayBoard() {
    boardDisplay.innerHTML = '';
    board.toHTML(boardDisplay);
}

function displayMoves() {
    let moveContainer = document.getElementById('options-container');
    moveContainer.innerHTML = '';

    let moves = board.findAllLegalMoves();
    let span;
    for (const move of moves) {
        let option = document.createElement('p');
        let moveString = move.string;
        while (moveString.includes('\x1b[31m')) {
            let sliceIndex = moveString.indexOf('\x1b[31m');

            // add span of string to this point
            span = document.createElement('span')
            let slice = moveString.slice(0, sliceIndex);
            span.innerHTML = slice;
            option.appendChild(span);

            // extract card and into red span
            span = document.createElement('span')
            slice = moveString.slice(sliceIndex + 5, sliceIndex + 8);
            span.innerHTML = slice;
            span.style.color = 'red';
            option.appendChild(span);

            // reflect changes in movestring
            moveString = moveString.slice(sliceIndex + 12)
        }
        if (moveString.length) {
            span = document.createElement('span')
            span.innerHTML = moveString
            option.appendChild(span);
        }
        option.onclick = () => {
            userPickedMove(move);
        }
        option.classList.add('option')
        moveContainer.appendChild(option);
    }
}

function userPickedMove(move) {
    move.execute(board);
    gameloop();
}




