# Credits

## surf_utopia

**surf_utopia** is by **Panzerhandschuh** (Panzer), released in 2010 for Team
Fortress 2: <https://gamebanana.com/mods/72161>

Contributors credited on that page: Kelao (beta tester), Spoz (prefab letter
pack), Sbrown (door fix).

License: [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/).
The page asks people to get permission before sharing a modified version on
another site.

Because of that, **the map is not in this repository and is not served to the
public**. `scripts/import_bsp.py` converts a copy you downloaded yourself, for
your own use. The converted copy on the live site only opens with the owner's
private code. What changed in the conversion: geometry, baked lighting, fall
zones and endings are kept; textures are replaced with flat colours and panel
lines; the jail is left out; checkpoints, automatic walking and a
speed-up on the two glass ramps before the last turn were added for phones. The
player's body is also smaller than in Counter-Strike.

This project is not affiliated with or endorsed by the author.

## surf_kitsune

**surf_kitsune** is by **Arblarg**, released in 2014 for Counter-Strike: Source:
<https://gamebanana.com/mods/122382>

License: [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/).
It is handled like surf_utopia: **the map is not in this repository and is not
served to the public**. The converted copy on the live site only opens with the
owner's private code. Its geometry, baked lighting, rooms, doorways and fall zones are
kept; textures are replaced with flat colours and panel lines; the music, the
starting room and the secret shortcuts are left out. Each room starts with a stronger
run-up, as a thumb has no keys to gain speed with.

This project is not affiliated with or endorsed by the author.

## Arcadia

The campaign's halls are original, inspired by Panzerhandschuh's surf_utopia: giant
halls, ridge ramps, long curves and split paths. The layouts are made
in `src/levels.js` and `src/halls.js` and contain nothing from surf_utopia.

## Software

three.js, MIT license, in `vendor/`.

## Hands and pictures of the worlds (`src/looks/`)

The hand in `src/looks/hand.bin` is reworked from the generic hand model of
`@webxr-input-profiles/assets`, MIT License, Copyright (c) 2019 Amazon:

> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.

Photo textures and skies in `src/looks/tex/` are from Poly Haven (polyhaven.com), CC0:
marble_cliff_01, aerial_rocks_02, aerial_grass_rock, large_sandstone_blocks_01,
concrete_wall_008, kloofendal_48d_partly_cloudy_puresky, belfast_sunset_puresky.

The music (After hours, Undertow, Low tide, Slow orbit) was made for this game with ACE-Step 1.5
(github.com/ace-step/ACE-Step-1.5, MIT license), a model that generates music; see `scripts/music.py`.
