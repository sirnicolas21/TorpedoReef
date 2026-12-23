# TORPEDO REEF — AI submarines battle in a home aquarium

**What this is, first of all: an AI capability test.** Every line of code,
every 3D hull (Blender included — see `src/blender/`), every simulation and
every bugfix in this repo was produced by an AI agent working in live
sessions: coding, rebuilding, testing in a real browser, and modelling in a
live Blender scene from reference photos. The aquarium is the second
purpose — a procedural 3D home diorama meant to be *watched*, not won. The
submarine battle is the spectacle, not a game in the competitive sense; the
optional controls below exist because they were fun to add, and they're
yours to use or ignore.

It ships as one self-contained HTML file (~700 KB) with Three.js r128
inlined: no server, no install, no network, no external assets. Everything —
the room, the tank, the submarines, the fish, the water — is drawn
procedurally.

The tank is staged like a big home aquarium standing in a living room — glass
walls in a dark frame on a wooden stand, a wood-slat feature wall behind it,
a seating area facing the tank (sofa, coffee table, armchair), bookshelf,
potted plants, floor lamp, a moonlit window and aquatic framed prints — and
the camera auto-frames the whole tank (and the delivery cranes) on load (and
on resize) so the entire scene is always visible.

A delivery crane stands on each side of the tank. Whenever a team drops below
its cap, the crane hooks a fresh randomized submarine, lowers it in through
the open top, releases it and rewinds — so the battle never runs dry. Every
sub rolls random stats (speed, hull, damage, reload, torpedo speed/turn,
range, detection) plus a chance of a mutation: SPRINTER, PLATED, RAPID FIRE,
HEAVY SHELL, HUNTER, SILENT RUN or TWIN TUBES (double shot). Mutated subs
carry a glowing badge on the sail, and the kill feed + selection panel name
the ability.

Six hull types patrol the reef — **Herring Scout** (tiny coastal minisub),
**Stingray Hunter** (sleek attack boat with X-rudder), **Leviathan Boomer**
(huge missile boat with hatch covers), **Iron Duck Raider** (WWII-style boat
with conning tower and deck gun), **Glowcap Surveyor** (research submersible
with a glowing dome and sample basket) and **Abyss Diver** (bathyscaphe with a
brass-hatched pressure sphere under a red float). The designs were modelled
first in Blender (`src/blender/subs.blend`, a procedural bpy lineup scene
built from reference photos) and ported into the game as stylized hulls. The
main hull keeps the team tint so sides stay readable; each type's silhouette
and accent parts carry its identity. The starting fleet fields a mixed trio
per team (all six hulls on load); cranes deliver random hulls afterwards.

The water itself is simulated. A damped wave-equation heightfield spans the
tank: bubbles from torpedo launches, explosions and dying subs race up on
buoyancy, breach the waterline and **pop into expanding ripple rings** that
interfere and decay; feeding pellets splash on entry and hulls near the
surface leave wakes. Now and then a crack opens in the front pane — a jet
sprays outward, the crack **worsens and splits siblings open**, and the water
level drains until it's stopped. The rescue crew is one caped cat: she
**flies off her ledge perch in arcs, hole-to-hole, and plugs each crack with
a paw-slam** (leaving a cat-hair patch behind that ages off the glass after a
minute or two), then flies home to resume her watch. When the tank runs thirsty and the
glass is quiet, she goes on supply runs instead: hauling water bottles from
a rack on the ledge up to a faucet pump on the back rim and pouring them
into the funnel — one bottle per round trip — until the level is back to
the brim.

## Run it

**Double-click `Aquarium.html`.** That's it. No server, no install, no internet
needed — Three.js is inlined into the single file, and the game runs from
`file://` in any modern browser (Chrome / Edge / Firefox).

## Play / watch

The battle runs on its own. You can also take command (optional — watching is
the point):

| Input            | Action                                  |
| ---------------- | --------------------------------------- |
| drag             | orbit camera                            |
| wheel            | zoom                                    |
| right-drag       | pan                                     |
| click a sub      | select it (camera follows)              |
| click it again   | release control (toggle)                |
| `Esc`            | release control                         |
| click water      | commanded torpedo at that point         |
| `Space`          | fire the selected sub straight ahead    |
| `Tab`            | cycle through subs                      |
| `P`              | pause                                   |
| `R`              | restart the battle                      |

Subs sink for good when destroyed (wreck fades out) and the cranes launch
replacements; each team scores a kill for every enemy sunk. Health bars float
above each sub.

Sound starts **muted** — tap the speaker icon in the top-right corner to turn
it on. Leave the camera alone for 10 seconds after orbiting / zooming / panning
and it glides back to the default framing on its own.

## Tank life

The aquarium is never quiet:

- **Feeding frenzy** — an overhead pellet feeder drops food every ~40–60 s;
  the fish schools dart to the surface and nip the pellets away.
- **Cleaning crew** — cherry shrimp hop the sand, snails graze the glass, and
  a goby plows little sifting craters.
- **Ink octopus** — crawl slowly, or bolt and burst an ink cloud when a
  torpedo explodes nearby.
- **Jellyfish & crabs** — four pulsing drifters and two pom-pom crabs that
  gogo tumbles when something blows up close.
- **Shipwreck treasure** — a broken hull on the sand; its chest pops open
  now and then and sprays coin particles.
- **The cat** — perches on the slab ledge at the base of the glass, head
  tracking the submarines through the pane and paws close enough to scratch
  it; pads along the ledge to new spots; and wears a red cape for the leak
  response described above.

Explosions startle the tank life (ink, tumbling crabs), so the battle and the
ecosystem react to each other.

## Repository layout

```
Aquarium.html      <- the shipped, double-clickable game (built artifact)
build.ps1          <- rebuilds Aquarium.html from the sources below
src/template.html  <- HTML shell + HUD styling
src/three.min.js   <- Three.js r128 (UMD, inlined verbatim)
src/blender/subs.blend  <- Blender source: the six hull designs, modelled
                           procedurally (bpy) as a lineup scene
src/game/game_1_core.js     tunables, SFX, renderer/scene/lights
src/game/game_2_world.js    tank, room, fish schools, ripple heightfield,
                           particles, explosions
src/game/game_3_torpedo.js  torpedo class + shared meshes
src/game/game_4_sub.js      submarine model factory + Sub AI + delivery Crane
src/game/game_5_game.js     game state, camera rig, input, HUD, main loop
src/game/game_6_life.js     tank life: feeder, crew, octopus, jellies,
                           crabs, wreck + treasure, cat
src/game/game_7_fix.js      water ripples, cracks, caped-cat flight,
                           bottle-quest faucet pump (closes the IIFE opened
                           in game_1 — load order matters)
```

After editing anything in `src/`, run:

```powershell
powershell -ExecutionPolicy Bypass -File build.ps1
```

The build concatenates `src/template.html` + `src/three.min.js` + the
name-sorted `src/game/game_*.js` parts into the single shipped file.

`window.__TR` exposes a small debug handle (subs, torpedoes, scores, camera,
`life`, `lifeDbg()`, `fix`, `fixDbg()`, `ripple`) used by the smoke tests;
it is harmless in normal play.

## Contributing

Merge requests are welcome — with one house rule: **make the changes with an
AI model.** This repo is an AI-capability experiment, and wasting real brain
power on an aquarium is not something we want. Point a coding agent at the
sources, describe the change you'd like (or the bug you see), let it do the
typing, and send the result. Human time belongs elsewhere.

## Contributors

- **Andriopoulos Nikolaos** — human direction, taste and bug reports
  - with **Qwen4_35B** running on **Basalt** doing the typing: every line
    of code, every hull, every sim and every bugfix

Hell.... even this README was vibe coded and i did not bother to read it