# Night loft (Three.js)

The 3D landing room, rebuilt from the Spline scene without Spline. Served from `public/loft/` at `/loft/`.

## Build

```sh
cd loft
npm install
npm run build      # writes ../public/loft/app.js and index.html
```

## What's in it

- `src/room.js`: shell, brick, concrete floor, factory window, city, sky, mezzanine, stairs
- `src/desk.js`: L-desk, curved ultrawide with a live terminal, portrait monitor, keyboard, lamp, chair, figure, server rack
- `src/shelf.js`: shelving, filler books, the nine labelled books (open on click), medals, trophy
- `src/misc.js`: telescope, beanbag, neon, pendants, workbench, boards, bench supply, drone, pinboard, poster, plant, boxes
- `src/lanyard.js`: the ID card on a verlet-physics lanyard (drag it in the About view)
- `src/main.js`: renderer, lights, post-processing (AO, silhouette outline, bloom, grain), intro, camera glides, gyro, interactions
- `src/content.js`: page, book and medal copy
- `data/scene-digest.txt`: object positions and sizes extracted from the Spline scene
- `ref/`: Spline renders of each camera pose, for comparison

- `src/cat.js`: the tabby, sculpted standing as signed distance fields, meshed, skinned to a 27-bone skeleton by distance to each sculpted part, with fur shells on the same skeleton, eyelids, nose, whiskers and a tongue
- `src/pet.js`: what she does. Poses (curled, loaf, stand, sit, crouch, hunt) are blended, with a four-legged walk cycle on top. "Slide her the bowl" slides a bowl of kibble across the rug; she gets up, walks over, crouches and eats, then licks her lips. "Throw the yarn" lands it in front of her; she walks after it and bats it around. Five seconds after she's done she walks back to her spot, turns, lies down and curls up. Stroking her makes her purr (Web Audio)

## Checking it

`?pose=landing` or `?pose=ID%20Lanyard` (any page key) renders a still. `?low` turns off AO and SMAA. `?debug` logs hover and click picks.
`check-views.py` and `check-interactions.py` drive a headless Chromium against a local server on port 8765 (serve `public/loft`).
