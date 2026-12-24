(function () {
    /**
     * Banter Tic-Tac-Toe Embed Script
     * A fully synced multiplayer Tic-Tac-Toe game for Banter.
     */

    // --- Configuration ---
    const config = {
        boardPosition: [0, 1.2, 0],
        boardRotation: [0, 0, 0],
        boardScale: [1, 1, 1],
        instance: window.location.href.split('?')[0],
        hideUI: false,
        turnCooldown: 5, // Seconds before the same person can move for the other side; 0 = off
        lockTimeout: 90, // Seconds a seated player can leave their turn before others can take the seat; 0 = off
        cullDistance: 20, // Metres from the game beyond which it switches itself off; 0 = always on
        volume: 0.4, // Sound effect volume, 0-1; 0 = no sounds
        soundNear: 2.5, // Metres from the game where sounds are at full volume
        soundFar: 10, // Metres from the game where sounds fade out completely
        hideBoard: false,
        useCustomModels: true,
        lighting: 'lit',
        addLights: false
    };

    const PIECE_MODELS = {
        1: 'DiscRed.glb',
        2: 'DiscYellow.glb',
        'highlight': 'DiscGreen.glb'
    };

    const COLORS = {
        board: '#EDEDED',    // Light grid lines
        panel: '#22313F',    // Dark slate panel behind the grid
        player1: '#D50000',  // Red ('X')
        player2: '#FFEA00',  // Yellow ('O')
        empty: '#FFFFFF',    // Empty slot
        winHighlight: '#00FF00', // Green highlight for winning pieces
    };

    // Helper to parse Vector3
    const parseVector3 = (str, defaultVal) => {
        if (!str) return defaultVal;
        const s = str.trim();
        if (/\s/.test(s)) {
            const parts = s.split(/\s+/).map(Number); // (any run of spaces between the numbers)
            if (parts.length >= 3 && parts.slice(0, 3).every(Number.isFinite)) return [parts[0], parts[1], parts[2]];
        }
        const num = parseFloat(s);
        if (!isNaN(num)) {
            return [num, num, num];
        }
        return defaultVal;
    };

    function getModelUrl(modelName) {
        try {
            if (scriptSrc) {
                return new URL(`../Models/${modelName}`, scriptSrc).href;
            }
        } catch (e) { console.error("Error resolving model URL:", e); }
        return `../Models/${modelName}`;
    }

    // Parse URL params or script attributes
    const currentScript = document.currentScript;
    const scriptSrc = currentScript ? currentScript.src : null;

    if (currentScript) {
        const getParam = (name, defaultValue) => {
            if (!currentScript) return defaultValue;
            
            const getFromURL = (key) => {
                try {
                    const base = typeof window !== 'undefined' ? window.location.href : 'http://localhost';
                    const url = new URL(currentScript.src, base);
                    const params = new URLSearchParams(url.search);
                    if (params.has(key)) return params.get(key);
                    const lowerKey = key.toLowerCase();
                    for (const [pKey, pVal] of params.entries()) {
                        if (pKey.toLowerCase() === lowerKey) {
                            return pVal;
                        }
                    }
                } catch (e) {}
                return null;
            };

            const getFromScriptTag = (key) => {
                try {
                    if (currentScript.hasAttribute(key)) {
                        return currentScript.getAttribute(key);
                    }
                    const lowerKey = key.toLowerCase();
                    if (currentScript.hasAttribute(lowerKey)) {
                        return currentScript.getAttribute(lowerKey);
                    }
                    const datasetKey = key.replace(/-([a-z])/g, (g) => g[1].toUpperCase());
                    if (currentScript.dataset && currentScript.dataset[datasetKey] !== undefined) {
                        return currentScript.dataset[datasetKey];
                    }
                } catch (e) {}
                return null;
            };

            const keys = [name];
            const aliases = {
                boardPosition: ['position', 'board-position'],
                boardRotation: ['rotation', 'board-rotation'],
                boardScale: ['scale', 'board-scale'],
                hideUI: ['hide-ui'],
                turnCooldown: ['turn-cooldown'],
                lockTimeout: ['lock-timeout', 'seat-timeout', 'idle-timeout'],
                cullDistance: ['cull-distance', 'render-distance'],
                volume: ['sound-volume'],
                soundNear: ['sound-near'],
                soundFar: ['sound-far'],
                hideBoard: ['hide-board'],
                useCustomModels: ['use-custom-models'],
                addLights: ['add-lights'],
                useAOBaking: ['use-ao-baking'],
                boardSize: ['board-size'],
                piecesOpacity: ['pieces-opacity'],
                scoreboardPosition: ['scoreboard-position'],
                scoreboardRotation: ['scoreboard-rotation'],
                scoreboardScale: ['scoreboard-scale']
            };

            if (aliases[name]) {
                aliases[name].forEach(alias => {
                    if (!keys.includes(alias)) keys.push(alias);
                });
            }

            for (const key of keys) {
                const val = getFromURL(key);
                if (val !== null && val.trim() !== '') return val.trim(); // (an empty setting keeps the default)
            }
            for (const key of keys) {
                const val = getFromScriptTag(key);
                if (val !== null && val.trim() !== '') return val.trim(); // (an empty setting keeps the default)
            }

            return defaultValue;
        };

        config.hideUI = getParam('hideUI', String(config.hideUI)) === 'true';
        config.turnCooldown = parseFloat(getParam('turnCooldown', String(config.turnCooldown)));
        if (isNaN(config.turnCooldown)) config.turnCooldown = 5;
        config.lockTimeout = parseFloat(getParam('lockTimeout', String(config.lockTimeout)));
        if (isNaN(config.lockTimeout)) config.lockTimeout = 90;
        config.cullDistance = parseFloat(getParam('cullDistance', String(config.cullDistance)));
        if (isNaN(config.cullDistance)) config.cullDistance = 20;
        config.volume = parseFloat(getParam('volume', String(config.volume)));
        if (isNaN(config.volume)) config.volume = 0.4;
        config.soundNear = parseFloat(getParam('soundNear', String(config.soundNear)));
        if (isNaN(config.soundNear)) config.soundNear = 2.5;
        config.soundFar = parseFloat(getParam('soundFar', String(config.soundFar)));
        if (isNaN(config.soundFar)) config.soundFar = 10;
        config.hideBoard = getParam('hideBoard', String(config.hideBoard)) === 'true';
        config.instance = getParam('instance', config.instance);
        config.useCustomModels = getParam('useCustomModels', String(config.useCustomModels)) === 'true';
        config.lighting = getParam('lighting', config.lighting);
        // 'lit' is a true/false switch (a checkbox in the snippet editor); it overrides 'lighting'.
        const litParam = getParam('lit', null);
        if (litParam !== null) config.lighting = litParam === 'true' ? 'lit' : 'unlit';
        config.addLights = getParam('addLights', String(config.addLights)) !== 'false';

        config.boardScale = parseVector3(getParam('boardScale'), config.boardScale);
        config.boardPosition = parseVector3(getParam('boardPosition'), config.boardPosition);
        config.boardRotation = parseVector3(getParam('boardRotation'), config.boardRotation);

        config.scoreboardPosition = parseVector3(getParam('scoreboardPosition'), null);
        // 0 0 0 means automatic (the turn sign's default spot)
        if (config.scoreboardPosition && config.scoreboardPosition.every(n => n === 0)) config.scoreboardPosition = null;
        config.scoreboardRotation = parseVector3(getParam('scoreboardRotation'), null);
        config.scoreboardScale = parseVector3(getParam('scoreboardScale'), null);
    }

    // --- Game Logic ---
    class TicTacToeGame {
        constructor() {
            this.rows = 3;
            this.cols = 3;
            this.board = this.createEmptyBoard();
            this.currentPlayer = 1; // 1 = X, 2 = O
            this.winner = null;
            this.winningCells = [];
            this.gameOver = false;
        }

        createEmptyBoard() {
            return Array(this.rows).fill(null).map(() => Array(this.cols).fill(0));
        }

        reset() {
            this.board = this.createEmptyBoard();
            this.currentPlayer = 1;
            this.winner = null;
            this.winningCells = [];
            this.gameOver = false;
        }

        loadState(state) {
            this.board = state.board;
            this.currentPlayer = state.currentPlayer;
            this.winner = state.winner;
            this.winningCells = [];
            if (this.winner) {
                this.checkWin(); // Recalculate winningCells for display (none for a draw)
                this.gameOver = true;
            } else {
                this.winningCells = [];
                this.gameOver = this.checkDraw();
            }
        }

        getState() {
            return {
                board: this.board,
                currentPlayer: this.currentPlayer,
                winner: this.winner,
                lastModified: this.lastModified
            };
        }

        simulatePlay(row, col) {
            if (this.gameOver || this.board[row][col] !== 0) return null;

            const boardCopy = this.board.map(r => [...r]);
            boardCopy[row][col] = this.currentPlayer;

            let nextPlayer = (this.currentPlayer === 1 ? 2 : 1);
            let nextWinner = null;
            let nextGameOver = false;

            const tempGame = new TicTacToeGame();
            tempGame.board = boardCopy;
            tempGame.currentPlayer = this.currentPlayer;

            if (tempGame.checkWin()) {
                nextWinner = this.currentPlayer;
                nextGameOver = true;
            } else if (tempGame.checkDraw()) {
                nextWinner = 'draw';
                nextGameOver = true;
            }

            return {
                board: boardCopy,
                currentPlayer: nextGameOver ? this.currentPlayer : nextPlayer,
                winner: nextWinner,
                lastModified: Date.now()
            };
        }

        checkDraw() {
            return this.board.every(row => row.every(cell => cell !== 0));
        }

        checkWin() {
            const lines = [
                // Rows
                [[0, 0], [0, 1], [0, 2]],
                [[1, 0], [1, 1], [1, 2]],
                [[2, 0], [2, 1], [2, 2]],
                // Cols
                [[0, 0], [1, 0], [2, 0]],
                [[0, 1], [1, 1], [2, 1]],
                [[0, 2], [1, 2], [2, 2]],
                // Diagonals
                [[0, 0], [1, 1], [2, 2]],
                [[0, 2], [1, 1], [2, 0]],
            ];

            for (const line of lines) {
                const [a, b, c] = line;
                const player = this.board[a[0]][a[1]];
                if (player !== 0 && player === this.board[b[0]][b[1]] && player === this.board[c[0]][c[1]]) {
                    this.winningCells = line;
                    return true;
                }
            }
            return false;
        }
    }

    // --- AI ---
    // Picks a move for `side` (1 or 2) on a 3x3 board of 0/1/2. Returns [row, col] or null.
    //   easy: random, but takes a winning square half the time
    //   medium: wins, else blocks, else centre, corner or side (a fork beats it)
    //   hard: perfect play by full minimax; it never loses
    const TicTacToeAI = (() => {
        const LINES = [
            [[0, 0], [0, 1], [0, 2]], [[1, 0], [1, 1], [1, 2]], [[2, 0], [2, 1], [2, 2]],
            [[0, 0], [1, 0], [2, 0]], [[0, 1], [1, 1], [2, 1]], [[0, 2], [1, 2], [2, 2]],
            [[0, 0], [1, 1], [2, 2]], [[0, 2], [1, 1], [2, 0]]
        ];
        const winner = b => {
            for (const [a, c, d] of LINES) {
                const v = b[a[0]][a[1]];
                if (v && v === b[c[0]][c[1]] && v === b[d[0]][d[1]]) return v;
            }
            return 0;
        };
        const empties = b => {
            const out = [];
            for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) if (b[r][c] === 0) out.push([r, c]);
            return out;
        };
        const pick = list => list.length ? list[Math.floor(Math.random() * list.length)] : null;
        const winningMoves = (b, side) => empties(b).filter(([r, c]) => {
            b[r][c] = side;
            const w = winner(b) === side;
            b[r][c] = 0;
            return w;
        });
        // Score for `side` with `turn` to move: +10 win (sooner is better), -10 loss, 0 draw.
        const minimax = (b, turn, side, depth) => {
            const w = winner(b);
            if (w) return w === side ? 10 - depth : depth - 10;
            const moves = empties(b);
            if (!moves.length) return 0;
            let best = turn === side ? -Infinity : Infinity;
            for (const [r, c] of moves) {
                b[r][c] = turn;
                const v = minimax(b, turn === 1 ? 2 : 1, side, depth + 1);
                b[r][c] = 0;
                best = turn === side ? Math.max(best, v) : Math.min(best, v);
            }
            return best;
        };
        return {
            choose(board, side, level) {
                const b = board.map(r => [...r]);
                const moves = empties(b);
                if (!moves.length || winner(b)) return null;
                const other = side === 1 ? 2 : 1;
                if (level === 'easy') {
                    return (Math.random() < 0.5 && pick(winningMoves(b, side))) || pick(moves);
                }
                if (level === 'medium') {
                    return pick(winningMoves(b, side)) || pick(winningMoves(b, other)) ||
                        (b[1][1] === 0 ? [1, 1] : null) ||
                        pick(moves.filter(([r, c]) => r !== 1 && c !== 1)) || pick(moves);
                }
                // Empty board: every square draws with best play, so skip the full search (half a
                // million positions) and open in the centre or a corner, the strongest openings.
                if (moves.length === 9) return pick([[1, 1], [0, 0], [0, 2], [2, 0], [2, 2]]);
                let best = -Infinity, bestMoves = [];
                for (const [r, c] of moves) {
                    b[r][c] = side;
                    const v = minimax(b, other, side, 1);
                    b[r][c] = 0;
                    if (v > best) { best = v; bestMoves = [[r, c]]; }
                    else if (v === best) bestMoves.push([r, c]);
                }
                return pick(bestMoves);
            }
        };
    })();

    // Makes and syncs the AI's move for `side`, as a click would.
    function playAI(side, level) {
        const g = state.game;
        if (g.winner || g.gameOver || g.currentPlayer !== side) return;
        const move = TicTacToeAI.choose(g.board, side, level);
        const next = move && g.simulatePlay(move[0], move[1]);
        if (!next) return;
        const data = stampMove(next, side);
        data.lastMove.uid = 'ai'; // not the driver's own move, so their turn cooldown doesn't apply
        syncState(data);
    }

    // --- Banter Visuals ---
    const state = {
        shown: false, // whether the board exists: it is deleted while the player is far away
        root: null,
        piecesRoot: null,
        slots: [], // 2D array of GameObjects for pieces
        cells: [], // 2D array of clickable cell GameObjects
        isSyncing: false,
        game: new TicTacToeGame()
    };

    function hexToVector4(hex) {
        let c = hex.substring(1);
        if (c.length === 3) c = c.split('').map(x => x + x).join('');
        const num = parseInt(c, 16);
        return new BS.Vector4(((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255, 1);
    }

    // The board (not the panel), built whenever the player comes near: see createGamePanel.
    async function buildBoard() {
        state.root = await new BS.GameObject("TicTacToe_Root").Async();
        let t = await state.root.AddComponent(new BS.Transform());
        t.position = config.boardPosition;
        t.localEulerAngles = config.boardRotation;
        t.localScale = config.boardScale;

        // Add lights if lit
        if (config.lighting === 'lit' && config.addLights) {
            const lightGO = await new BS.GameObject("TicTacToe_DirectionalLight");
            await lightGO.SetParent(state.root, false);
            let lightTrans = await lightGO.AddComponent(new BS.Transform());
            lightTrans.localPosition = new BS.Vector3(0, 5, -5);
            lightTrans.localEulerAngles = new BS.Vector3(45, 0, 0);
            await lightGO.AddComponent(new BS.Light(1, new BS.Vector4(1, 1, 1, 1), 1, 0.1));
        }

        // --- Construct Grid Frame ---
        const rows = 3;
        const cols = 3;
        const gap = 0.25;
        const barThickness = 0.02;
        const boardSize = gap * (cols - 1) + barThickness * 2;

        const frameRoot = await new BS.GameObject("Frame_Root").Async();
        await frameRoot.SetParent(state.root, false);
        await frameRoot.AddComponent(new BS.Transform());

        // Create 4 bars for the grid, on a dark panel (the panel sits just behind the grid)
        if (!config.hideBoard) {
            await createBanterObject(frameRoot, BS.GeometryType.BoxGeometry,
                { width: 0.72, height: 0.72, depth: 0.02 },
                COLORS.panel, new BS.Vector3(0, 0, -0.02));
            const barPositions = [-gap / 2, gap / 2];
            for(const pos of barPositions) {
                // Vertical bars
                await createBanterObject(frameRoot, BS.GeometryType.BoxGeometry,
                    { width: barThickness, height: boardSize, depth: 0.02 },
                    COLORS.board, new BS.Vector3(pos, 0, 0));
                // Horizontal bars
                await createBanterObject(frameRoot, BS.GeometryType.BoxGeometry,
                    { width: boardSize, height: barThickness, depth: 0.02 },
                    COLORS.board, new BS.Vector3(0, pos, 0));
            }
        }

        // --- Create Cells and Piece Placeholders ---
        state.piecesRoot = await new BS.GameObject("Pieces_Root").Async();
        await state.piecesRoot.SetParent(state.root, false);
        await state.piecesRoot.AddComponent(new BS.Transform());

        const cellSize = gap * 0.9;

        for (let r = 0; r < rows; r++) {
            state.slots[r] = [];
            state.cells[r] = [];
            for (let c = 0; c < cols; c++) {
                const x = (c - 1) * gap;
                const y = (r - 1) * -gap; // Invert Y so top-left is 0,0

                // Invisible clickable cell
                const cellObj = await createBanterObject(state.root, BS.GeometryType.BoxGeometry,
                    { width: cellSize, height: cellSize, depth: 0.05 },
                    '#FFFFFF', new BS.Vector3(x, y, 0), true, 0.0);
                
                cellObj.name = `Cell_${r}_${c}`;
                cellObj.On('click', () => {
                    console.log(`TicTacToe: Cell ${r}, ${c} clicked`);
                    handleCellClick(r, c);
                });
                state.cells[r][c] = cellObj;

                // Lazy Instantiation: Initialize empty.
                state.slots[r][c] = {
                    defaultPiece: null,
                    redModel: null,
                    yellowModel: null,
                    greenModel: null,
                    pos: new BS.Vector3(x, y, 0.03),
                    cellSize: cellSize
                };
            }
        }
    }

    async function setupScene() {
        console.log("TicTacToe: Setup Scene Started");
        panel = createGamePanel({
            title: "Tic-Tac-Toe",
            key: `tictactoe_game_${config.instance}`,
            root: () => state.root,
            buildBoard,
            clearBoard: () => {
                drawGen++; // a draw still running stops before it touches the board again (see renderVisuals)
                state.root = state.piecesRoot = null;
                state.slots = [];
                state.cells = [];
            },
            redraw: updateVisuals,
            drawn: () => redrawing,
            centre: config.boardPosition,
            sides: [
                { id: 1, label: 'RED', bg: '#c62828', fg: '#ffffff' },
                { id: 2, label: 'YELLOW', bg: '#fdd835', fg: '#111111' }
            ],
            turn: () => state.game.winner ? null : state.game.currentPlayer,
            status: turnStatusText,
            resetFreely: () => !!state.game.winner || state.game.board.every(r => r.every(c => c === 0)),
            // Writes a fresh board but keeps showing the current one: it clears when the write comes back, so
            // a reset that is lost leaves nothing unsaved on this board.
            reset: () => {
                const saved = state.game.getState();
                state.game.reset();
                const fresh = state.game.getState();
                state.game.loadState(saved);
                syncState(fresh);
            },
            getState: () => state.game.getState(),
            ai: { levels: ['easy', 'medium', 'hard'], play: playAI },
            position: [0, 0.55, 0],
            scale: 0.1
        });

        setupListeners();
        checkForExistingState();
        await panel.start();
        console.log("TicTacToe: Setup Scene Complete");
    }
    
    function getGeoArgs(type, dims) {
        return [
            type, null, dims.width || 1, dims.height || 1, dims.depth || 1, 1, 1, 1,
            dims.radius || 0.5, 24, 0, 6.283185, 0, 6.283185, 8, false,
            dims.radius || 0.5, dims.radius || 0.5,
            0, 1, 24, 8, 0.4, 16, 6.283185, 2, 3, 5, 5, 0, ""
        ];
    }

    async function createBanterObject(parent, type, dims, colorHex, pos, hasCollider = false, opacity = 1.0, cacheBust = null) {
        const obj = await new BS.GameObject("Geo").Async();
        await obj.SetParent(parent, false);

        let t = await obj.AddComponent(new BS.Transform());
        if (pos) t.localPosition = pos;

        const fullArgs = getGeoArgs(type, dims);
        await obj.AddComponent(new BS.BanterGeometry(...fullArgs));

        const color = hexToVector4(colorHex);
        color.w = opacity;

        const shader = opacity < 1.0 ? "Unlit/DiffuseTransparent" : (config.lighting === 'lit' ? "Standard" : "Unlit/Diffuse");
        // Use cacheBust to create unique material instance for objects that need dynamic colors
        await obj.AddComponent(new BS.BanterMaterial(shader, "", color, BS.MaterialSide.Front, false, cacheBust || ""));

        if (hasCollider) {
            let colSize = new BS.Vector3(dims.width || 1, dims.height || 1, dims.depth || 1);
            await obj.AddComponent(new BS.BoxCollider(true, new BS.Vector3(0, 0, 0), colSize));
            await obj.SetLayer(5);
        }

        return obj;
    }

    function handleCellClick(row, col) {
        if (state.game.winner) return;
        if (syncLocked()) {
            console.log("TicTacToe: Input Locked (Syncing)");
            return;
        }

        const nextState = state.game.simulatePlay(row, col);
        if (nextState) {
            // (the cooldown first: mayMove may take an idle seat, which only the move itself should write)
            if (turnOnCooldown(state.game.currentPlayer)) return;
            if (!panel.mayMove(state.game.currentPlayer)) return;
            console.log("TicTacToe: Locking Input & Sending Move...");
            state.isSyncing = true; state.syncingSince = steadyNow();
            syncState(stampMove(nextState, state.game.currentPlayer));
        }
    }

    // True while our last move is on its way. If the space never echoes it back (a dropped write),
    // unlock after a few seconds instead of leaving the board dead until the next move or a reload.
    function syncLocked() {
        return state.isSyncing && steadyNow() - (state.syncingSince || 0) < 4000;
    }

    const SOUND_FILES = { x: 2, o: 2, win: 1, draw: 1, reset: 1 }; // name: number of takes

    // --- Sounds ---
    // Short sound effects for moves, captures, wins and resets. Each client works out what changed
    // between two game states and plays the matching sound, so everyone hears every move. Joining is
    // silent, and our own move echoed back by the space only plays once. The files are in Sounds/
    // next to this script (made by sound-tools/make_sounds.py). `volume` (0-1) sets the level;
    // 0 turns sounds off.
    const MUTE_KEY = 'banterGames_muted_tictactoe';
    const sounds = { files: SOUND_FILES, cache: {}, live: false, prev: null, prevKey: null, muted: false };
    try { sounds.muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { }

    function soundAudio(file) {
        let a = sounds.cache[file];
        if (!a) {
            a = sounds.cache[file] = new Audio(new URL(`Sounds/${file}.ogg`, scriptSrc || window.location.href).href);
            a.preload = 'auto';
        }
        return a;
    }

    // `name` is a key of SOUND_FILES; ones with several takes pick one at random.
    function playSound(name, delayMs = 0) {
        if (!(config.volume > 0) || sounds.muted) return;
        const volume = config.volume * distanceGain(config.boardPosition, config.soundNear, config.soundFar);
        if (volume < 0.005) return; // too far away to hear
        const takes = sounds.files[name] || 1;
        const file = takes > 1 ? name + (1 + Math.floor(Math.random() * takes)) : name;
        setTimeout(() => {
            try {
                const audio = soundAudio(file).cloneNode();
                audio.volume = Math.min(1, volume);
                audio.play().catch(() => {});
            } catch (e) { }
        }, delayMs);
    }

    // Call after every state change; repeats of the same state are ignored.
    function soundForState() {
        let next;
        try { next = soundSnapshot(); } catch (e) { return; }
        if (!next) return;
        const key = JSON.stringify(next);
        if (key === sounds.prevKey) return;
        const prev = sounds.prev;
        sounds.prev = JSON.parse(key);
        sounds.prevKey = key;
        if (sounds.live && prev) {
            try { chooseSounds(prev, sounds.prev); } catch (e) { console.warn("Sound error", e); }
        }
    }

    // Call once the saved game (if any) has loaded; sounds play from then on.
    function startSounds() {
        soundForState();
        sounds.live = true;
        headTracker();
        if (config.volume > 0) {
            for (const [name, takes] of Object.entries(sounds.files)) {
                if (takes > 1) for (let i = 1; i <= takes; i++) soundAudio(name + i);
                else soundAudio(name);
            }
        }
    }

    // --- Hearing distance ---
    // Sounds fade with the local player's distance from the game: full volume within `near` metres,
    // silent from `far` metres, so people elsewhere in the world aren't disturbed. The head position
    // comes from an empty object attached to the player's head (Unity reports where it is), or from
    // pose-update until that works. All the games on a page share one tracker.
    function headTracker() {
        if (window.BanterGamesHead) return window.BanterGamesHead;
        const head = window.BanterGamesHead = { marker: null, attaching: false, markerPos: null, posePos: null };
        const scene = BS.BanterScene.GetInstance();
        scene.On('pose-update', e => {
            const h = e && e.detail && e.detail.head;
            if (h && h.position) head.posePos = h.position;
        });
        const attach = async () => {
            const uid = scene.localUser && scene.localUser.uid;
            if (!uid || head.marker || head.attaching) return;
            head.attaching = true;
            try {
                const go = await new BS.GameObject("GameSoundsHead").Async();
                head.marker = go;
                if (typeof BS.AttachedObject === 'function') {
                    const point = BS.AvatarBoneName ? BS.AvatarBoneName.HEAD : 0;
                    const attached = await go.AddComponent(new BS.AttachedObject({ uid, avatarAttachmentPoint: point }));
                    await attached.Attach(uid);
                } else if (typeof scene.LegacyAttachObject === 'function' && BS.LegacyAttachmentPosition) {
                    await scene.LegacyAttachObject(go, uid, BS.LegacyAttachmentPosition.HEAD);
                } else {
                    return; // no way to attach here: pose-update only
                }
                const PN = BS.PN || BS.PropertyName;
                if (typeof go.WatchTransform === 'function' && PN) {
                    await go.WatchTransform([PN.position], t => {
                        if (head.marker === go && t && t.position) head.markerPos = t.position;
                    });
                }
            } finally {
                head.attaching = false;
            }
        };
        const tryAttach = () => attach().catch(e => console.warn("Game sounds: could not follow the head", e));
        // The SDK drops attachments when the player leaves, so the marker is made again when they
        // come back (a moment later, so the SDK is ready).
        scene.On('user-left', e => {
            if (!(e && e.detail && e.detail.isLocal)) return;
            try { if (head.marker) head.marker.Destroy(); } catch (err) { }
            head.marker = null;
            head.markerPos = null;
        });
        scene.On('user-joined', e => {
            if (e && e.detail && e.detail.isLocal && !head.marker) setTimeout(tryAttach, 5000);
        });
        (async () => {
            while (!scene.localUser || scene.localUser.uid === undefined) await new Promise(r => setTimeout(r, 500));
            await tryAttach();
        })();
        return head;
    }

    // 0-1: how loud a sound from `centre` (a world position) is for the local player.
    function distanceGain(centre, near, far) {
        const head = headTracker();
        const p = head.markerPos || head.posePos;
        if (!p || !centre) return 1; // not known yet, so play it
        const d = Math.hypot(p.x - centre.x, p.y - centre.y, p.z - centre.z);
        if (d <= near) return 1;
        if (!(far > near) || d >= far) return 0;
        const f = 1 - (d - near) / (far - near);
        return f * f;
    }

    // Cells (of a 2D board) that differ between two boards.
    function boardDiff(a, b) {
        const out = [];
        for (let r = 0; r < b.length; r++) {
            for (let c = 0; c < b[r].length; c++) {
                const was = a[r] ? a[r][c] : undefined;
                if (was !== b[r][c]) out.push({ r, c, was, now: b[r][c] });
            }
        }
        return out;
    }

    function soundSnapshot() {
        return { board: state.game.board, winner: state.game.winner || null };
    }

    function chooseSounds(prev, next) {
        const changes = boardDiff(prev.board, next.board);
        const added = changes.filter(d => !d.was && d.now);
        if (changes.length && next.board.every(row => row.every(v => !v))) return playSound('reset');
        if (added.length === 1) playSound(added[0].now === 1 ? 'x' : 'o');
        if (next.winner && !prev.winner) playSound(next.winner === 'draw' ? 'draw' : 'win', 380);
    }

    // --- Turn cooldown ---
    // Stops one person from taking both sides' turns by accident (a double click, or moving again
    // before the other player has had a chance). After you move, if it is now the other side's
    // turn, you must wait `turnCooldown` seconds before you can move for them. Someone playing on
    // their own can still play both sides; they just wait. Extra turns for the same side are not
    // affected. The time is only ever compared on the mover's own clock.
    const turnGuard = { lastMove: null };

    function localUid() {
        const user = BS.BanterScene.GetInstance().localUser;
        return user && user.uid !== undefined ? String(user.uid) : null;
    }

    // True (and shows a notice) if the local user has to wait before moving for `side`.
    function turnOnCooldown(side) {
        const m = turnGuard.lastMove;
        const uid = localUid();
        if (!m || !uid || !(config.turnCooldown > 0) || m.uid !== uid || m.side === side) return false;
        const left = config.turnCooldown * 1000 - (Date.now() - m.at);
        if (left <= 0) return false;
        showTurnNotice(`Other player's turn (${Math.ceil(left / 1000)}s)`);
        return true;
    }

    // Marks outgoing state as a move by the local user for `side`.
    function stampMove(data, side) {
        turnGuard.lastMove = { uid: localUid(), side, at: Date.now() };
        data.lastMove = turnGuard.lastMove;
        return data;
    }

    // Call with every state loaded from the space. A reset has no lastMove, which clears it.
    function loadLastMove(data) {
        turnGuard.lastMove = (data && data.lastMove) || null;
    }

    function turnStatusText() {
        const names = {1:'Red',2:'Yellow'};
        const g = state.game;
        if (g.winner === 'draw') return "Draw!";
        if (g.winner) return `${names[g.winner]} wins!`;
        return `${names[g.currentPlayer]}'s turn`;
    }

    function syncState(newState) {
        const key = `tictactoe_game_${config.instance}`;
        const data = panel.stamp(newState || state.game.getState());
        BS.BanterScene.GetInstance().SetPublicSpaceProps({ [key]: JSON.stringify(data) });
    }

    async function createCustomPiece(parent, player, pos) {
        const modelName = PIECE_MODELS[player];
        if (!modelName) return null;

        const piece = await new BS.GameObject(`CustomPiece_${player}`).Async();
        await piece.SetParent(parent, false);

        let t = await piece.AddComponent(new BS.Transform());
        if (pos) t.localPosition = pos;
        
        const url = getModelUrl(modelName);
        
        try {
            await piece.AddComponent(new BS.BanterGLTF(url, false, false, false, false, false, false));
            
            const shader = config.lighting === 'lit' ? "Standard" : "Unlit/Diffuse";
            // (the winning pieces' model, 'highlight', is green, as in Gomoku)
            const colorHex = player === 'highlight' ? COLORS.winHighlight : (player === 1) ? COLORS.player1 : COLORS.player2;
             // Add material for tinting/lighting
             await piece.AddComponent(new BS.BanterMaterial(shader, "", hexToVector4(colorHex), BS.MaterialSide.Front, false));

             t.localScale = new BS.Vector3(0.08, 0.08, 0.08); // Scaled for 0.25 grid
            t.localEulerAngles = new BS.Vector3(90, 0, 0); 
        } catch (glbErr) {
            console.error(`Failed to load GLTF for player ${player}:`, glbErr);
        }

        return piece;
    }

    // Redraws can overlap (e.g. loading saved state on join while the first sync event
    // arrives). Two overlapping redraws both create a piece for the same empty slot and one
    // gets orphaned, so it is never hidden again (e.g. after a reset). Run one at a time,
    // and redraw once more if a new one was requested mid-run.
    let redrawing = null;
    let redrawAgain = false;
    let drawGen = 0; // counts board deletions: a draw from before one stops (see renderVisuals)
    function updateVisuals() {
        soundForState();
        redrawAgain = true;
        if (!redrawing && state.shown) { // (no board while the player is far away: it is drawn when it is built again)
            redrawing = (async () => {
                try {
                    while (redrawAgain && state.shown) {
                        redrawAgain = false;
                        await renderVisuals();
                        updateTurnBoard();
                    }
                } finally {
                    redrawing = null;
                }
            })();
        }
        return redrawing;
    }

    // An X (two crossed bars) or an O (a ring of short segments), built from boxes.
    async function createSymbol(kind, pos, key) {
        const root = await new BS.GameObject(`${kind}_${key}`).Async();
        await root.SetParent(state.piecesRoot, false);
        const t = await root.AddComponent(new BS.Transform());
        t.localPosition = pos;
        const parts = [];
        const add = async (w, h, x, y, angle) => {
            const part = await createBanterObject(root, BS.GeometryType.BoxGeometry,
                { width: w, height: h, depth: 0.03 }, COLORS.empty, new BS.Vector3(x, y, 0),
                false, 1.0, `${kind}_${key}_${parts.length}`);
            part.GetComponent(BS.ComponentType.Transform).localEulerAngles = new BS.Vector3(0, 0, angle);
            parts.push(part);
        };
        if (kind === 'X') {
            await add(0.22, 0.04, 0, 0, 45);
            await add(0.22, 0.04, 0, 0, -45);
        } else {
            const n = 16;
            const radius = 0.075;
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2;
                await add(2 * Math.PI * radius / n * 1.15, 0.035, Math.cos(a) * radius, Math.sin(a) * radius, a * 180 / Math.PI + 90);
            }
        }
        root.parts = parts;
        return root;
    }

    async function renderVisuals() {
        const gen = drawGen;
        // A piece made for a board deleted meanwhile is deleted too, and the draw stops there.
        const made = obj => {
            if (gen === drawGen) return true;
            try { if (obj) obj.Destroy(); } catch (e) { }
            return false;
        };
        for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 3; c++) {
                if (gen !== drawGen) return;
                const cell = state.game.board[r][c];
                const slot = state.slots[r] && state.slots[r][c];
                
                if (!slot) continue;

                const isWinCell = state.game.winningCells.some(([wr, wc]) => wr === r && wc === c);

                // Deactivate all first
                if (slot.defaultPiece) slot.defaultPiece.SetActive(false);
                if (slot.redModel) slot.redModel.SetActive(false);
                if (slot.yellowModel) slot.yellowModel.SetActive(false);
                if (slot.greenModel) slot.greenModel.SetActive(false);

                if (cell === 0) continue;

                if (config.useCustomModels) {
                     if (isWinCell) {
                        if (!slot.greenModel) {
                            const piece = await createCustomPiece(state.piecesRoot, 'highlight', slot.pos);
                            if (!made(piece)) return;
                            slot.greenModel = piece;
                        }
                        if (slot.greenModel) slot.greenModel.SetActive(true);
                     } else {
                        if (cell === 1) {
                            if (!slot.redModel) {
                                const piece = await createCustomPiece(state.piecesRoot, 1, slot.pos);
                                if (!made(piece)) return;
                                slot.redModel = piece;
                            }
                            if (slot.redModel) slot.redModel.SetActive(true);
                        }
                        if (cell === 2) {
                            if (!slot.yellowModel) {
                                const piece = await createCustomPiece(state.piecesRoot, 2, slot.pos);
                                if (!made(piece)) return;
                                slot.yellowModel = piece;
                            }
                            if (slot.yellowModel) slot.yellowModel.SetActive(true);
                        }
                     }
                } else {
                    // Plain shapes: an X for player 1, an O for player 2
                    const kind = cell === 1 ? 'X' : 'O';
                    const key = kind === 'X' ? 'xPiece' : 'oPiece';
                    if (!slot[key]) {
                        const piece = await createSymbol(kind, slot.pos, `${r}_${c}`);
                        if (!made(piece)) return;
                        slot[key] = piece;
                    }
                    if (slot.xPiece) slot.xPiece.SetActive(false);
                    if (slot.oPiece) slot.oPiece.SetActive(false);
                    slot.defaultPiece = slot[key];
                    slot.defaultPiece.SetActive(true);

                    let color = cell === 1 ? COLORS.player1 : COLORS.player2;
                    if (isWinCell) color = COLORS.winHighlight;
                    const matType = BS.ComponentType.Material ?? BS.ComponentType.BanterMaterial;
                    slot.defaultPiece.parts.forEach(part => {
                        const mat = part.GetComponent(matType);
                        if (mat) mat.color = hexToVector4(color);
                    });
                }
            }
        }
    }

    async function checkForExistingState() {
        const key = `tictactoe_game_${config.instance}`;
        const scene = BS.BanterScene.GetInstance();
        
        const getProp = () => {
            const s = scene.spaceState;
            return (s.public && s.public[key]) || (s.protected && s.protected[key]);
        };
        let val = getProp();

        if (val) {
            try {
                const data = JSON.parse(val);
                state.game.loadState(data);
                loadLastMove(data);
                panel.load(data);
                updateVisuals();
            } catch (e) {
                console.error("Failed to parse tictactoe state", e);
            }
        }
        startSounds();
    }

    function setupListeners() {
        const key = `tictactoe_game_${config.instance}`;
        BS.BanterScene.GetInstance().On("space-state-changed", e => {
            const changes = e.detail.changes;
            if (changes && changes.find(c => c.property === key)) {
                const scene = BS.BanterScene.GetInstance();
                const s = scene.spaceState;
                const val = (s.public && s.public[key]) || (s.protected && s.protected[key]);

                if (val) {
                    try {
                        console.log("TicTacToe: Received State Change -> Loading & Unlocking");
                        const data = JSON.parse(val);
                        state.game.loadState(data);
                        loadLastMove(data);
                        panel.load(data);
                        updateVisuals();
                        state.isSyncing = false;
                    } catch (e) { console.error(e); }
                }
            }
        });
    }

    function showTurnNotice(text) { if (panel) panel.notice(text); }
    function updateTurnBoard() { if (panel) panel.update(); }

    let panel = null;
    // FireRat's shared (i) info button (credits, setup guide, donate). Optional: if it doesn't
    // load within a few seconds, the panel is built without it.
    const GUIDE_URL = 'https://tic-tac-toe.firer.at/';
    const GAME_INFO_SRC = 'https://firer.at/donate/game-info.js';
    let gameInfoPromise = null;
    const loadGameInfo = () => {
        gameInfoPromise = gameInfoPromise || new Promise((resolve) => {
            if (window.FireGameInfo) return resolve(window.FireGameInfo);
            const s = document.createElement('script');
            s.src = GAME_INFO_SRC;
            s.onload = () => resolve(window.FireGameInfo || null);
            s.onerror = () => { console.log('No info button: game-info.js did not load'); resolve(null); };
            setTimeout(() => resolve(window.FireGameInfo || null), 5000);
            document.head.appendChild(s);
        });
        return gameInfoPromise;
    };
    loadGameInfo();

    // --- Shared internet time ---
    // Players' clocks can be minutes apart, so times saved in the game (a turn's start, a deadline) can't be
    // compared with this device's clock directly. When the game loads it asks the internet for the time
    // (firer.at first, then public time servers) and netNow() is that time, kept running on a steady clock
    // (performance.now, which changing the device's clock doesn't move). If no source answers, netNow() is
    // this device's own clock and NET_TIME.synced stays false. A time saved in the game counts as internet
    // time only if it was saved with a matching internet-time copy beside it; anything else is timed from when this device first saw
    // it, as before. Every minute the steady clock is checked against the device's clock: if they have
    // drifted apart (the clock was changed, or the device slept), the time is asked for again, and until it
    // answers the game falls back to the device's clock. One check is shared by every FireRat game on the page.
    const NET_TIME = (() => {
        const w = typeof window !== 'undefined' ? window : {};
        if (w.__firerNetTime4) return w.__firerNetTime4;
        const mono = () => (typeof performance !== 'undefined' && typeof performance.now === 'function') ? performance.now() : Date.now();
        const clock = { synced: false, source: 'device', base: null, offset: 0, mono };
        const listeners = new Set();
        clock.onChange = fn => { listeners.add(fn); };
        const changed = () => { for (const fn of listeners) { try { fn(); } catch (e) { console.error(e); } } };
        w.__firerNetTime4 = clock;
        clock.now = () => clock.synced && clock.base ? clock.base.net + (mono() - clock.base.mono) : Date.now();
        // Asks one source; returns the internet time at the steady-clock moment the answer arrived (half the
        // round trip after the server read its clock).
        const ask = async (url, read) => {
            const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
            const timer = ctrl ? setTimeout(() => ctrl.abort(), 4000) : null;
            try {
                const m0 = mono();
                const res = await fetch(url, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined });
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const server = await read(res);
                const m1 = mono();
                if (!Number.isFinite(server)) throw new Error('no time in the answer');
                return { net: server + (m1 - m0) / 2, mono: m1, wall: Date.now() };
            } finally { if (timer) clearTimeout(timer); }
        };
        const SOURCES = [
            // firer.at (GitHub Pages): its Date header, which a game can only read if the site lets other sites
            // see it (Access-Control-Expose-Headers: Date). It doesn't yet, so this is skipped quickly for now.
            ['firer.at', 'https://firer.at/', async r => { const d = r.headers.get('date'); return d ? Date.parse(d) + 500 : NaN; }], // whole seconds: +0.5 s on average
            // Public time servers that any website may ask (no key).
            ['timeapi.io', 'https://timeapi.io/api/time/current/zone?timeZone=UTC', async r => { const j = await r.json(); return Date.parse(String(j.dateTime).slice(0, 23) + 'Z'); }],
            ['utctime.app', 'https://utctime.app/api/now', async r => { const j = await r.json(); return Number(j.unix_ms); }],
            ['timezone.io', 'https://worldtime.timezone.io/api/timezone/Etc/UTC', async r => { const j = await r.json(); return Date.parse(j.utc_datetime); }],
            ['timeapi.io (again)', 'https://timeapi.io/api/time/current/zone?timeZone=UTC', async r => { const j = await r.json(); return Date.parse(String(j.dateTime).slice(0, 23) + 'Z'); }]
        ];
        const calibrate = async () => {
            if (typeof fetch !== 'function') return false;
            for (const [name, url, read] of SOURCES) {
                try {
                    const base = await ask(url, read);
                    if (Math.abs(base.net - base.wall) > 30 * 24 * 3600 * 1000) throw new Error('implausible time');
                    clock.base = base;
                    clock.offset = base.net - base.wall;
                    clock.synced = true;
                    clock.source = name;
                    console.log(`Internet time from ${name}: this device's clock is ${Math.round(-clock.offset)} ms off`);
                    return true;
                } catch (e) { console.warn(`Internet time from ${name} failed:`, e && e.message ? e.message : e); }
            }
            console.warn("No internet time: using this device's clock");
            return false;
        };
        let checking = true; // one lookup at a time, the first one included
        let failures = 0;
        const lookup = async () => {
            checking = true;
            const was = clock.synced;
            let ok = false;
            try { ok = await calibrate(); } finally { checking = false; }
            if (ok) failures = 0;
            else {
                clock.synced = false; // the old answer (if any) is dropped only now
                // Asked again after 1, 2, 4... minutes, at most every 10, by a timer of its own.
                failures++;
                setTimeout(() => { if (!checking && !clock.synced) lookup(); }, Math.min(600000, 60000 * 2 ** (failures - 1)));
            }
            if (was || clock.synced) changed();
            return ok;
        };
        clock.ready = lookup().then(ok => { if (!ok) changed(); return ok; });
        // While it has the time, every minute: has the device's clock drifted from the steady clock?
        setInterval(() => {
            if (checking || !clock.synced) return;
            const drift = Date.now() - (clock.base.wall + (mono() - clock.base.mono));
            if (Math.abs(drift) >= 2000) lookup();
        }, 60000);
        return clock;
    })();
    // This device's steady clock (ms), for timing things locally: changing the device's clock doesn't move it.
    const steadyNow = () => NET_TIME.mono();
    const netNow = () => Math.round(NET_TIME.now());

    // --- The bar under the panel, which moves it ---
    // The same code is in each of the board games, and works as the one under Fire-V-Player's playlist
    // panel. A click on the bar picks the panel up and takes it along until the next click puts it down:
    // - In VR it is held by the hand that clicked, as if on the end of its pointer.
    // - On desktop an invisible screen goes up just in front of the eyes, so the cursor is always on
    //   something that says where it is. The panel stays on the cursor's line, and the scroll wheel
    //   brings it closer or sends it further.
    // Each player moves only their own copy of the panel. It stays there until they reload the world.
    const MOVE_BAR = { width: 300, height: 40, gap: 4, idle: '#9a9aa0', hover: '#d8d8de', held: '#4CAF50' };

    // What every game in the world shares for this: where the head and hands are, the invisible screen,
    // and the one drag there can be at a time.
    function moveRig() {
        if (window.__firerMoveRig3) return window.__firerMoveRig3;
        const scene = BS.BanterScene.GetInstance();
        const PN = BS.PN || BS.PropertyName;
        const wait = ms => new Promise(r => setTimeout(r, ms));
        const v3 = p => Array.isArray(p) ? p.slice() : [p.x, p.y, p.z];
        const q4 = q => Array.isArray(q) ? q.slice() : [q.x, q.y, q.z, q.w];
        const add = (a, b) => a.map((v, i) => v + b[i]);
        const sub = (a, b) => a.map((v, i) => v - b[i]);
        // Rotations in Unity's convention: Euler degrees applied Z, then X, then Y.
        const qMul = (a, b) => [
            a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
            a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
            a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
            a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
        ];
        const qInv = q => [-q[0], -q[1], -q[2], q[3]];
        const qRotate = (q, v) => qMul(qMul(q, [v[0], v[1], v[2], 0]), qInv(q)).slice(0, 3);
        const qEuler = e => {
            const ax = (i, deg) => { const q = [0, 0, 0, Math.cos(deg * Math.PI / 360)]; q[i] = Math.sin(deg * Math.PI / 360); return q; };
            return qMul(qMul(ax(1, e[1]), ax(0, e[0])), ax(2, e[2]));
        };
        const qToEuler = q => {
            const [x, y, z, w] = q, R = 180 / Math.PI;
            const sx = Math.max(-1, Math.min(1, 2 * (w * x - y * z)));
            if (Math.abs(sx) > 1 - 1e-9) return [Math.sign(sx) * 90, 2 * Math.atan2(y, w) * R, 0];
            return [Math.asin(sx) * R, Math.atan2(2 * (w * y + x * z), 1 - 2 * (x * x + y * y)) * R, Math.atan2(2 * (w * z + x * y), 1 - 2 * (x * x + z * z)) * R];
        };
        async function setLocal(go, pos, euler) {
            if (pos) {
                if (typeof go.SetLocalPosition === 'function') await go.SetLocalPosition(new BS.Vector3(...pos));
                else go.transform.localPosition = new BS.Vector3(...pos);
            }
            if (euler) {
                if (typeof go.SetLocalEulerAngles === 'function') await go.SetLocalEulerAngles(new BS.Vector3(...euler));
                else go.transform.localEulerAngles = new BS.Vector3(...euler);
            }
        }
        const rig = window.__firerMoveRig3 = { vr: null, drag: null, endedAt: 0, start, end, v3, qRotate, qInv, qEuler, setLocal };

        // --- Where the head and hands are, in the world ---
        // Empty objects on them, whose places Unity reports. The SDK drops attachments when the player
        // leaves, so they are made again when they come back.
        const poses = {}; // head, left, right: { pos, q }
        let markers = [], gen = 0, updateHead = null;
        const headPose = () => poses.head || updateHead;
        scene.On('pose-update', e => {
            const h = e && e.detail && e.detail.head;
            if (h && h.position && h.rotation) updateHead = { pos: v3(h.position), q: q4(h.rotation) };
        });
        function dropMarkers() {
            gen++;
            if (rig.drag) end(); // any drag, the desktop one too: its timer stops and its screen goes out of sight
            for (const go of markers) { try { go.Destroy(); } catch (e) { } }
            markers = [];
            for (const k of Object.keys(poses)) delete poses[k];
        }
        async function follow(part, attach) {
            const mine = gen;
            let go = null;
            try {
                go = await new BS.GameObject(`MoveBar_${part}`).Async();
                if (gen !== mine) { go.Destroy(); return; }
                markers.push(go);
                await attach(go);
                if (gen !== mine || typeof go.WatchTransform !== 'function' || !PN) return;
                await go.WatchTransform([PN.position, PN.rotation], t => {
                    if (gen === mine && t && t.position && t.rotation) poses[part] = { pos: v3(t.position), q: q4(t.rotation) };
                });
            } catch (e) { console.warn(`Move bar: could not follow the ${part}`, e); }
        }
        async function makeMarkers() {
            dropMarkers();
            const mine = gen;
            while (!scene.localUser || scene.localUser.uid === undefined) await wait(500);
            await wait(1000); // so the SDK is ready to attach
            if (gen !== mine) return;
            const uid = scene.localUser.uid;
            const LAP = BS.LegacyAttachmentPosition || {};
            const legacy = typeof scene.LegacyAttachObject === 'function';
            if (typeof BS.AttachedObject === 'function') {
                await follow('head', async go => {
                    const attached = await go.AddComponent(new BS.AttachedObject({ uid, avatarAttachmentPoint: BS.AvatarBoneName ? BS.AvatarBoneName.HEAD : 0 }));
                    await attached.Attach(uid);
                });
            } else if (legacy && LAP.HEAD !== undefined) await follow('head', go => scene.LegacyAttachObject(go, uid, LAP.HEAD));
            if (!rig.vr || !legacy) return;
            for (const [side, part] of [['left', LAP.LEFT_HAND !== undefined ? LAP.LEFT_HAND : 2], ['right', LAP.RIGHT_HAND !== undefined ? LAP.RIGHT_HAND : 3]]) {
                if (gen !== mine) return;
                await follow(side, go => scene.LegacyAttachObject(go, uid, part));
            }
        }
        scene.On('user-left', e => { if (e && e.detail && e.detail.isLocal) dropMarkers(); });
        scene.On('user-joined', e => { if (e && e.detail && e.detail.isLocal && !markers.length) setTimeout(() => { if (!markers.length) makeMarkers(); }, 5000); });

        // Which hand clicked: the client's trigger events say so. The holding hand's next press puts the
        // panel down, wherever it points.
        let trigger = null;
        scene.On('button-pressed', e => {
            const b = e && e.detail;
            if (!b || !BS.ButtonType || b.button !== BS.ButtonType.TRIGGER) return;
            const HS = BS.HandSide || {};
            const side = b.side === 'left' || (HS.LEFT !== undefined && b.side === HS.LEFT) ? 'left'
                : b.side === 'right' || (HS.RIGHT !== undefined && b.side === HS.RIGHT) ? 'right' : null;
            if (!side) return;
            trigger = { side, at: Date.now() };
            if (rig.drag && rig.drag.hand === side && Date.now() - rig.drag.at > 400) end();
        });
        // The hand whose trigger just went down, else the one pointing most nearly at `grab`.
        function pickHand(grab, pressed, at) {
            if (pressed && at - pressed.at < 800) return poses[pressed.side] ? pressed.side : null;
            let best = null, bestDot = -2;
            for (const side of ['left', 'right']) {
                const h = poses[side];
                if (!h) continue;
                const f = qRotate(h.q, [0, 0, 1]), v = sub(grab, h.pos);
                const dot = (f[0] * v[0] + f[1] * v[1] + f[2] * v[2]) / (Math.hypot(...v) || 1);
                if (dot > bestDot) { bestDot = dot; best = side; }
            }
            return best;
        }

        // --- Dragging ---
        // `bar`: { place, toWorld, toLocal, mover, metresPerPx, dropM, showGrip } (see addMoveBar).
        let writes = Promise.resolve(); // the drag's writes still on their way
        // The panel turns to face the player (its billboard): its turn about the vertical, seen from `head`.
        const facing = (pos, head) => {
            const x = pos[0] - head[0], z = pos[2] - head[2];
            return qEuler([0, Math.hypot(x, z) > 0.05 ? Math.atan2(x, z) * 180 / Math.PI : 0, 0]);
        };
        function start(bar, e) {
            if (rig.drag) return;
            const d = rig.drag = { bar, at: Date.now(), trigger, busy: true, from: bar.place.slice() };
            bar.showGrip();
            writes = writes.then(() => begin(d, e)).catch(err => {
                console.warn('Move bar: could not pick the panel up', err);
                if (rig.drag === d) end();
            }).then(() => { d.busy = false; });
        }
        function begin(d, e) {
            if (rig.drag !== d) return;
            const { bar } = d, head = headPose();
            if (!head) { end(); return; } // not known yet
            const centre = bar.toWorld(bar.place);
            // The point on the bar that was clicked, from the panel's middle.
            const x = e && Number(e.clientX);
            const px = e && e.clientX != null && Number.isFinite(x) ? Math.max(0, Math.min(MOVE_BAR.width, x)) : MOVE_BAR.width / 2;
            d.grabOff = [(px - MOVE_BAR.width / 2) * bar.metresPerPx, -bar.dropM, 0];
            const grab = add(centre, d.bar.offset(facing(centre, head.pos), d.grabOff));
            d.hand = rig.vr ? pickHand(grab, d.trigger, d.at) : null;
            if (d.hand) {
                const h = poses[d.hand];
                d.local = qRotate(qInv(h.q), sub(grab, h.pos));
            } else {
                const v = sub(grab, head.pos), len = Math.hypot(...v);
                d.dist = len > 1e-6 ? len : 0.3;
                d.dir = len > 1e-6 ? qRotate(qInv(head.q), v.map(c => c / len)) : [0, 0, 1];
                makeScreen().catch(err => console.warn('Move bar: could not make the drag screen', err));
            }
            d.centre = centre;
            d.timer = setInterval(() => tick(d), 33);
        }
        // Puts the panel where the hand or the cursor's line has it now. One round of writes at a time.
        function tick(d) {
            const head = headPose();
            if (rig.drag !== d || d.busy || !head) return;
            let target, plane = null;
            if (d.hand) {
                const h = poses[d.hand];
                if (!h) return;
                target = add(h.pos, qRotate(h.q, d.local));
            } else {
                target = add(head.pos, qRotate(head.q, d.dir).map(c => c * d.dist));
                // The invisible screen stays just in front of the eyes, square to them.
                if (screen) plane = { pos: add(head.pos, qRotate(head.q, [0, 0, SCREEN.depth])), q: head.q, head };
            }
            // Where the panel's middle goes so that the clicked point is at `target`, once it has turned to
            // face the player from there.
            let centre = d.centre;
            // Right above or below the head (about the grab point's distance from the panel's middle, or nearer)
            // the turn to face the player swings round, so the middle has no steady place: it keeps the last one
            // across and only follows up and down.
            const across = Math.hypot(target[0] - head.pos[0], target[2] - head.pos[2]);
            const off = d.bar.offset(facing(d.centre, head.pos), d.grabOff);
            if (across <= Math.hypot(off[0], off[2]) + 0.1) centre = [d.centre[0], target[1] - off[1], d.centre[2]];
            else for (let i = 0; i < 6; i++) centre = sub(target, d.bar.offset(facing(centre, head.pos), d.grabOff));
            const jobs = [];
            if (d.failed || Math.hypot(...sub(centre, d.centre)) >= 0.002) {
                const local = d.bar.toLocal(centre);
                jobs.push(setLocal(d.bar.mover, local).then(() => {
                    d.failed = false;
                    d.centre = centre;
                    if (!d.cancelled) d.bar.place.splice(0, 3, ...local);
                }, () => { d.failed = true; }));
            }
            // The screen's place is used for the cursor only once Unity has taken it.
            if (plane) jobs.push(setLocal(screen, plane.pos, qToEuler(plane.q)).then(() => { d.plane = plane; }, () => { d.plane = null; }));
            if (!jobs.length) return;
            d.busy = true;
            writes = Promise.all(jobs).then(() => { d.busy = false; });
        }
        // Puts the panel down; with `cancel`, back where it was picked up (for when it is next built).
        function end(cancel) {
            const d = rig.drag;
            if (!d) return;
            rig.drag = null;
            rig.endedAt = Date.now();
            clearInterval(d.timer);
            d.bar.showGrip();
            if (cancel) {
                d.cancelled = true;
                d.bar.place.splice(0, 3, ...d.from);
            }
            // The screen goes out of sight after the writes still on their way, unless another drag has it.
            writes = writes.then(async () => {
                const gone = screen;
                if (!gone || (rig.drag && !rig.drag.hand)) return;
                try { await setLocal(gone, [0, -1000, 0]); } catch (e) {
                    // It can't be left in front of the eyes, catching clicks: the next drag makes a new one.
                    screen = null;
                    try { gone.Destroy(); } catch (err) { }
                }
            });
        }

        // --- The invisible screen for desktop ---
        // `px` pixels and `width` metres wide, `depth` metres from the eyes: the cursor can't leave it.
        const SCREEN = { px: 512, width: 3, depth: 0.3 };
        let screen = null, making = false;
        async function makeScreen() {
            if (screen || making) return;
            making = true;
            let go = null;
            try {
                const k = SCREEN.width / (SCREEN.px / 100); // a UI is 100 pixels per metre at scale 1
                go = await new BS.GameObject({ name: 'MoveBar_Screen', localPosition: new BS.Vector3(0, -1000, 0), localScale: new BS.Vector3(k, k, k) }).Async();
                const UI = BS.BanterUI || BS.UI;
                const ui = await go.AddComponent(new UI(new BS.Vector2(SCREEN.px, SCREEN.px), false));
                if (typeof ui.SetBackgroundColor === 'function') ui.SetBackgroundColor(new BS.Vector4(0, 0, 0, 0));
                const el = ui.CreateVisualElement();
                await el.Async();
                // All but invisible: still something for the pointer to land on.
                el.SetStyles({ width: '100%', height: '100%', backgroundColor: 'rgba(0, 0, 0, 0.01)' });
                const m = SCREEN.width / SCREEN.px;
                el.OnMouseMove(e => {
                    const d = rig.drag, p = d && d.plane;
                    const x = e ? Number(e.clientX) : NaN, y = e ? Number(e.clientY) : NaN;
                    if (!p || d.hand || !Number.isFinite(x) || !Number.isFinite(y)) return;
                    // The cursor's place in the world, then as a line from the eyes.
                    const at = add(p.pos, qRotate(p.q, [(x - SCREEN.px / 2) * m, -(y - SCREEN.px / 2) * m, 0]));
                    const v = sub(at, p.head.pos), len = Math.hypot(...v);
                    if (len > 1e-6) d.dir = qRotate(qInv(p.head.q), v.map(c => c / len));
                });
                // The next click, wherever the cursor is, puts the panel down.
                el.OnMouseDown(e => {
                    if (e && e.button) return;
                    if (rig.drag && !rig.drag.hand && Date.now() - rig.drag.at > 300) end();
                });
                if (typeof el.OnWheel === 'function') el.OnWheel(e => {
                    const d = rig.drag, dy = e ? Number(e.deltaY) : 0;
                    if (d && !d.hand && dy) d.dist = Math.max(0.4, Math.min(15, d.dist * Math.pow(1.1, -Math.sign(dy))));
                });
                screen = go;
            } catch (err) {
                if (go) { try { go.Destroy(); } catch (e) { } }
                throw err;
            } finally { making = false; }
        }

        (async () => {
            // A standalone headset is always in VR; anything else is asked.
            if (/Quest|OculusBrowser|Pico/i.test(navigator.userAgent || '')) rig.vr = true;
            else if (typeof scene.IsVR !== 'function') rig.vr = true; // an older client: follows the hands if it has them
            else rig.vr = (await Promise.race([scene.IsVR(), wait(3000)]).catch(() => true)) !== false;
            makeMarkers().catch(e => console.warn('Move bar: could not follow the player', e));
            if (!rig.vr) await makeScreen(); // now, so the first drag follows the cursor straight away
        })().catch(e => console.warn('Move bar: could not set up', e));
        return rig;
    }

    // Puts the bar under a panel.
    //   mover: the object that holds the panel and turns to face the player. The bar goes in it beside the
    //          panel, as a UI inside another UI's object doesn't show.
    //   place: [x, y, z], where the mover is in the board's root. Kept up to date as the panel is moved.
    //   scale: the mover's scale, [x, y, z];  panelHeight: the panel's height in pixels
    async function addMoveBar({ title, mover, place, scale, panelHeight }) {
        const rig = moveRig();
        const boardPos = rig.v3(config.boardPosition), boardQ = rig.qEuler(rig.v3(config.boardRotation));
        const boardScale = rig.v3(config.boardScale).map(n => n || 1);
        const drop = (panelHeight + MOVE_BAR.height) / 200 + MOVE_BAR.gap / 100; // a UI is 100 pixels per metre at scale 1
        let obj = null, rootEl = null, grip = null;
        try {
            obj = await new BS.GameObject({
                name: title + '_MoveBar',
                parent: mover,
                localPosition: new BS.Vector3(0, -drop, 0),
                localEulerAngles: new BS.Vector3(0, 0, 0),
                localScale: new BS.Vector3(1, 1, 1)
            }).Async();
            const ui = await obj.AddComponent(new BS.BanterUI(new BS.Vector2(MOVE_BAR.width, MOVE_BAR.height), false));
            if (typeof ui.SetBackgroundColor === 'function') ui.SetBackgroundColor(new BS.Vector4(0, 0, 0, 0));
            rootEl = ui.CreateVisualElement();
            await rootEl.Async();
            const clear = { backgroundColor: 'rgba(0, 0, 0, 0)' };
            // A grey pill. The bar around it is clear, but still there to point at, so it's easy to hit.
            rootEl.SetStyles({ ...clear, display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%' });
            if (rootEl.parent && rootEl.parent.SetStyles) rootEl.parent.SetStyles(clear);
            grip = ui.CreateVisualElement(rootEl);
            await grip.Async();
            grip.SetStyles({ width: '230px', height: '14px', borderRadius: '7px', backgroundColor: MOVE_BAR.idle });
        } catch (err) {
            // What was made of it goes (its elements first, as for the panel), so a failed bar leaves nothing behind.
            for (const x of [grip, rootEl, obj]) { if (x) { try { x.Destroy(); } catch (e) { } } }
            throw err;
        }
        let hover = false;
        const bar = {
            mover, place,
            // In the panel's own metres (its scale only): offset() then turns them and applies the board's scale,
            // in that order, as Unity shows the panel (it turns before the board's scale is applied).
            metresPerPx: Math.abs(scale[0]) / 100,
            dropM: drop * Math.abs(scale[1]),
            offset: (q, u) => rig.qRotate(boardQ, rig.qRotate(rig.qInv(boardQ), rig.qRotate(q, u)).map((v, i) => v * boardScale[i])),
            toWorld: p => rig.qRotate(boardQ, p.map((v, i) => v * boardScale[i])).map((v, i) => v + boardPos[i]),
            toLocal: p => rig.qRotate(rig.qInv(boardQ), p.map((v, i) => v - boardPos[i])).map((v, i) => v / boardScale[i]),
            // Green while the panel is held, lighter under the pointer, else grey.
            showGrip: () => {
                const held = rig.drag && rig.drag.bar === bar;
                try { grip.SetStyles({ backgroundColor: held ? MOVE_BAR.held : hover ? MOVE_BAR.hover : MOVE_BAR.idle }); } catch (e) { }
            },
            // Before the panel is deleted. A panel still held then goes back to where it was picked up.
            remove: () => {
                if (rig.drag && rig.drag.bar === bar) rig.end(true);
                try { rootEl.Destroy(); } catch (e) { console.warn(title + ': could not delete the move bar', e); }
            }
        };
        if (typeof rootEl.OnMouseDown === 'function') {
            rootEl.OnMouseDown(e => {
                if (e && e.button) return; // the main button / trigger only
                if (Date.now() - rig.endedAt < 400) return; // the click that just put it down
                if (rig.drag) rig.end();
                else rig.start(bar, e);
            });
            rootEl.OnMouseEnter(() => { hover = true; bar.showGrip(); });
            rootEl.OnMouseLeave(() => { hover = false; bar.showGrip(); });
        }
        return bar;
    }

    // --- Game panel: turn, seats, Reset and Mute, seat locking, and switching off when far away ---
    // The same code is in each of the two-player board games (it started in Chess). It uses the
    // game's own `config`, `sounds`, `MUTE_KEY`, `headTracker` and `localUid`.
    //
    // Seats: each side can be claimed by one player, and then only they can move for it. A seat can
    // be taken over when its player has left the space, or has left their turn untouched for
    // `lockTimeout` seconds. Unclaimed sides can be moved by anyone. While a game is under way only
    // its seated players (or the space host) can reset it, unless a seat is empty or idle.
    //
    // Far away: beyond `cullDistance` metres the board and the panel are deleted, and built again on
    // return, so a game nobody is near costs next to nothing. They are never shrunk to nothing instead:
    // the SDK drops a panel whose scale is 0. Moves made meanwhile still arrive, and the players' seats,
    // the AI and the sounds don't need the board.
    //
    // opts: {
    //   title, key (space state key), centre (world Vector3),
    //   sides: [{ id, label, bg, fg }]   id = the side value the game uses for turns,
    //   turn(): side id whose turn it is, or null when the game is over,
    //   status(): text for the header,
    //   resetFreely(): true when anyone may reset (nothing played yet, or the game is over),
    //   reset(): resets the game (and syncs it),
    //   getState(): the game's current state object, used when only the seats change,
    //   buttons: [{ text, color, onClick }]   extra buttons beside Reset,
    //   position: [x, y, z] default panel position relative to the root,
    //   scale: default panel scale (multiplied by config.scoreboardScale),
    //   ai: { levels: ['easy', ...], play(side, level) }   optional computer player (see below)
    // }
    //
    // AI: with `ai` set, the panel gets a VS AI button that puts a computer player in a free seat and
    // then cycles its level (the last level turns it off). The AI's seat is { uid: 'ai', ai: level }
    // in the synced seats, so everyone sees it. Exactly one client plays for it: the human seated
    // opposite, or the lowest uid in the space when nobody is seated. That client calls
    // ai.play(side, level) on the AI's turn, which makes and syncs a move like a click would. Anyone
    // can click the AI's seat to take it over.
    function createGamePanel(opts) {
        const scene = BS.BanterScene.GetInstance();
        const P = { seats: {}, lastActionTime: 0, seenAt: 0, data: null, ui: null, building: null, rootEl: null, culled: true, place: null, bar: null, notice: '', noticeTimer: null, sent: [], obs: { data: null, seats: {}, key: null, seenAt: 0 }, localMoves: [], lostKinds: [], nextKind: null, seq: 0, edited: null, openResets: new Set(), openMoves: new Set(), ours: new Set() };
        const v3 = a => Array.isArray(a) ? new BS.Vector3(...a) : a;

        const me = () => {
            // Names can hold formatting tags (<color=...>): show the plain name
            const cleanName = n => String(n === undefined || n === null ? '' : n).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim() || 'Player';
            const u = scene.localUser;
            return u && u.uid !== undefined ? { uid: String(u.uid), name: cleanName(u.name) } : null;
        };
        const AI_UID = 'ai';
        const isAI = side => !!(P.seats[side] && P.seats[side].ai);
        const present = uid => !!uid && (String(uid) === AI_UID || (scene.localUser && String(scene.localUser.uid) === String(uid)) || !!(scene.users && scene.users[uid]));
        // Idle: it is that side's turn and nothing has happened for lockTimeout seconds. Timed by the internet
        // time (netNow) from when the state was saved, when it was saved as internet time (netTime, a copy of
        // lastActionTime, matches it) and this device has that time too;
        // otherwise on this device's clock from when the state arrived here, because players' clocks can be
        // minutes apart and lastActionTime comes from whoever wrote it.
        const idleAge = () => {
            const d = P.obs.data;
            if (NET_TIME.synced && d && d.lastActionTime > 0 && d.netTime === d.lastActionTime) return Math.max(0, netNow() - d.lastActionTime);
            return steadyNow() - P.obs.seenAt;
        };
        const idle = side => {
            if (!(config.lockTimeout > 0) || isAI(side) || opts.turn() !== side || !P.obs.key) return false;
            return idleAge() > config.lockTimeout * 1000;
        };
        const free = side => { const s = P.seats[side]; return !s || !present(s.uid) || idle(side); };
        const isHost = () => {
            const m = me();
            if (!m) return false;
            if (scene.space && scene.space.owner && String(scene.space.owner.uid) === m.uid) return true;
            const uids = Object.keys(scene.users || {}).map(String).sort();
            return uids.length > 0 && uids[0] === m.uid;
        };

        // --- State ---
        // Observed: the last state read from the space (P.obs). Pending: our own writes still on their way
        // (P.sent). They are kept apart: idle times and the AI's turns come only from observed states, and
        // when a write is lost the observed seats and board are what we go back to.
        //
        // A pending write is confirmed when an observed state shows its effect:
        //  - a seat or VS AI change: the state has the same seat on every side that write changed (whoever
        //    wrote the state, and whatever happened to the other seats);
        //  - a move or reset: the state is that write, or a later write of ours that contains it. A write
        //    contains the pending write it was built on (a seat change made while a move is on its way is
        //    built on that move), and in games that change their board before writing (opts.optimistic) a
        //    move contains our earlier moves since the board was last loaded.
        const isBoardKind = kind => kind === 'move' || kind === 'aimove' || kind === 'reset' || kind === 'dead';
        const sameSeat = (a, b) => JSON.stringify(a || null) === JSON.stringify(b || null);
        // The sides whose seat in `seats` differs from the observed seats, with their new seat.
        // `edited`: sides the write itself set, kept as changes even where they match the observed seat (a
        // release of a seat whose claim is still on its way must be seen as that seat empty).
        function seatChanges(seats, edited) {
            const changes = {};
            for (const s of opts.sides) {
                const set = (edited || []).some(x => String(x) === String(s.id));
                if (set || !sameSeat((seats || {})[s.id], P.obs.seats[s.id])) changes[s.id] = (seats || {})[s.id] || null;
            }
            return changes;
        }
        // Puts `seats` in place as our seats, noting the sides this changes (see seatChanges).
        function setSeats(seats) {
            const changed = opts.sides.filter(s => !sameSeat((seats || {})[s.id], P.seats[s.id])).map(s => s.id);
            P.edited = [...new Set([...(P.edited || []), ...changed])];
            P.seats = seats;
        }
        // A reset of ours not yet seen, carried by this write (its own, or one it was built on whose timer ran out).
        const carriesReset = w => w.kind === 'reset' || [...w.contains].some(x => P.openResets.has(x));
        // A write of ours on its way that changes the board (a move, or a reset it carries).
        // A write carrying a move of ours still on its way (one it was built on).
        const carriesMove = (w, seen = new Set()) => [...w.contains].some(x => !seen.has(x) && P.openMoves.has(x)); // (also one whose own timer ran out)
        // (also a move that only a newer write of ours still carries, its own timer having run out)
        const boardPending = () => P.sent.some(w => isBoardKind(w.kind) || carriesReset(w) || carriesMove(w));
        const keeps = (changes, seats) => Object.keys(changes).every(k => sameSeat(changes[k], (seats || {})[k]));
        // Adds the seats to an outgoing game state. Call for every state the game writes.
        function stamp(data, kind = 'move') {
            if (P.nextKind) { kind = P.nextKind; P.nextKind = null; }
            if (kind === 'move' && ((data.lastMove && data.lastMove.uid === 'ai') || (data.moveBy && data.moveBy.uid === 'ai'))) kind = 'aimove';
            const builtOn = data.writeId;
            data.seats = { ...P.seats };
            data.lastActionTime = netNow();
            data.netTime = NET_TIME.synced ? data.lastActionTime : null; // equal to lastActionTime when that is internet time (see idleAge)
            const writeId = Math.random().toString(36).slice(2, 10);
            data.writeId = writeId;
            P.data = data;
            const contains = new Set();
            const base = builtOn ? P.sent.find(w => w.id === builtOn) : null;
            if (base) { contains.add(base.id); for (const id of base.contains) contains.add(id); }
            if (isBoardKind(kind) && kind !== 'reset' && opts.optimistic) for (const id of P.localMoves) contains.add(id);
            if (kind === 'reset') P.localMoves = []; // a reset replaces the board: earlier local moves aren't part of it
            // (data: the state it wrote, so a seat change made while it is on its way can be built on it)
            const entry = { id: writeId, kind, contains, changes: seatChanges(data.seats, P.edited), seq: ++P.seq, data };
            P.edited = null;
            if (kind === 'reset') P.openResets.add(writeId);
            else if (isBoardKind(kind)) P.openMoves.add(writeId);
            P.ours.add(writeId);
            if (P.ours.size > 100) P.ours.delete(P.ours.values().next().value);
            entry.kinds = [kind, ...P.sent.filter(w => contains.has(w.id)).map(w => w.kind)];
            entry.timer = setTimeout(() => lost(entry), 5000);
            P.sent.push(entry);
            if (isBoardKind(kind)) P.localMoves.push(writeId);
            return data;
        }
        const LOST = {
            move: "Your move didn't go through: someone else wrote at the same moment. Make it again",
            aimove: "The AI's move didn't go through. It will move again",
            reset: "The reset didn't go through. Press Reset again",
            dead: "Marking those stones didn't go through. Click them again",
            seats: "Your seat change didn't go through. Try again",
            ai: "The VS AI change didn't go through. Press VS AI again"
        };
        // A write that never showed up in the space within 5 seconds.
        function lost(entry) {
            const k = P.sent.indexOf(entry);
            if (k < 0) return;
            P.sent.splice(k, 1);
            // A newer write of ours that contains this one decides for both (a reset in it stays pending till then).
            if (P.sent.some(w => w.contains.has(entry.id))) return;
            for (const x of [entry.id, ...entry.contains]) { P.openResets.delete(x); P.openMoves.delete(x); }
            for (const kind of entry.kinds) if (!P.lostKinds.includes(kind)) P.lostKinds.push(kind);
            if (!P.sent.length) restoreObserved();
            else if (!opts.optimistic || !boardPending()) showLost();
            // else: the board still shows a move of ours on its way; say so once it is back to a saved state
        }
        // Goes back to the last observed state: its seats, its board (opts.onLost), and our write base.
        function restoreObserved() {
            P.openResets.clear(); // (nothing of ours is on its way any more)
            P.openMoves.clear();
            P.seats = { ...P.obs.seats };
            P.data = P.obs.data;
            P.localMoves = [];
            update();
            if (opts.onLost) opts.onLost();
            if (opts.onSeats) opts.onSeats();
            showLost();
        }
        // One notice for everything lost close together.
        function showLost() {
            if (!P.lostKinds.length) return;
            notice(P.lostKinds.map(k => LOST[k] || LOST.move).join(' / '));
            P.lostKinds = [];
        }
        // Call with every game state loaded from the space (after the game has loaded it).
        function load(data) {
            const id = data && data.writeId;
            const hit = id ? P.sent.find(w => w.id === id) : null;
            const done = new Set(hit ? [hit.id, ...hit.contains] : []);
            // A move or reset of ours whose own timer ran out, still carried by a newer write: seen now, so settled.
            if (id && !hit && (P.openMoves.has(id) || P.openResets.has(id))) done.add(id);
            const seats = (data && data.seats) || {};
            // A seat change is confirmed by the seats alone, unless its write carries a move or reset not yet seen
            // (it is then confirmed with that, or reported with it if lost).
            for (const w of P.sent) if (!isBoardKind(w.kind) && !carriesReset(w) && !carriesMove(w, done) && keeps(w.changes, seats)) done.add(w.id);
            // A reset is confirmed only by this write or one built on it.
            const resetDone = [...done].map(x => P.openResets.delete(x)).some(Boolean);
            for (const x of done) P.openMoves.delete(x);
            // An older seat change of ours still on its way isn't used once a newer one of ours for that side is
            // confirmed, nor once someone else has just changed that side (theirs is newer): other sides keep theirs.
            const newest = {};
            for (const w of P.sent) if (done.has(w.id)) for (const k of Object.keys(w.changes)) newest[k] = Math.max(newest[k] || 0, w.seq);
            const theirs = id && P.ours.has(id) ? [] : opts.sides.map(s => String(s.id)).filter(k => !sameSeat(seats[k], P.obs.seats[k]));
            for (const w of P.sent) {
                if (done.has(w.id)) continue;
                const had = Object.keys(w.changes).length;
                for (const k of Object.keys(w.changes)) {
                    if ((newest[k] || 0) > w.seq || (theirs.includes(k) && !sameSeat(w.changes[k], seats[k]))) delete w.changes[k];
                }
                if (had && !Object.keys(w.changes).length && !isBoardKind(w.kind) && !carriesReset(w) && !carriesMove(w, done)) done.add(w.id); // nothing left of it
            }
            for (const w of P.sent) if (done.has(w.id)) clearTimeout(w.timer);
            P.sent = P.sent.filter(w => !done.has(w.id));
            const t = (data && data.lastActionTime) || 0;
            // A different write starts a new idle period, even with the same lastActionTime; the same write
            // seen again (an echo, or a reload after a lost write) doesn't.
            const key = id || t;
            P.obs = { data: data || null, seats: { ...((data && data.seats) || {}) }, key, seenAt: key !== P.obs.key ? steadyNow() : P.obs.seenAt };
            P.data = data || null;
            P.localMoves = []; // the game's board is this state's now
            // Seats: the observed ones, with our seat changes still on their way on top.
            P.seats = { ...P.obs.seats };
            for (const w of P.sent) Object.assign(P.seats, w.changes);
            P.lastActionTime = t;
            if (!boardPending()) showLost();
            if (resetDone && !opts.optimistic) { notice("Game reset"); if (opts.onSeats) opts.onSeats(); }
            update();
            checkAI();
        }
        function writeSeats(seats, kind = 'seats') {
            setSeats(seats);
            // Built on the observed state, unless a move or reset of ours is still on its way: then on the latest
            // such write (with its writeId, so this one contains it and carries it rather than undoing it).
            const carrier = [...P.sent].reverse().find(w => isBoardKind(w.kind) || carriesReset(w) || carriesMove(w));
            const base = (carrier ? carrier.data : P.obs.data) || opts.getState();
            const data = stamp({ ...base, seats }, kind);
            scene.SetPublicSpaceProps({ [opts.key]: JSON.stringify(data) });
            update();
            if (opts.onSeats) opts.onSeats();
        }
        // Milliseconds until `side`'s seat counts as idle (Infinity if it never will as things stand).
        function idleIn(side) {
            const seat = P.seats[side];
            if (!seat || seat.ai || !(config.lockTimeout > 0) || opts.turn() !== side || !P.obs.key || !present(seat.uid)) return Infinity;
            return Math.max(0, config.lockTimeout * 1000 - idleAge());
        }

        // --- Rules ---
        // True if the local player may move for `side`. Takes over an abandoned seat; otherwise
        // shows a notice and returns false when someone else holds it.
        // True if the local player could move for `side` now (their seat, a free seat or no seat),
        // without taking the seat or showing a notice.
        // True while our reset is on its way on a board that only clears when it comes back: a move now
        // would be made on the old game.
        function resetPending() {
            return !opts.optimistic && P.sent.some(carriesReset); // (also one carried by a newer write of ours)
        }
        function couldMove(side) {
            if (resetPending()) return false;
            const seat = P.seats[side];
            if (!seat) return true;
            if (seat.ai) return false;
            const m = me();
            return !!m && (String(seat.uid) === m.uid || free(side));
        }

        function mayMove(side) {
            if (resetPending()) { notice("Resetting..."); return false; }
            const seat = P.seats[side];
            if (!seat) return true;
            if (seat.ai) {
                notice("The AI is thinking...");
                return false;
            }
            const m = me();
            if (m && String(seat.uid) === m.uid) return true;
            if (m && free(side)) {
                const label = (opts.sides.find(s => s.id === side) || {}).label || side;
                notice(`${label} was ${present(seat.uid) ? 'idle' : 'empty'} - seat taken`);
                const seats = { ...P.seats, [side]: { uid: m.uid, name: m.name } };
                for (const s of opts.sides) if (s.id !== side && seats[s.id] && String(seats[s.id].uid) === m.uid) seats[s.id] = null;
                setSeats(seats); // the move that follows writes them
                return true;
            }
            notice(`It is ${seat.name}'s turn`);
            return false;
        }
        function mayReset() {
            if (opts.resetFreely()) return true;
            const claimed = opts.sides.filter(s => P.seats[s.id] && !P.seats[s.id].ai);
            if (claimed.length === 0) return true;
            const m = me();
            if (m && claimed.some(s => String(P.seats[s.id].uid) === m.uid)) return true;
            if (isHost()) return true;
            if (opts.sides.some(s => P.seats[s.id] && free(s.id))) return true;
            notice("Only the seated players can reset a game in progress");
            return false;
        }
        function clickSeat(side) {
            const m = me();
            if (!m) return notice("Could not find your user id");
            const seat = P.seats[side];
            const label = (opts.sides.find(s => s.id === side) || {}).label || side;
            if (seat && String(seat.uid) === m.uid) {
                writeSeats({ ...P.seats, [side]: null });
                notice(`You left ${label}`);
            } else if (!seat || seat.ai || free(side)) {
                const seats = { ...P.seats, [side]: { uid: m.uid, name: m.name } };
                for (const s of opts.sides) if (s.id !== side && seats[s.id] && String(seats[s.id].uid) === m.uid) seats[s.id] = null;
                writeSeats(seats);
                notice(seat && seat.ai ? `You replaced the AI on ${label}` : `You took ${label}`);
            } else {
                notice(`${label} is taken by ${seat.name}`);
            }
        }
        function clickReset() {
            // One reset at a time: a double press sends one (also on boards that reset before the write comes back).
            if (resetPending() || (P.sent.length && P.sent[P.sent.length - 1].kind === 'reset')) return notice(opts.optimistic ? "Game reset" : "Resetting...");
            if (!mayReset()) return;
            P.nextKind = 'reset';
            opts.reset();
            P.nextKind = null;
            // Boards that change only when the write comes back say so once it has (see load).
            notice(opts.optimistic ? "Game reset" : "Resetting...");
        }

        // --- AI player ---
        const aiName = level => `AI (${level.charAt(0).toUpperCase()}${level.slice(1)})`;
        const aiSeat = level => ({ uid: AI_UID, name: aiName(level), ai: level });
        // The one client that plays for the AI: the first human seated, else the lowest uid here.
        function aiDriver() {
            const human = opts.sides.map(s => P.seats[s.id]).find(s => s && !s.ai && present(s.uid));
            if (human) return String(human.uid);
            const uids = Object.keys(scene.users || {}).map(String);
            const m = me();
            if (m && !uids.includes(m.uid)) uids.push(m.uid);
            return uids.sort()[0] || null;
        }
        // VS AI: adds an AI to a free seat (the one the clicker isn't in), then steps through the
        // levels, then removes it. In a game under way only its seated players (or the host) may, or anyone when no person is seated.
        function clickAI() {
            if (!opts.ai) return;
            const levels = opts.ai.levels;
            const m = me();
            if (!m) return notice("Could not find your user id");
            const humans = opts.sides.filter(s => P.seats[s.id] && !P.seats[s.id].ai && present(P.seats[s.id].uid));
            if (!opts.resetFreely() && humans.length > 0 && !humans.some(s => String(P.seats[s.id].uid) === m.uid) && !isHost()) {
                return notice("Only the seated players can change the AI");
            }
            const aiSide = opts.sides.find(s => isAI(s.id));
            if (aiSide) {
                const next = levels[levels.indexOf(P.seats[aiSide.id].ai) + 1];
                writeSeats({ ...P.seats, [aiSide.id]: next ? aiSeat(next) : null }, 'ai');
                notice(next ? `AI is now ${next}` : "AI removed");
                return;
            }
            const mine = opts.sides.find(s => P.seats[s.id] && String(P.seats[s.id].uid) === m.uid);
            const open = opts.sides.filter(s => s !== mine && (!P.seats[s.id] || free(s.id)));
            // Seated: the AI takes the other side. Not seated: it takes the last side, so you can go first.
            const side = mine ? open[0] : open[open.length - 1];
            if (!side) return notice("No free seat for the AI");
            writeSeats({ ...P.seats, [side.id]: aiSeat(levels[0]) }, 'ai');
            notice(`${aiName(levels[0])} took ${side.label}`);
        }
        // On the AI's turn the driver waits a moment (so the move is visible), then plays it, unless
        // something changed meanwhile. Rechecked on every state and every 2 seconds.
        const AI = { timer: null, pending: null, at: 0 };
        function checkAI() {
            if (!opts.ai) return;
            const side = opts.turn();
            // The AI plays only from a seat the space has (not one of our seat changes still on its way).
            const seat = side !== null && side !== undefined ? P.obs.seats[side] : null;
            const m = me();
            if (!seat || !seat.ai || !sameSeat(P.seats[side], seat) || !m || aiDriver() !== m.uid || boardPending()) { // a board write of ours on its way: wait until it is seen
                clearTimeout(AI.timer);
                AI.timer = null;
                AI.pending = null;
                return;
            }
            const tag = `${P.obs.key}:${side}:${seat.ai}`;
            // Already moving for this state; try again if our move never came back.
            if (AI.pending === tag && Date.now() - AI.at < 8000) return;
            clearTimeout(AI.timer);
            AI.pending = tag;
            AI.at = Date.now();
            AI.timer = setTimeout(() => {
                AI.timer = null;
                const now = P.obs.seats[side];
                if (opts.turn() !== side || !now || !now.ai || !sameSeat(P.seats[side], now) || `${P.obs.key}:${side}:${now.ai}` !== tag) return;
                const driver = me();
                if (!driver || aiDriver() !== driver.uid || boardPending()) return; // someone else drives the AI now, or a write is on its way
                try { opts.ai.play(side, now.ai); } catch (e) { console.error(opts.title + ": AI move failed", e); }
            }, 700 + Math.random() * 600);
        }

        // --- Panel ---
        function notice(text) {
            P.notice = text;
            clearTimeout(P.noticeTimer);
            P.noticeTimer = setTimeout(() => { P.notice = ''; update(); }, 3000);
            update();
        }
        function seatText(side) {
            const seat = P.seats[side.id];
            const m = me();
            if (!seat) return `${side.label}: [CLAIM]`;
            if (m && String(seat.uid) === m.uid) return `${side.label}: YOU [LEAVE]`;
            if (seat.ai) return `${side.label}: ${seat.name} [TAKE]`;
            if (!present(seat.uid)) return `${side.label}: Left [TAKE]`;
            if (idle(side.id)) return `${side.label}: ${seat.name} (idle) [TAKE]`;
            return `${side.label}: ${seat.name}`;
        }
        function update() {
            const ui = P.ui;
            if (!ui || P.culled) return;
            try {
                ui.status.text = opts.status();
                ui.notice.text = P.notice;
                if (ui.mute) ui.mute.text = sounds.muted ? "UNMUTE" : "MUTE";
                if (ui.ai) {
                    const aiSide = opts.sides.find(s => isAI(s.id));
                    ui.ai.text = aiSide ? `AI: ${P.seats[aiSide.id].ai.toUpperCase()}` : "VS AI";
                }
                const turn = opts.turn();
                const m = me();
                for (const side of opts.sides) {
                    const btn = ui.seatBtns[side.id];
                    const seat = P.seats[side.id];
                    btn.text = seatText(side);
                    let border = '#666666';
                    if (seat && !present(seat.uid)) border = '#e57373';
                    else if (seat && idle(side.id)) border = '#ffb300';
                    else if (turn === side.id) border = '#4CAF50';
                    else if (seat && m && String(seat.uid) === m.uid) border = '#2e7d32';
                    btn.SetStyles({ borderColor: border, borderWidth: turn === side.id ? '4px' : '2px' });
                }
            } catch (e) { }
        }

        async function build() {
            if (config.hideUI || P.ui || P.building) return;
            P.building = (async () => {
                const pos = config.scoreboardPosition && !config.scoreboardPosition.every(n => n === 0) ? config.scoreboardPosition : opts.position;
                const mul = config.scoreboardScale || [1, 1, 1];
                const base = opts.scale || 0.24;
                // Where the panel is: its own place, or wherever this player has moved it (see addMoveBar).
                if (!P.place) P.place = Array.isArray(pos) ? pos.slice(0, 3) : [pos.x, pos.y, pos.z];
                // The mover holds the panel and the bar under it, and turns to face the player.
                const mover = await new BS.GameObject({
                    name: opts.title + "_PanelMover",
                    parent: opts.root(),
                    localPosition: v3(P.place),
                    localEulerAngles: v3(config.scoreboardRotation || [0, 0, 0]),
                    localScale: new BS.Vector3(base * mul[0], base * mul[1], base * mul[2])
                }).Async();
                const obj = await new BS.GameObject({
                    name: opts.title + "_Panel",
                    parent: mover,
                    localPosition: new BS.Vector3(0, 0, 0),
                    localEulerAngles: new BS.Vector3(0, 0, 0),
                    localScale: new BS.Vector3(1, 1, 1)
                }).Async();
                const bb = await mover.AddComponent(new BS.BanterBillboard({ smoothing: 1, enableXAxis: false, enableYAxis: true }));
                bb.enableXAxis = false;
                const panel = await obj.AddComponent(new BS.BanterUI(new BS.Vector2(650, 270), false));
                const clear = { backgroundColor: 'rgba(0,0,0,0)' };
                const rootEl = P.rootEl = panel.CreateVisualElement();
                await rootEl.Async();
                rootEl.SetStyles({
                    backgroundColor: 'rgba(15, 18, 26, 0.94)', display: 'flex', flexDirection: 'column',
                    alignItems: 'center', justifyContent: 'space-between',
                    paddingTop: '14px', paddingBottom: '14px', paddingLeft: '18px', paddingRight: '18px',
                    borderRadius: '16px', borderWidth: '3px', borderColor: 'rgba(80, 95, 125, 0.85)',
                    width: '100%', height: '100%'
                });
                if (rootEl.parent && rootEl.parent.SetStyles) rootEl.parent.SetStyles(clear);
                const row = async (extra) => {
                    const r = panel.CreateVisualElement(rootEl);
                    await r.Async();
                    r.SetStyles({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', ...clear, ...extra });
                    return r;
                };
                const label = async (parent, text, styles) => {
                    const l = panel.CreateLabel(undefined, parent);
                    await l.Async();
                    l.text = text;
                    l.SetStyles({ ...clear, ...styles });
                    return l;
                };
                const button = async (parent, text, styles, onClick) => {
                    const b = panel.CreateButton(parent);
                    await b.Async();
                    if (b.parent && b.parent.SetStyles) b.parent.SetStyles({ ...clear, backgroundImage: 'none' });
                    b.text = text;
                    b.SetStyles({ color: 'white', fontWeight: 'bold', borderRadius: '8px', borderWidth: '0px', backgroundImage: 'none', ...styles });
                    b.OnClick(() => { try { onClick(); } catch (e) { console.error(opts.title + ": button error", e); } });
                    return b;
                };

                const header = await row({ marginBottom: '4px' });
                await label(header, opts.title.toUpperCase(), { color: '#f0f0f0', fontSize: '26px', fontWeight: 'bold', marginRight: '10px' });
                const status = await label(header, '', { color: '#ffcc00', fontSize: '24px', fontWeight: 'bold', textAlign: 'center', flexGrow: '1' });
                // The (i) button at the end of the header.
                const gameInfo = await loadGameInfo();
                if (gameInfo) {
                    try {
                        const b = config.boardScale;
                        const rootScale = Math.abs(Array.isArray(b) ? b[0] : (b && b.x)) || 1;
                        await gameInfo.attach({
                            panel, root: rootEl, header, anchor: obj,
                            anchorScale: base * mul[0] * rootScale,
                            mount: { parent: opts.root(), position: P.place, parentScale: rootScale },
                            game: opts.title, guideUrl: GUIDE_URL
                        });
                    } catch (e) { console.log(opts.title + ': could not add the info button: ' + (e && e.message || e)); }
                }

                const seatsRow = await row({ marginTop: '6px', marginBottom: '6px' });
                const seatBtns = {};
                for (const side of opts.sides) {
                    seatBtns[side.id] = await button(seatsRow, '', {
                        backgroundColor: side.bg, color: side.fg, fontSize: '20px',
                        paddingTop: '10px', paddingBottom: '10px', paddingLeft: '10px', paddingRight: '10px',
                        borderWidth: '2px', borderColor: '#666666', flexGrow: '1', flexBasis: '0', marginLeft: '6px', marginRight: '6px'
                    }, () => clickSeat(side.id));
                }

                const actions = await row({});
                const small = { fontSize: '18px', paddingTop: '8px', paddingBottom: '8px', paddingLeft: '18px', paddingRight: '18px', marginRight: '10px' };
                await button(actions, "RESET", { backgroundColor: '#c62828', ...small }, clickReset);
                for (const extra of (opts.buttons || [])) await button(actions, extra.text, { backgroundColor: extra.color || '#1565c0', ...small }, extra.onClick);
                const aiBtn = opts.ai ? await button(actions, "VS AI", { backgroundColor: '#6a1b9a', ...small }, clickAI) : null;
                const mute = await button(actions, sounds.muted ? "UNMUTE" : "MUTE", { backgroundColor: '#37474f', ...small }, () => {
                    sounds.muted = !sounds.muted;
                    try { localStorage.setItem(MUTE_KEY, sounds.muted ? '1' : '0'); } catch (e) { }
                    update();
                });
                const noticeLabel = await label(actions, '', { color: '#ff7043', fontSize: '16px', textAlign: 'right', flexGrow: '1' });

                P.ui = { obj, status, seatBtns, mute, ai: aiBtn, notice: noticeLabel };
                update();
                // The panel works without its bar, so a bar that fails is tried again on its own (a few times, while
                // this panel is still up) rather than failing the panel.
                const addBar = async tries => {
                    try {
                        const bar = await addMoveBar({ title: opts.title, mover, place: P.place, scale: mul.map(n => base * n), panelHeight: 270 });
                        if (!P.ui || P.ui.obj !== obj) { bar.remove(); return; } // the panel was deleted meanwhile
                        P.bar = bar;
                    } catch (e) {
                        console.warn(opts.title + ": could not add the bar that moves the panel", e);
                        if (tries > 1) setTimeout(() => { if (P.ui && P.ui.obj === obj && !P.bar) addBar(tries - 1); }, 10000);
                    }
                };
                await addBar(3);
            })().catch(e => console.warn(opts.title + ": could not build the panel", e)).finally(() => {
                P.building = null;
            });
            return P.building;
        }

        // Deletes an object and everything in it. The SDK's page takes only the object itself off its list and
        // keeps all its children, so without this the list would grow with every rebuild.
        function destroyTree(obj) {
            try {
                const inside = new Map(); // each object's children
                for (const o of Object.values(obj.scene.objects)) {
                    const id = String(o.parent);
                    if (inside.has(id)) inside.get(id).push(o);
                    else inside.set(id, [o]);
                }
                const forget = parent => {
                    const id = String(parent.unityId);
                    const children = parent.unityId ? inside.get(id) : null;
                    if (!children) return;
                    inside.delete(id);
                    for (const o of children) {
                        forget(o);
                        o.Destroy(true); // off the page's list only: Unity deletes it along with obj
                    }
                };
                forget(obj);
            } catch (e) { console.warn("Could not clear a deleted object's children", e); }
            obj.Destroy();
        }

        // --- Deleting the board when far away ---
        // Builds the board and the panel, and draws the game as it is now.
        async function showGame() {
            try {
                await opts.buildBoard();
                state.shown = true;
                P.culled = false;
                await opts.redraw();
                await build();
                // (a panel that failed to build counts as a failed build: deleted and tried again)
                if (!config.hideUI && !P.ui) throw new Error("the panel wasn't built");
            } catch (e) {
                retryAt = steadyNow() + 10000;
                await deleteGame(); // whatever was built of it
                throw e;
            }
            update();
        }
        // Deletes them. Nothing is drawn any more from the moment `state.shown` is false; what is already
        // being drawn or built finishes first, so no piece is left behind without its board.
        async function deleteGame() {
            state.shown = false;
            P.culled = true;
            await Promise.race([Promise.allSettled([P.building, opts.drawn()]), new Promise(r => setTimeout(r, 8000))]);
            const rootEl = P.rootEl;
            if (P.bar) P.bar.remove();
            P.ui = P.rootEl = P.bar = null;
            // The panel's elements go before its object: deleting only the object leaves them all in the
            // page's list of elements, which would grow with every rebuild.
            if (rootEl) {
                try { rootEl.Destroy(); } catch (e) { console.warn(opts.title + ": could not delete the panel", e); }
                await new Promise(r => setTimeout(r, 60));
            }
            const root = opts.root();
            opts.clearBoard();
            if (root) destroyTree(root);
        }
        function distance() {
            const head = headTracker();
            const p = head.markerPos || head.posePos;
            const c = opts.centre;
            return p && c ? Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z) : null; // null: not known yet
        }
        let changing = false; // one change at a time: a player may turn round while the board is being built
        let retryAt = 0;
        async function checkDistance() {
            const d = distance();
            if (changing || d === null || steadyNow() < retryAt) return;
            // Deleted past cullDistance, built again a metre inside it, so it doesn't flicker at the edge.
            const off = P.culled ? d > config.cullDistance - 1 : d > config.cullDistance;
            if (off === P.culled) return;
            changing = true;
            try { await (off ? deleteGame() : showGame()); }
            catch (e) { console.warn(opts.title + ": could not build or delete the board", e); }
            finally { changing = false; }
        }
        // Shows the game for the first time, unless the player is far from it. Their position can take a
        // moment to arrive; if it doesn't, the game is shown anyway.
        async function start() {
            if (config.cullDistance > 0) {
                for (let i = 0; i < 20 && distance() === null; i++) await new Promise(r => setTimeout(r, 250));
                setInterval(checkDistance, 1000);
                if (distance() > config.cullDistance) return;
            }
            changing = true;
            try { await showGame(); }
            catch (e) {
                console.error(opts.title + ": could not build the board", e);
                if (!(config.cullDistance > 0)) setTimeout(() => showGame().catch(err => console.error(opts.title + ": could not build the board", err)), 10000);
            } finally { changing = false; }
        }

        // --- Start ---
        setInterval(update, 10000); // so idle and departed players show up
        if (opts.ai) setInterval(checkAI, 2000); // a driver who left is replaced; a lost AI move is retried
        scene.On("user-joined", () => update());
        // Frees the seats of a player who leaves. Only one player still here (the lowest uid) writes it.
        scene.On("user-left", e => {
            const u = e && e.detail;
            const left = u && (u.uid ?? (u.user && u.user.uid));
            const m = me();
            if (!left || !m || m.uid === String(left)) return;
            const held = opts.sides.filter(s => P.seats[s.id] && String(P.seats[s.id].uid) === String(left));
            if (held.length === 0) return update();
            const others = Object.keys(scene.users || {}).map(String).filter(x => x !== String(left));
            if (!others.includes(m.uid)) others.push(m.uid);
            if (others.sort()[0] !== m.uid) return update();
            const seats = { ...P.seats };
            for (const s of held) seats[s.id] = null;
            writeSeats(seats);
        });

        // Once the internet time is known (or known to be missing), idle seats are worked out with it: show that.
        NET_TIME.ready.then(() => update());
        NET_TIME.onChange(() => update()); // also when it is lost or found again later
        const api = { start, stamp, load, idleIn, mayMove, couldMove, notice, update, clickSeat, clickReset, clickAI };
        // For debugging from the browser console: window.__gamePanels[key].debug()
        (window.__gamePanels = window.__gamePanels || {})[opts.key] = {
            ...api,
            debug: () => ({ culled: P.culled, seats: P.seats, aiDriver: opts.ai ? aiDriver() : null, lastActionTime: P.lastActionTime, turn: opts.turn(),
                ui: P.ui && { status: P.ui.status.text, notice: P.ui.notice.text, seats: Object.fromEntries(Object.entries(P.ui.seatBtns).map(([k, b]) => [k, b.text])) } })
        };
        return api;
    }

    // --- Main Initializer ---
    let initialized = false;
    const initGame = async () => {
        if (initialized) return;
        initialized = true;
        console.log("TicTacToe: Initializing Game...");

        // Convert config arrays to BS.Vector3 now that BS is available
        config.boardPosition = new BS.Vector3(...config.boardPosition);
        config.boardRotation = new BS.Vector3(...config.boardRotation);
        config.boardScale = new BS.Vector3(...config.boardScale);

        await setupScene();
    };

    // --- Check for BS availability ---
    if (window.BS) {
        initGame();
    } else {
        window.addEventListener("unity-loaded", initGame);
        window.addEventListener("bs-loaded", initGame);
    }

})();