# Thumb surf

Counter-Strike surfing, playable with one thumb. Drag to turn; the game presses
A and D for you. A ten-stage tutorial, long maps in five tiers, a campaign,
practice levels, 36 classic levels, a clock, instant restart and a ghost of your best run.

| | One thumb | Pro |
|---|---|---|
| Turn | drag anywhere | drag on the right half |
| Strafe | automatic | hold A or D on the left |
| Back to checkpoint | tap with a second finger, or hit the ground | hit the ground |

With a mouse and keyboard: click to capture the mouse, `R` restarts, `E` returns
to the checkpoint, and `A`/`D` strafe in pro mode. Each mode keeps its own best time.

## Run it

There is no build step.

    npm start    # serves the folder; open the printed network address on your phone
    npm test

three.js 0.187.0 is copied into `vendor/`, so nothing but the web font comes from another site.

Live at https://thumb-surf.pages.dev. To redeploy, set `CLOUDFLARE_ACCOUNT_ID` and
`CLOUDFLARE_API_TOKEN`, then run `node scripts/deploy.mjs`.

## Runs and leaderboards

Everyone's runs are sent to the site, which the start screen says. Sharing can be
turned off in settings, where players can also delete all they have sent. Each run
keeps every input, so it replays exactly, along with the raw thumb movement, screen
size and frame times. Players are a random id and a name they pick. Addresses are
not stored: a scrambled one is kept for a day, to limit how much anyone can send.

The site checks that a finished run hangs together before ranking it, but doesn't
replay it. To read runs and check records, with the same two variables set:

    node scripts/runs.mjs            # the latest runs, then patterns across them
    node scripts/runs.mjs <id>       # one run in detail
    node scripts/runs.mjs board      # the top records, replayed to see if they are real
    node scripts/runs.mjs hide <id>  # take the player of a run off the leaderboards

The newest 3,000 runs are kept, plus every record and all runs sent with the
private code.

## surf_utopia

surf_utopia is **by Panzerhandschuh** and licensed CC BY-NC-ND 4.0
([original](https://gamebanana.com/mods/72161), [full credits](CREDITS.md)). It may
not be shared in modified form without permission, so the map is not in this
repository and the live site only gives it to devices with the private code.
To convert your own copy of a Source map (BSP version 19 to 21):

    python3 -I scripts/import_bsp.py surf_utopia_v3.bsp utopia.bin --above -8400
    node scripts/upload_map.mjs utopia utopia.bin

surf_kitsune is **by Arblarg**, under the same license ([original](https://gamebanana.com/mods/122382))
and kept the same way:

    python3 -I scripts/import_bsp.py surf_kitsune.bsp kitsune.bin
    node scripts/upload_map.mjs kitsune kitsune.bin

## The worlds

`src/suits.js` lists the suits (Minimal, Prism, Toybox, Wildcards, Painterly, Realistic) and their worlds. Each
world is a tier, from 1 (beaten with twenty minutes of learning to surf) to 5 (a project
of several days), and one long map, written by hand in `src/maps.js` as a list of acts.
After changing one:

    node scripts/maps.mjs sky     # sizes it, proves it can be ridden cleanly, counts a person's falls

From tier 3 on every act is a part with a checkpoint (`scripts/marks.mjs` finds the best way to drop
back in, with time to line up the next jump): a fall goes back to the start of the
part, the part reached is kept when the game is closed, and any part reached can be
practiced. Practice, and runs that were closed on the way, are not ranked. For these maps
the script works part by part: `tries` in `src/maps.js` says how many a person should need
for the first part and the last, and it makes each harder or easier until they do.

Some maps of tiers 1 and 2 are made of 10 to 15 stages (`stages: true`): short, each about
one thing, with a line of text that says what to do there, and a checkpoint at the start.
The others flow (`flows: true`): nothing is saved, and a fall costs one ramp. New maps have
no spirals and no long curves, which on a phone are all holding on. What they have instead:
gates to thread in mid-air (`n` in a recipe) and jumps that take speed (`j`).

The Wildcards (`src/wildmaps.js`) each have one idea of their own, and ramps that the other maps do
not: hills, snakes, half-pipes, launches, skims, hops over the ridge and short ones on a beat
(`src/shapes.js`). Their roads can fork (`I`, `Y`, `O`, `Q`, `J`): every way has a tag, riders are sent
down all of them while a map is sized, and each has to be one that people get through. A run is
then also worth a medal for the lanes it took, and hidden ways stay found (`src/ways.js`).

There is no speed limit (`map.cap`; Counter-Strike stops at 3500 on each axis, and Prism Classic,
which is marked `capped`, still does). So that long maps stay rideable, their
ramps get flatter the faster they are ridden, unless a map is `steep`.

The camera looks up and down by itself, so nothing may be steeper than riders can see across. Recipes
also know shafts (`o`), towers of corkscrew walls (`C<60`), crosswind (`g`), rising air (`u`) and
airlocks that take speed off (`k`), but no map uses them: players could not see where they were going,
or did not like them, and a test keeps them out.

When a map of a world changes shape, raise its number in `SUITS` in `src/boards.js`: it then gets
a new leaderboard, and players keep having finished it but not their old time.

For now everything is open to everyone (`rules.allOpen` in `src/campaign.js`). With that off,
parts open when they are reached and levels in the order below.

Moonwood is the campaign: 14 levels and two marathons, where each one opens the next. Practice
is 31 levels that are always open, each about one skill (`SKILLS` in `src/suits.js`). Both sets
are in `src/suitlevels.js`, which `scripts/factory.mjs` writes: it makes recipes round the ideas
in `src/ideas.js` and keeps the ones that a steady bot can ride cleanly.

Five worlds of tier 1 and five of tier 2 stand where another one does, at another hour or in
another season: `src/looks/hours.js` gives them their own light, sky, colours and weather, and
one thing each that only they have. The classic levels, the tutorial and Sunset are drawn in
the worlds as well.

Seven are made of lines (`src/looks/grid.js`): Blueprint, Afterglow and the Prism suite, which has
its own suit. Maps marked `demo` sit in the Demo tab and count for nothing. Their idea, one
thought and one colour at a time in the dark, comes from surf_kitsune; the maps are our own.
Nearly all of their scenery is one draw of boxes, so they are the lightest worlds on a phone.

The Toybox (`src/looks/toybox.js`) is eight places that people know, in coloured blocks: two
pools, a sandy town, a school for wizards, a castle in the vineyards, Camelot, a dwarves' fort
and a wheel that turns. Each part of a map has a room there: its colour, its big set pieces and
what stands about, all of them made of boxes in `src/looks/bricks.js`. They are homages with
names and shapes of our own; nothing in them comes from the games and books they tip a hat to.
The ninth, Mirrorball, is a disco whose lights keep to the beat (`src/beat.js`): that of the game's
own music, whose tempo is known, or of a song from another app, to which the player taps along.

How a world looks is in `src/looks/`, one part per world, and is only fetched when somebody
goes there. `src/looks/index.js` names them all. In some worlds a fall ends on the ground, which
only the browser knows, so replays of runs with falls there can drift from what the player saw.

Graphics start on Balanced. If a phone stays below 50 frames a second, the next run starts on
Smooth, unless the player picked a setting. A phone held at exactly 30 frames a second to save
power is left alone, once fewer pixels have made no difference. Max always stays at full sharpness. A world that takes the page down with it
does so once: the next visit starts on Sunset, on Smooth.

Everyone who shares runs picks a name after the tutorial, or after the first level they finish
without one. After that, phones are shown how to put the game on the home screen. An iPhone's home
screen app does not share Safari's memory, so while those steps are up the address holds the
player's progress after its `#` (`src/carry.js`), and the app reads it the first time it opens.

The gloves and pictures (`.bin` and `.webp` in `src/looks/`) are too big to travel inside the
worker, so `scripts/deploy.mjs` puts them in the database and the worker serves them from there.

## Levels and how hard they are

Each classic level is a one-line recipe and a number for how hard it is, in `src/levels.js`.
The top of that file explains the letters. After changing one:

    node scripts/difficulty.mjs w2-3     # how often a person would fall in it
    node scripts/bake.mjs w2-3           # size it for the speed it is ridden at, and set its par

`scripts/difficulty.mjs` rides a level many times with a bot that reacts late, aims
a little off, misjudges landings and lets go of the screen now and then. It was
matched to real recorded runs. The steady bot in `scripts/bake.mjs` proves that a
level can be finished without a fall, and its best line sets the medals. When levels
change shape, raise their numbers in `src/boards.js`, so that old times are not compared
with new ones: finished levels stay finished and open, and the stars ever reached
still count for speed streaks.

Blocks (`H` in a recipe) are hopped over without a tap: touching one jumps in the
same tick, as in Counter-Strike with automatic bunny hopping. Each block is lower
than the last by what even a slow rider falls between them, so only the aim counts.

The guide line shows in the tutorial. Elsewhere it is off until turned on in settings.

## Where things are

- `src/physics.js`: Source-style movement at 100 tick (air acceleration 150, 30 u/s air cap, swept-hull collision)
- `src/autostrafe.js`: decides A or D from thumb movement. Its constants at the top set the feel.
- `src/flick.js`: the boost for fast swipes
- `src/route.js`: the line the optional guide shows; `src/wayworker.js` finds one for levels of the worlds
- `src/markers.js`: the landing ring, guide and ghost; `src/ghost.js`: how a best run is saved
- `src/suits.js`, `src/ideas.js`, `src/suitlevels.js`: the worlds, what their levels are about, and the levels
- `src/maps.js`, `src/mapsmade.js`: the big maps, and what `scripts/maps.mjs` worked out for them
- `src/looks/`: how each world looks; `view.js` draws them, `kit.js` has the shared tools, `hand.js` is the detailed glove
- `src/levels.js`: the 36 classic levels in four worlds, each a one-line recipe
- `src/halls.js`: builds a level by sweeping its pieces along one path, and the look of each world
- `src/campaign.js`: which levels are open, medals, goals and stars
- `src/unlocks.js`: what cases hold and how likely it is, and the streaks stars buy
- `src/alive.js`, `src/blades.js`: the skins that move by themselves, on everything red, gold and better Case hardened (`src/plain.js`) holds still, and about 1 pattern in 100 is a blue gem.
- `src/plain.js`: the patterns that sit still, on plainer ones; run `node scripts/stills.mjs` after changing how any item looks
- `src/inventory.js`: every copy a player has, with its pattern; `src/locker.js`: looking through them and trading five for one better; `src/parade.js`: one of them up close
- `src/case.js`: opening a case; `src/gallery.js`: the pictures of knives and gloves
- `src/effects.js`: speed streaks and sparks
- `src/sound.js`: wind, ramps, landings and chimes
- `src/music.js`: plays the long tracks without a break, part by part; `scripts/music.py` makes them. Their files (`src/music/`) are not in the repository: the live site has them in its database, and `scripts/deploy.mjs` sends those it finds here
- `scripts/bake.mjs`: tunes each level until a bot rides it cleanly and writes `src/baked.js` (run it after changing a recipe)
- `scripts/difficulty.mjs`: how often a person would fall in each level
- `src/hands.js`: the hands; `src/moves/`: how each knife is handled (check with `scripts/moves.mjs` and `scripts/filmstrip.cjs`); `src/knives.js`: the seven knives
- `src/skeleton.js`, `scripts/sculpt.mjs`, `src/handmesh.js`: the hand's bones, the script that sculpts the glove round them, and what it wrote
- `src/camera.js`: automatic up and down look
- `src/record.js`, `src/upload.js`: recording and sending runs
- `src/boards.js`: which leaderboards there are
- `worker/`: serves the site, stores runs and ranks them
- `src/map.js`: Sunset and the tutorial, one entry per ramp
- `src/bsp.js`, `src/utopia.js`, `src/kitsune.js`: loading a converted map, and how surf_utopia and surf_kitsune are played
- `src/game.js`: run state, checkpoints, timing
- `src/input.js`, `src/scene.js`, `src/sound.js`, `src/main.js`: the browser side
- `src/bot.js`: players that can only turn: a steady one to prove a course can be beaten, and one as clumsy as a person
- `scripts/play.cjs`: plays the real page in a phone-sized browser and takes screenshots (needs Playwright)
