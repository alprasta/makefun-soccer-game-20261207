# makefun-soccer-game-20261207

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/alprasta/makefun-soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/alprasta/makefun-soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Lantern Cup** — five-a-side soccer under the floodlights, played in a
desktop browser from static files. The gold Lanterns take on the crimson
Embers on a striped night pitch: dribble, pass, tackle, shoot, and beat the
clock. A full 90-minute match runs in three real minutes, with a live
scoreboard and clock, goal celebrations with confetti, a keeper who rushes
out, and a full-time result with every scorer listed.

## Run it

```sh
node --check main.ts
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080 in desktop Chrome. You play the Lanterns
in gold — the white ring marks the player you control, always the Lantern
nearest the ball. WASD or the arrow keys move, SPACE shoots at goal, X
passes to a teammate, clicking the pitch passes the ball there, SHIFT
sprints, P pauses, M mutes. Press ENTER to kick off, and again after full
time for a rematch.

## How it is made

`main.ts` is plain JavaScript for Node 22 — no dependencies, no network. It
copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json` with `buildDossier` from the vendored
`vendor/makefun-game.ts`. The game itself is vanilla canvas: every pixel of
the pitch, the stands, the players and the ball is drawn in code, and every
sound — the whistle, the kick, the goal cheer — is synthesized with
WebAudio. The match simulation in `game/src/world.js` has no DOM in it, so
the same code steps headlessly: a seeded run plays a whole match
deterministically, which is how the screenshots were staged.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
