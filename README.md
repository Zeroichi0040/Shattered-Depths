# Shattered Depths

A small turn-based dungeon crawler that runs in the browser written in HTML, CSS, and JavaScript.

---

## Play it

**Live:** https://zeroichi0040.github.io/Shattered-Depths/

---

## How to play

| Key      | Action                                  |
|----------|-----------------------------------------|
| `W A S D`| Move one tile / attack in that direction|
| `Space`  | Wait (uses a full AP gauge)        |
| `R`      | Restart, after death or after clearing  |

You attack by trying to move into an enemy. Bumping a wall is still an
action. The move fails but the AP is spent.

In v0.2.4, each actor gains AP according to its speed until its gauge is
full. A full gauge grants one action, and only that actor's gauge resets.
The game pauses for player input; other gauges do not fill in real time.

---

## Credits

Made by **Zeroichi**.