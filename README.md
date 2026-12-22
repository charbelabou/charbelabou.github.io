# charbelabou.github.io

My portfolio. The front page (`/`) is one static, script-free page. **Drive my portfolio** opens `/village/`: a little car in a low-poly Lebanese village.

## The village

- **Career road**: starts at the village square with today's job and runs back in time to where it all started. Each stop rises out of the ground as you approach, with its year painted on the road. Offices grow taller with seniority; education stops are columned halls.
- **Personal projects**: a street with one shop per project, signed in the project's own colours and typeface.
- **Skills ring**: one pillar per skill; the taller the pillar, the higher the level. Names appear when you drive up to a group.
- **About me** (the house with the balcony) and **Contact** (the post office with the giant mailbox).
- **Places** jumps anywhere, and **Résumé** shows everything as a short, readable page. `/village/#resume` links straight to it.

## Editing the content

**The front page is plain HTML: edit `index.html` directly.** It does not read `js/data.js`, so when a job, project or skill changes, update both.

Everything the village shows comes from **`js/data.js`**: profile, links, career and education, projects and skills. Edit it and reload; the 3D world, the cards and the résumé all rebuild from it.

The content comes from the CV (BMB Group, inmind.ai, BMW Group, Antonine University, AWS certifications). The skill levels (1 to 5) are estimates to adjust.

- Keep it short: cards and the résumé show each stop's one-line `summary`; `highlights` and `tags` stay folded behind **More**. `short` is the name in the Places menu.
- `timeline` is newest first. `type` is `work` (an office that grows taller with newer roles), `teaching` (a classroom), `certification` (a medal monument), `education` (a university hall) or `origin`. Dates can be written like `Jul 2025`; `when` overrides what the signs show. Any number of entries works; the stops spread out along the road, and a year is painted on the road whenever it changes.
- `projects` become shops. Give each one an `icon` (a square image in `img/`), a `font` and `colors`. Up to five fit on the street.
- `skills` groups become pillar clusters around the ring; `level` goes from 1 to 5.
- `profile.links` shows on the About and Contact cards. A phone line is ready to uncomment.

## Files

| Path | What it does |
| --- | --- |
| `index.html` | Front page: all its text and styles |
| `village/index.html` | Village page, styles, HUD, dialogs |
| `img/village-*.webp` | Front page picture, rendered from the village (wide, and tall for phones) |
| `js/data.js` | All the content |
| `js/world.js` | Terrain, roads, buildings, career road, zones |
| `js/car.js` | Car model, arcade physics, dust |
| `js/ui.js` | Cards, places menu, résumé, minimap, touch controls |
| `js/main.js` | Renderer, lights, camera, input, game loop |
| `lib/three/` | three.js r180, vendored (MIT) |

Add `?colliders` to the URL (e.g. `https://charbelabou.github.io/village/?colliders`) to open the collider check: every collision shape is drawn on the ground, **Top view** looks straight down, clicking an outline flags it, **Flag car spot** pins where the car got stuck, and **Copy report** copies a list with names and coordinates. The village is seeded, so coordinates point to the same object on every visit. Flags are kept in the browser until cleared. The code lives in `js/debug.js` and only loads in this mode.

No build step: GitHub Pages serves the files as they are. After changing anything in `js/`, bump every `?v=` number at the end of the `<head>` in `village/index.html`, or returning visitors can get a mix of old and new files for up to 10 minutes. To run it locally:

```bash
python3 -m http.server 8000
```

then open http://localhost:8000 (or http://localhost:8000/village/).

## Controls

`W A S D` or arrow keys to drive, `Shift` to boost, `Space` handbrake, drag to look around the car, `V` to change camera (close chase, far chase, driver's view), hold `C` to look behind, `M` places, `R` back to the square, scroll to zoom. On phones: the joystick drives, Boost goes faster, drag the scene to look around, pinch to zoom, and the camera button changes the view.

The camera lives in `js/camera.js`: it swings back behind the car when you drive off after looking around, and pulls in rather than passing through buildings.
