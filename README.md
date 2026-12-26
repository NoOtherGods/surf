# Thumb surf

Counter-Strike surfing, playable with one thumb. Drag to turn; the game presses
A and D for you. Five ramps, a clock, instant restart and a ghost of your best run.

| | One thumb | Pro |
|---|---|---|
| Turn | drag anywhere | drag on the right half |
| Strafe | automatic | hold A or D on the left |
| Back to checkpoint | tap with a second finger | fall |

With a mouse and keyboard: click to capture the mouse, `R` restarts, `E` returns
to the checkpoint, and `A`/`D` strafe in pro mode. Each mode keeps its own best time.

## Run it

There is no build step.

    npm start    # serves the folder; open the printed network address on your phone
    npm test

three.js 0.187.0 is copied into `vendor/`, so nothing but the web font comes from another site.

Live at https://thumb-surf.pages.dev. To redeploy, set `CLOUDFLARE_ACCOUNT_ID` and
`CLOUDFLARE_API_TOKEN`, then run `node scripts/deploy.mjs`.

## Recorded runs

A device records its runs once the recording code is entered in settings. Nobody
else is recorded. Each run keeps every input, so it replays exactly, along with
the raw thumb movement and frame times. To read them, with the same two
Cloudflare variables set:

    node scripts/runs.mjs           # all runs, then patterns across them
    node scripts/runs.mjs <id>      # one run in detail

## Where things are

- `src/physics.js`: Source-style movement at 100 tick (air acceleration 150, 30 u/s air cap, swept-hull collision)
- `src/autostrafe.js`: decides A or D from thumb movement. Its constants at the top set the feel.
- `src/flick.js`: the boost for fast swipes
- `src/camera.js`: automatic up and down look
- `src/record.js`, `src/upload.js`: recording runs on devices that have the code
- `worker/index.js`: serves the site and stores recorded runs
- `src/map.js`: the course, one line per ramp
- `src/game.js`: run state, checkpoints, timing
- `src/input.js`, `src/scene.js`, `src/sound.js`, `src/main.js`: the browser side
- `test/bot.js`: a player that can only turn, used to prove the course is beatable
- `scripts/play.cjs`: plays the real page in a phone-sized browser and takes screenshots (needs Playwright)
