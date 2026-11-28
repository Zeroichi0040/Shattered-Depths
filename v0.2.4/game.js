/* =========================================================================
   Shattered Depths — game.js
   v0.2.4 — independent AP initiative
   ========================================================================= */

/* ------------------------------ Constants ------------------------------ */
const DUNGEON_WIDTH  = 10;
const DUNGEON_HEIGHT = 10;

const PLAYER_AP_RATE = 1.0;
const RAT_AP_RATE    = 1.0;

const RAT_SPAWN_COUNT = 2;   // Number of rats to spawn per floor. Tunable.

const PLAYER_MAX_HP  = 10;
const RAT_MAX_HP     = 3;

const PLAYER_ATTACK  = 1;
const RAT_ATTACK     = 1;

const AI_ACTION_DELAY_MS = 50;  // Presentation delay only; initiative does not advance during it.

/* -------------------------- Internal constants ------------------------- */
const CELL_SIZE     = 48;   // 3x the 16px sprites
const WALL          = 1;
const FLOOR         = 0;
const BSP_MIN_LEAF  = 3;
const BSP_MAX_DEPTH = 4;

const DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]];

/* ------------------------------- State --------------------------------- */
const game = {
  runId: 0,
  active: false,
  over: false,
  awaitingInput: false,
  grid: null,
  player: null,
  enemies: [],
  readyActor: null,
};

/* ------------------------------- DOM ----------------------------------- */
const el = {
  screenMenu:      document.getElementById('screen-menu'),
  screenPlay:      document.getElementById('screen-play'),
  screenChangelog: document.getElementById('screen-changelog'),
  grid:            document.getElementById('grid'),
  debug:           document.getElementById('debug'),
  playerHp:        document.getElementById('player-hp'),
  toast:           document.getElementById('toast'),
  modal:           document.getElementById('modal'),
  overlay:         document.getElementById('overlay'),
  overlayText:     document.getElementById('overlay-text'),
};

/* =========================================================================
   Utility
   ========================================================================= */
function randInt(n) { return Math.floor(Math.random() * n); }
function inBounds(x, y) {
  return x >= 0 && y >= 0 && x < DUNGEON_WIDTH && y < DUNGEON_HEIGHT;
}
function manhattan(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }

function enemyAt(x, y) {
  return game.enemies.find(e => e.hp > 0 && e.x === x && e.y === y) || null;
}

/* =========================================================================
   Dungeon generation (BSP)
   ========================================================================= */
function generateDungeon() {
  const grid = [];
  for (let y = 0; y < DUNGEON_HEIGHT; y++) {
    grid.push(new Array(DUNGEON_WIDTH).fill(WALL));
  }

  // Interior region — the outer ring stays solid wall.
  const root = { x: 1, y: 1, w: DUNGEON_WIDTH - 2, h: DUNGEON_HEIGHT - 2 };
  const leaves = splitRegion(root, 0);

  const rooms = leaves.map(leaf => carveRoom(grid, leaf));

  // Connect rooms in BSP order with L-shaped corridors (guarantees connectivity).
  for (let i = 1; i < rooms.length; i++) {
    carveCorridor(grid, roomCenter(rooms[i - 1]), roomCenter(rooms[i]));
  }

  return grid;
}

function splitRegion(region, depth) {
  const canSplitH = region.w >= BSP_MIN_LEAF * 2;
  const canSplitV = region.h >= BSP_MIN_LEAF * 2;

  if (depth >= BSP_MAX_DEPTH || (!canSplitH && !canSplitV)) return [region];

  let splitHorizontally;
  if (canSplitH && canSplitV) splitHorizontally = Math.random() < 0.5;
  else splitHorizontally = canSplitH;

  if (splitHorizontally) {
    const cut = BSP_MIN_LEAF + randInt(region.w - BSP_MIN_LEAF * 2 + 1);
    return [
      ...splitRegion({ x: region.x, y: region.y, w: cut, h: region.h }, depth + 1),
      ...splitRegion({ x: region.x + cut, y: region.y, w: region.w - cut, h: region.h }, depth + 1),
    ];
  } else {
    const cut = BSP_MIN_LEAF + randInt(region.h - BSP_MIN_LEAF * 2 + 1);
    return [
      ...splitRegion({ x: region.x, y: region.y, w: region.w, h: cut }, depth + 1),
      ...splitRegion({ x: region.x, y: region.y + cut, w: region.w, h: region.h - cut }, depth + 1),
    ];
  }
}

function carveRoom(grid, leaf) {
  const x = leaf.x + 1;
  const y = leaf.y + 1;
  const w = Math.max(1, leaf.w - 2);
  const h = Math.max(1, leaf.h - 2);

  for (let j = y; j < y + h; j++) {
    for (let i = x; i < x + w; i++) {
      if (inBounds(i, j)) grid[j][i] = FLOOR;
    }
  }
  return { x, y, w, h };
}

function roomCenter(room) {
  return {
    x: room.x + Math.floor((room.w - 1) / 2),
    y: room.y + Math.floor((room.h - 1) / 2),
  };
}

function carveCorridor(grid, a, b) {
  let x = a.x, y = a.y;

  const horizontalFirst = Math.random() < 0.5;
  const stepX = () => {
    while (x !== b.x) {
      x += Math.sign(b.x - x);
      if (inBounds(x, y)) grid[y][x] = FLOOR;
    }
  };
  const stepY = () => {
    while (y !== b.y) {
      y += Math.sign(b.y - y);
      if (inBounds(x, y)) grid[y][x] = FLOOR;
    }
  };

  if (horizontalFirst) { stepX(); stepY(); } else { stepY(); stepX(); }

  if (inBounds(a.x, a.y)) grid[a.y][a.x] = FLOOR;
  if (inBounds(b.x, b.y)) grid[b.y][b.x] = FLOOR;
}

/* =========================================================================
   Actors
   ========================================================================= */
function makePlayer(x, y) {
  return {
    isPlayer: true,
    label: 'P',
    tieOrder: 0,            // player wins simultaneous readiness ties
    x, y,
    hp: PLAYER_MAX_HP,
    maxHp: PLAYER_MAX_HP,
    apRate: PLAYER_AP_RATE,
    currentAp: 0,
  };
}

function makeRat(x, y, tieOrder) {
  return {
    isPlayer: false,
    label: 'E' + (tieOrder + 1),   // E1, E2, E3 ... by spawn order
    tieOrder,                       // spawn order among enemies
    x, y,
    hp: RAT_MAX_HP,
    maxHp: RAT_MAX_HP,
    apRate: RAT_AP_RATE,
    currentAp: 0,
  };
}

/* =========================================================================
   Initiative flow
   ========================================================================= */
function advance() {
  if (!game.active || game.over || game.readyActor) return;

  checkGameEnd();
  if (game.over) {
    render();
    return;
  }

  // Jump virtual time directly to the next readiness event. No global rounds.
  const actor = selectReadyActor([game.player, ...game.enemies]);
  game.readyActor = actor;
  game.awaitingInput = actor.isPlayer;
  render();

  if (actor.isPlayer) {
    scheduleHeldMove();
    return; // Freeze every gauge until the player commits an action.
  }

  // The delay is visual only. A stale callback cannot advance a new run.
  const runId = game.runId;
  setTimeout(() => {
    if (runId !== game.runId || !game.active || game.over ||
        game.readyActor !== actor) return;
    if (actor.hp > 0) {
      ratAction(actor);
      spendAction(actor);
    }
    game.readyActor = null;
    checkGameEnd();
    render();
    advance();
  }, AI_ACTION_DELAY_MS);
}

/* ---------------------------- Player action ---------------------------- */
function playerAction(kind, dx, dy) {
  if (!game.active || game.over || !game.awaitingInput ||
      game.readyActor !== game.player) return;

  game.awaitingInput = false;
  clearHoldTimeout();

  if (kind === 'move') playerMove(dx, dy);
  // 'wait' and blocked movement still consume one full gauge.

  spendAction(game.player);
  game.readyActor = null;
  checkGameEnd();
  render();
  advance();
}

function playerMove(dx, dy) {
  const p = game.player;
  const nx = p.x + dx;
  const ny = p.y + dy;

  // Bumping into a wall or the edge still costs the action.
  if (!inBounds(nx, ny)) return;
  if (game.grid[ny][nx] === WALL) return;

  const target = enemyAt(nx, ny);
  if (target) {
    target.hp -= PLAYER_ATTACK;
    if (target.hp <= 0) {
      target.hp = 0;
      game.enemies = game.enemies.filter(e => e !== target);
    }
    return;
  }

  p.x = nx;
  p.y = ny;
}

/* ------------------------------ Rat AI --------------------------------- */
function ratAction(rat) {
  const p = game.player;

  // 1. Adjacent orthogonally? Attack.
  if (manhattan(rat, p) === 1) {
    p.hp -= RAT_ATTACK;
    return;
  }

  // 2. Step one tile along the shortest orthogonal path.
  const dist = computeDistances(p.x, p.y);

  let best = Infinity;
  let options = [];

  for (const [dx, dy] of DIRS) {
    const nx = rat.x + dx;
    const ny = rat.y + dy;

    if (!inBounds(nx, ny)) continue;
    if (game.grid[ny][nx] === WALL) continue;
    if (nx === p.x && ny === p.y) continue;   // occupied by the player
    if (enemyAt(nx, ny)) continue;            // occupied by another enemy

    const d = dist[ny][nx];
    if (d === Infinity) continue;

    if (d < best) {
      best = d;
      options = [{ x: nx, y: ny }];
    } else if (d === best) {
      options.push({ x: nx, y: ny });
    }
  }

  if (options.length > 0) {
    const step = options[randInt(options.length)]; // random among equally short paths
    rat.x = step.x;
    rat.y = step.y;
    return;
  }

  // 3. No path — wander to any valid adjacent tile.
  const wander = [];
  for (const [dx, dy] of DIRS) {
    const nx = rat.x + dx;
    const ny = rat.y + dy;

    if (!inBounds(nx, ny)) continue;
    if (game.grid[ny][nx] === WALL) continue;
    if (nx === p.x && ny === p.y) continue;
    if (enemyAt(nx, ny)) continue;

    wander.push({ x: nx, y: ny });
  }

  if (wander.length > 0) {
    const step = wander[randInt(wander.length)];
    rat.x = step.x;
    rat.y = step.y;
  }
  // else: wait (no valid move).
}

function computeDistances(sx, sy) {
  const dist = [];
  for (let y = 0; y < DUNGEON_HEIGHT; y++) {
    dist.push(new Array(DUNGEON_WIDTH).fill(Infinity));
  }

  const queue = [[sx, sy]];
  dist[sy][sx] = 0;

  while (queue.length > 0) {
    const [x, y] = queue.shift();
    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (!inBounds(nx, ny)) continue;
      if (game.grid[ny][nx] === WALL) continue;
      if (dist[ny][nx] !== Infinity) continue;
      dist[ny][nx] = dist[y][x] + 1;
      queue.push([nx, ny]);
    }
  }

  return dist;
}

/* =========================================================================
   Win / lose
   ========================================================================= */
function checkGameEnd() {
  if (game.over) return;

  if (game.player.hp <= 0) {
    game.player.hp = 0;
    game.over = true;
    game.awaitingInput = false;
    clearHoldTimeout();
    showOverlay('You died. Press R to restart.');
    return;
  }

  if (game.enemies.length === 0) {
    game.over = true;
    game.awaitingInput = false;
    clearHoldTimeout();
    showOverlay('Cleared. Press R to restart.');
  }
}

function showOverlay(text) {
  el.overlayText.textContent = text;
  el.overlay.classList.remove('hidden');
}

function hideOverlay() {
  el.overlay.classList.add('hidden');
}

/* =========================================================================
   Rendering
   ========================================================================= */
function render() {
  if (!game.player) return;
  renderGrid();
  renderSidebar();
  renderDebug();
}

/* The board is built once per run, because tiles never change. Each render
   then only redraws the entity layer (player, rats) on top of it. */
const board = { grid: null, cells: [] };

const EMOJI_FALLBACK = { player: '👤', rat: '🐀' };

function buildBoard() {
  el.grid.innerHTML = '';
  el.grid.style.gridTemplateColumns = `repeat(${DUNGEON_WIDTH}, ${CELL_SIZE}px)`;
  el.grid.style.gridTemplateRows    = `repeat(${DUNGEON_HEIGHT}, ${CELL_SIZE}px)`;

  board.cells = [];
  for (let y = 0; y < DUNGEON_HEIGHT; y++) {
    const row = [];
    for (let x = 0; x < DUNGEON_WIDTH; x++) {
      const isWall = game.grid[y][x] === WALL;

      const cell = document.createElement('div');
      cell.className = isWall ? 'cell wall' : 'cell';

      // If a tile is missing, the CSS background colors still apply.
      const url = Assets.tileURL(isWall ? 'wall' : 'floor', x, y);
      if (url) cell.style.backgroundImage = `url(${url})`;

      el.grid.appendChild(cell);
      row.push(cell);
    }
    board.cells.push(row);
  }
  board.grid = game.grid;
}

function renderGrid() {
  if (board.grid !== game.grid) buildBoard();

  const p = game.player;

  for (let y = 0; y < DUNGEON_HEIGHT; y++) {
    for (let x = 0; x < DUNGEON_WIDTH; x++) {
      if (game.grid[y][x] === WALL) continue;

      const cell = board.cells[y][x];
      let sprite = null;

      if (p.hp > 0 && p.x === x && p.y === y) {
        sprite = makeSprite('player', null);
      } else {
        const enemy = enemyAt(x, y);
        if (enemy) sprite = makeSprite('rat', enemy);
      }

      if (sprite) cell.replaceChildren(sprite);
      else if (cell.firstChild) cell.replaceChildren();
    }
  }
}

function makeSprite(role, enemy) {
  const wrap = document.createElement('div');
  wrap.className = 'entity';

  const url = Assets.spriteURL(role, 0);
  if (url) {
    const img = document.createElement('img');
    img.className = 'sprite-img';
    img.src = url;
    img.alt = '';
    img.draggable = false;
    wrap.appendChild(img);
  } else {
    // Sprite missing: fall back to the old emoji so the game stays playable.
    const emoji = document.createElement('span');
    emoji.className = 'sprite';
    emoji.textContent = EMOJI_FALLBACK[role] || '?';
    wrap.appendChild(emoji);
  }

  if (enemy) {
    const bar = document.createElement('div');
    bar.className = 'hp-bar';

    const fill = document.createElement('div');
    fill.className = 'hp-fill';
    fill.style.width = Math.max(0, (enemy.hp / enemy.maxHp) * 100) + '%';

    bar.appendChild(fill);
    wrap.appendChild(bar);

    const gauge = document.createElement('div');
    gauge.className = 'ap-bar';
    gauge.setAttribute('role', 'progressbar');
    gauge.setAttribute('aria-label', enemy.label + ' action gauge');
    gauge.setAttribute('aria-valuenow', String(apPercent(enemy)));
    gauge.setAttribute('aria-valuemin', '0');
    gauge.setAttribute('aria-valuemax', '100');
    const apFill = document.createElement('div');
    apFill.className = 'ap-fill';
    apFill.style.width = (enemy.currentAp * 100) + '%';
    gauge.appendChild(apFill);
    wrap.appendChild(gauge);
  }

  return wrap;
}

function apPercent(actor) {
  // Do not display 100% until the actor is actually ready.
  return Math.floor(actor.currentAp * 100);
}

function renderSidebar() {
  const p = game.player;
  el.playerHp.textContent = `HP: ${Math.max(0, p.hp)} / ${p.maxHp}`;
  document.getElementById('player-ap').value = p.currentAp * 100;
  document.getElementById('player-ap-text').textContent = `AP: ${apPercent(p)}%`;
}

function renderDebug() {
  const actors = [game.player, ...game.enemies].filter(a => a.hp > 0);
  const parts = actors.map(a => `${a.label}: ${apPercent(a)}%`);
  const status = game.over ? 'Encounter ended' :
    game.readyActor ? `Acting: ${game.readyActor.label}` : 'Advancing initiative';
  el.debug.textContent = parts.join(' | ') + '\n' + status;
}

/* =========================================================================
   Screens / menu
   ========================================================================= */
function showScreen(name) {
  el.screenMenu.classList.toggle('hidden', name !== 'menu');
  el.screenPlay.classList.toggle('hidden', name !== 'play');
  el.screenChangelog.classList.toggle('hidden', name !== 'changelog');
}

/* ---------------------------- Changelog -------------------------------- */
function renderChangelog() {
  const list = document.getElementById('changelog-list');
  list.innerHTML = '';

  for (const entry of CHANGELOG) {
    const article = document.createElement('article');
    article.className = 'changelog-entry';

    // ---- header row: version / date / title / + toggle ----
    const header = document.createElement('div');
    header.className = 'changelog-header';

    const heading = document.createElement('div');
    heading.className = 'changelog-heading';

    const version = document.createElement('span');
    version.className = 'changelog-version';
    version.textContent = `v${entry.version}`;
    heading.appendChild(version);

    const date = document.createElement('span');
    date.className = 'changelog-date';
    date.textContent = entry.date;
    heading.appendChild(date);

    const title = document.createElement('span');
    title.className = 'changelog-title';
    title.textContent = entry.title;
    heading.appendChild(title);

    header.appendChild(heading);

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'changelog-toggle';
    toggle.textContent = '+';
    toggle.setAttribute('aria-label', 'Toggle details');
    toggle.setAttribute('aria-expanded', 'false');
    header.appendChild(toggle);

    article.appendChild(header);

    // ---- summary (always visible) ----
    const summary = document.createElement('ul');
    summary.className = 'changelog-summary';

    for (const item of entry.summary) {
      const li = document.createElement('li');

      const tag = document.createElement('span');
      tag.className = 'tag';
      tag.textContent = item.tag;
      li.appendChild(tag);

      const text = document.createElement('span');
      text.textContent = item.text;
      li.appendChild(text);

      summary.appendChild(li);
    }
    article.appendChild(summary);

    // ---- details panel (hidden until "+") ----
    // Contains: technical overview, then (if present) design notes.
    const panel = document.createElement('div');
    panel.className = 'changelog-details hidden';

    // --- section 1: technical overview ---
    const techHeading = document.createElement('div');
    techHeading.className = 'changelog-details-heading';
    techHeading.textContent = 'More technical information';
    panel.appendChild(techHeading);

    const techList = document.createElement('ul');
    for (const line of entry.tech) {
      const li = document.createElement('li');
      li.textContent = line;
      techList.appendChild(li);
    }
    panel.appendChild(techList);

    // --- section 2: design notes (optional) ---
    if (Array.isArray(entry.dev) && entry.dev.length > 0) {
      const divider = document.createElement('div');
      divider.className = 'changelog-design-divider';
      divider.textContent = 'Design notes';
      panel.appendChild(divider);

      const dev = document.createElement('div');
      dev.className = 'changelog-dev';

      let openList = null;
      for (const item of entry.dev) {
        if (typeof item === 'string') {
          if (!openList) {
            openList = document.createElement('ul');
            dev.appendChild(openList);
          }
          const li = document.createElement('li');
          li.textContent = item;
          openList.appendChild(li);
        } else {
          openList = null;

          const h = document.createElement('div');
          h.className = 'changelog-dev-heading';
          h.textContent = item.heading;
          dev.appendChild(h);

          const ul = document.createElement('ul');
          for (const line of item.items) {
            const li = document.createElement('li');
            li.textContent = line;
            ul.appendChild(li);
          }
          dev.appendChild(ul);
        }
      }

      panel.appendChild(dev);
    }

    article.appendChild(panel);

    // ---- "+" toggle behaviour ----
    toggle.addEventListener('click', () => {
      const nowHidden = panel.classList.toggle('hidden');
      toggle.textContent = nowHidden ? '+' : '−';
      toggle.setAttribute('aria-expanded', String(!nowHidden));
    });

    list.appendChild(article);
  }
}

let toastTimeout = null;
function showToast(message) {
  el.toast.textContent = message;
  el.toast.classList.remove('show');
  void el.toast.offsetWidth;   // force reflow so the animation restarts
  el.toast.classList.add('show');

  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => el.toast.classList.remove('show'), 1300);
}

/* =========================================================================
   New run
   ========================================================================= */
function startNewRun() {
  game.runId++;
  game.active = true;
  game.over = false;
  game.awaitingInput = false;
  game.readyActor = null;

  heldKeys.clear();
  clearHoldTimeout();

  game.grid = generateDungeon();

  // Gather floor tiles.
  const floors = [];
  for (let y = 0; y < DUNGEON_HEIGHT; y++) {
    for (let x = 0; x < DUNGEON_WIDTH; x++) {
      if (game.grid[y][x] === FLOOR) floors.push({ x, y });
    }
  }

  // Player spawn.
  const playerSpot = floors[randInt(floors.length)];
  game.player = makePlayer(playerSpot.x, playerSpot.y);

  // Prefer floor tiles at least 4 Manhattan steps from the player so no rat
  // attacks immediately. Relax to "not on the player" if the dungeon is tight.
  let pool = floors.filter(t => manhattan(t, playerSpot) >= 4);
  if (pool.length < RAT_SPAWN_COUNT) {
    pool = floors.filter(t => !(t.x === playerSpot.x && t.y === playerSpot.y));
  }

  // Pick RAT_SPAWN_COUNT distinct tiles. If the map can't fit that many,
  // spawn as many as we can.
  const ratSpots = [];
  while (ratSpots.length < RAT_SPAWN_COUNT && pool.length > 0) {
    const idx = randInt(pool.length);
    ratSpots.push(pool[idx]);
    pool.splice(idx, 1);
  }

  game.enemies = ratSpots.map((spot, i) => makeRat(spot.x, spot.y, i));

  hideOverlay();
  el.grid.innerHTML = '';
  board.grid = null;          // force the board to be rebuilt
  render();
  advance();
}

/* =========================================================================
   Input — hold-to-move
   ========================================================================= */
const MOVE_KEYS = { w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
const HOLD_REPEAT_MS = 110;   // pause between auto-steps while a key is held

const heldKeys = new Set();   // insertion order = press order
let holdTimeout = null;

function clearHoldTimeout() {
  if (holdTimeout !== null) { clearTimeout(holdTimeout); holdTimeout = null; }
}

function firstHeldMove() {
  for (const k of heldKeys) {
    const d = MOVE_KEYS[k];
    if (d) return d;
  }
  return null;
}

/* Called whenever the player's turn becomes available. If a movement key is
   still held, one auto-step fires after HOLD_REPEAT_MS. advance() calls this
   each time the player's turn comes back, so holding a key walks
   continuously at turn speed. */
function scheduleHeldMove() {
  clearHoldTimeout();
  if (!game.active || game.over || heldKeys.size === 0) return;
  holdTimeout = setTimeout(() => {
    holdTimeout = null;
    if (!game.active || game.over || !game.awaitingInput) return;
    const d = firstHeldMove();
    if (d) playerAction('move', d[0], d[1]);
  }, HOLD_REPEAT_MS);
}

document.addEventListener('keydown', (e) => {
  if (el.screenPlay.classList.contains('hidden')) return;

  const key = e.key.toLowerCase();

  // WASD: track the key as held; a fresh press acts immediately.
  if (key in MOVE_KEYS) {
    e.preventDefault();
    const wasHeld = heldKeys.has(key);
    if (e.repeat && !wasHeld) return;   // ignore OS repeats for untracked keys
    heldKeys.add(key);
    if (!wasHeld && !game.over && game.awaitingInput) {
      const [dx, dy] = MOVE_KEYS[key];
      playerAction('move', dx, dy);
    }
    return;
  }

  // Restart after death / clear.
  if (e.key === 'r' || e.key === 'R') {
    if (game.over) {
      e.preventDefault();
      startNewRun();
    }
    return;
  }

  if (game.over || !game.awaitingInput || e.repeat) return;

  if (e.key === ' ') {
    playerAction('wait');
    e.preventDefault();
  }
});

document.addEventListener('keyup', (e) => {
  const key = e.key.toLowerCase();
  if (!(key in MOVE_KEYS)) return;
  heldKeys.delete(key);
  if (heldKeys.size === 0) clearHoldTimeout();
});

// Losing focus mid-hold never fires keyup — drop the keys so the player
// does not keep walking on its own.
window.addEventListener('blur', () => {
  heldKeys.clear();
  clearHoldTimeout();
});

/* =========================================================================
   Wiring
   ========================================================================= */
document.querySelectorAll('.menu-item[data-action]').forEach(btn => {
  btn.addEventListener('click', () => {
    const action = btn.dataset.action;

    if (action === 'play') {
      showScreen('play');
      startNewRun();
    } else if (action === 'changelogs') {
      showScreen('changelog');
      renderChangelog();
    } else if (action === 'quit') {
      el.modal.classList.remove('hidden');
    } else {
      showToast('Coming soon');
    }
  });
});

document.getElementById('modal-close').addEventListener('click', () => {
  el.modal.classList.add('hidden');
});

document.getElementById('menu-btn').addEventListener('click', () => {
  game.active = false;
  game.awaitingInput = false;
  game.readyActor = null;
  heldKeys.clear();
  clearHoldTimeout();
  showScreen('menu');
});

document.getElementById('changelog-back').addEventListener('click', () => {
  showScreen('menu');
});

/* ------------------------------ Boot ----------------------------------- */

/* The sidebar portrait uses the player sprite too (emoji if it is missing). */
function applyPortrait() {
  const slot = document.getElementById('player-portrait');
  const url = Assets.spriteURL('player', 0);
  if (!slot || !url) return;

  const img = document.createElement('img');
  img.src = url;
  img.alt = '';
  slot.textContent = '';
  slot.appendChild(img);
}

const assetProblems = Assets.init();
if (assetProblems.length) console.warn('assets.js problems:\n' + assetProblems.join('\n'));
applyPortrait();
showScreen('menu');