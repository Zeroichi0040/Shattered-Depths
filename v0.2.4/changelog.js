/* =========================================================================
   Shattered Depths — changelog.js
   v0.2.4

   HOW TO ADD A NEW ENTRY
   ----------------------
   Push a new object to the TOP of CHANGELOG (newest first). Each entry
   has two visible tiers:

     summary — always visible. What changed, for a player.
     panel   — hidden behind the "+" toggle in the entry header. Contains
               two sections separated by a horizontal divider:
                 1. More technical information  (the `tech` array)
                 2. Design notes                (the `dev` array, optional)
               When there is no `dev` data, the divider and the "Design
               notes" heading are not rendered at all.

   Each entry:

     {
       version: '0.2.0',
       date:    'YYYY-MM-DD',
       title:   'Short release title',

       summary: [                          // consumer-facing, always visible
         { tag: 'New',    text: '...' },
         { tag: 'Change', text: '...' },
         { tag: 'Tweak',  text: '...' },
         { tag: 'Fix',    text: '...' },
         { tag: 'Removed',text: '...' },
       ],

       tech: [                             // short overview of what changed
         '...',
         '...',
       ],

       dev: [                              // design notes; omit for tiny entries
         { heading: 'Spawning', items: ['...', '...'] },
         // a plain string is also allowed and renders as a bullet
         'A loose bullet with no heading.',
       ],
     }

   WRITING GUIDELINES
   ------------------
   - Describe the DELTA only: what changed, why, and any gotcha.
   - `dev` adds to `tech`; never repeat the same fact in both.
   - Aim for 3-6 bullets per `dev` entry. If it needs more, it is reference
     material and belongs in the Encyclopedia, not the changelog.
   - Don't re-document unchanged behavior or the changelog itself.

   Suggested tag vocabulary: New, Change, Tweak, Fix, Removed, Improved.
   Keep each bullet short — one idea per line.
   ========================================================================= */

const CHANGELOG = [
  {
    version: '0.2.4',
    date: '2026-11-29',
    title: 'Independent AP gauges',
    summary: [
      { tag: 'Change', text: 'Actions now follow individual AP gauges instead of a fixed round schedule.' },
      { tag: 'New', text: 'Numerical AP and a live forecast of upcoming actions replace the fixed round schedule display.' },
      { tag: 'Fix', text: 'Clearing the last enemy ends the encounter immediately.' },
    ],
    tech: [
      'Initiative advances directly to the next full gauge using virtual time; it never depends on animation delay or frame rate.',
      'A full gauge is one action. The acting character resets to zero while other gauges retain their accumulated progress.',
      'Player input pauses all AP progression. The previous hold-to-move behavior is preserved.',
    ],
    dev: [
      { heading: 'Initiative rules', items: [
        'All actors start at zero. AP rates remain 1.0 by default, preserving the existing equal-speed pacing.',
        'Simultaneous readiness favors the player, then enemies in spawn order. Other ready actors retain their full gauge.',
        'Moves, bump attacks, blocked moves and waiting still consume one full gauge.',
        'The next eight actions are predicted by running the initiative formula on copies of the current actors. The forecast is not a locked schedule and is recalculated as actors act or die.',
        'No variable action costs or real-time input pressure were added; this is the baseline Black Souls-inspired initiative model.',
      ]},
    ],
  },
  {
    version: '0.2.3',
    date: '2026-10-30',
    title: 'Hold to move',
    summary: [
      { tag: 'New', text: 'Hold WASD keys to move continuously.' },
    ],
    tech: [
      'WASD inputs are tracked using a `heldKeys` set. Pressing a key still triggers an immediate step, preserving normal tap movement.',
      '`scheduleHeldMove()` runs during `advance()` when the player\'s turn becomes available, queuing another step after `HOLD_REPEAT_MS` (110ms) if the key remains held.',
      'Held inputs are cleared on key release, window blur, new runs, game end, menu return, and player actions to prevent stale or unintended movement.',
    ],
    dev: [
      {
        heading: 'Implementation Notes',
        items: [
          'Movement repeats are tied to the player\'s turn, preventing extra actions during enemy turns.',
          'Window blur clears held inputs because switching focus may prevent `keyup` events from firing.',
          'With two keys held, the first pressed wins; releasing it falls through to the other without a re-press.',
        ]},
    ],
  },
  {
    version: '0.2.2',
    date: '2026-10-30',
    title: 'Interface cleanup',
    summary: [
      { tag: 'Change',  text: 'The Back button on the changelog screen is now at the top of the page.' },
      { tag: 'Removed', text: 'The control hints under How to Play in the sidebar.' },
    ],
    tech: [
      'Control hints were removed because of clutter.',
    ],
  },
  {
    version: '0.2.1',
    date: '2026-10-24',
    title: 'Sprite redesign',
    summary: [
      { tag: 'Tweak', text: 'Rats have slimmer body.' },
      { tag: 'Tweak', text: 'Better player sprite.' },
      { tag: 'Tweak', text: 'Better stair tiles.' },
      { tag: 'New', text: 'Stair Up tile added'}
    ],
    tech: [
      'Redrawn the rat pixel grid with a shallower body, keeping the existing 16x16 size and color palette.',
      'Redrawn the player pixel grid with a more distinct head and body.',
      'Redrawn the stair tiles with a more defined shape and color contrast.',
      'Added a new "Stair Up" tile to the assets, allowing for upward movement in the dungeon.',
    ],
  },
  {
    version: '0.2.0',
    date: '2026-10-17',
    title: 'Pixel art',
    summary: [
      { tag: 'New',    text: 'Pixel-art sprites for the player and the rats, replacing the emoji.' },
      { tag: 'New',    text: 'A stone floor and brick walls, with small variations from tile to tile.' },
      { tag: 'Change', text: 'Board cells are a little bigger (40px to 48px) so the art reads clearly.' },
      { tag: 'Change', text: 'Rat health bars are now drawn over the top of the cell.' },
    ],
    tech: [
      'All art is drawn by code, no image files are used.',
      'Sprites are 16x16 character grids shown at 3x. Floor and wall tiles are painted procedurally from a fixed seed, so they look the same on every load.',
      'If a sprite fails to load, the game falls back to the old emoji.',
    ],
    dev: [
      { heading: 'Swapping art', items: [
        'ACTIVE_SPRITES in assets.js maps each role (player, rat, ...) to a sprite name, so trying a variant is a one-line change.',
      ]},
      { heading: 'Rendering', items: [
        'The board is now built once per run, and each render only redraws the player and rats on top. Rebuilding 100 image cells on every action would re-decode the tiles each time.',
      ]},
    ],
  },
  {
    version: '0.1.1',
    date: '2026-10-07',
    title: 'More rats',
    summary: [
      { tag: 'New',    text: 'You can now face more than one rat at a time.' },
      { tag: 'New',    text: 'Each changelog entry now has a design-notes section, tucked under its technical overview.' },
      { tag: 'Change', text: 'Each rat is named, so it is easy to tell them apart during a fight.' },
      { tag: 'Fix',    text: 'With several rats in play, they now take their turns in the order they appeared.' },
    ],
    tech: [
      'New constant RAT_SPAWN_COUNT (top of game.js) sets how many rats appear per floor. Default is 2.',
      'Rats are labeled E1, E2, ... by spawn order in the debug display and turn schedule.',
      'Same-speed rats now act in spawn order.',
    ],
    dev: [
      { heading: 'Spawning', items: [
        'Each rat gets its own floor tile, at least 4 Manhattan steps from the player, so none can attack on turn 1.',
        'If the map is too tight, that distance rule relaxes to "any tile but the player\'s". If it is still too tight, fewer rats spawn.',
      ]},
      { heading: 'Turn order fix', items: [
        'The slot formula places the first-processed actor last in the turn, so ties must be processed in the reverse of the order you want to see.',
        'Ties now process the player last and enemies in reverse spawn order, giving [You, Rat 1, Rat 2]. Before, two rats came out as [You, Rat 2, Rat 1].',
        'With one rat nothing changes, so the original turn-order test cases still pass.',
      ]},
      { heading: 'Unchanged', items: [
        'Mid-turn kills still skip the dead rat\'s remaining slots, and win / lose is still only checked at turn end.',
      ]},
    ],
  },
  {
    version: '0.1.0',
    date: '2026-10-07',
    title: 'Initial prototype',
    summary: [
      { tag: 'New', text: 'A turn-based dungeon crawler on a single procedurally generated floor.' },
      { tag: 'New', text: 'Move with WASD. Attack by bumping into an adjacent enemy.' },
      { tag: 'New', text: 'Action Points based Movement and Combat' },
      { tag: 'New', text: 'A single rat enemy that hunts you down and bites when it gets close.' },
      { tag: 'New', text: 'Space to wait. R to restart after you die or clear the floor.' },
      { tag: 'New', text: 'Main menu with Play, Upgrades, Encyclopedia, Settings, Changelogs, and Quit.' },
      { tag: 'New', text: 'Changelog screen (this one) documenting each release.' },
    ],
    tech: [
      'Pure HTML / CSS / JavaScript. No build step, no libraries, no external assets.',
      'Dungeon layout is generated with BSP (binary space partitioning).',
      'Turn order comes from an Action Point system: each actor gains AP every turn, and its actions are spread across the turn.',
      'Rat pathfinding uses BFS, so a rat always steps along a shortest path to you.',
    ],
    dev: [
      { heading: 'AP system in brief', items: [
        'Each turn an actor gains its AP rate and gets floor(AP) actions, one AP each. Leftover fractions carry over.',
        'Actions are spread across one shared turn with pos = ceil(k × R / n), so a fast actor is interleaved rather than front-loaded.',
        'Examples: You 1 / Rat 1 → You · Rat. You 2 / Rat 1 → You · You · Rat. You 1 / Rat 2 → Rat · Rat · You.',
      ]},
      { heading: 'Turn rules', items: [
        'The schedule is locked at turn start. A dead actor\'s remaining slots are skipped, and win / lose is only checked at turn end.',
        'You cannot bank AP or end a turn early. Unused actions must be spent, even by waiting.',
      ]},
    ],
  },
];
