# Neon Escape

An endless rooftop runner made in [BLOCKO3D](https://github.com/paloblanco/blocko3d) by Palo Blanco Games.

![screenshot](screenshot.png)

Run across a city at night, jumping from roof to roof. You speed up as you go, and the gaps get wider. A police drone is on your tail, and the further you get, the more police you meet: troopers patrolling the roofs grab and hold you (jump over them), and patrol drones sweep across the gaps (time your jump to go over or under). Further on, some buildings are replaced by metal platforms swinging on cables: time your landing, then ride it (later, two in a row). Now and then you crash through the window of a glass tower, run across its office floor and out the other side. The chase drone: run cleanly and it falls behind, but snag on a rooftop box or wall and it closes in. One life: fall or get caught and it's over.

**Play it:** https://paloblanco.github.io/endlessrunner/

## Controls

On phones and tablets: left and right buttons on the left, jump on the right.


- **Left / right**: steer
- **O or X** (Z / X keys): jump. Hold for a higher jump; let go to drop faster.

## Playing and editing

- In the IDE: open `neonescape.b3d.json`.
- From a terminal: `b3d serve .` plays it in your browser and reloads on every save. After editing the folder, `b3d pack . --out neonescape.b3d.json` rebuilds the cart.
- Updating the web version: `sh tools/publish.sh` rebuilds the cart and the playable files at the repo root (`index.html`, `neon-escape.js` and the app files), which GitHub Pages serves. Commit and push them.

## How it works

- Each building type is its own map (`maps/`). Copies are dropped in past the fog line ahead of you and taken away once they're behind the camera.
- Each new gap is a share of how far a full jump carries you at your current speed, so gaps grow with you but stay clearable.
- The orange glow below the city is one huge `cube` far under the rooftops; the base tile of every building dithers down into the same orange.
