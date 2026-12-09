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

- `src/cat.js`: the tabby, sculpted as signed distance fields and split into parts with their own pivots (body, head, ears, front paws, tail chain), with fur shells, open and closed eyes, and a tongue
- `src/pet.js`: what the cat does. Stroking her makes her purr (Web Audio), squint and knead; "Give her a treat" tosses a fish treat she looks at, eats and licks; the yarn ball rolls with a loose thread, can be dragged and thrown, and she bats it when it is in paw reach. Left alone, she wakes now and then and pats the yarn about

## Checking it

`?pose=landing` or `?pose=ID%20Lanyard` (any page key) renders a still. `?low` turns off AO and SMAA. `?debug` logs hover and click picks.
`check-views.py` and `check-interactions.py` drive a headless Chromium against a local server on port 8765 (serve `public/loft`).
