# Aincrad Archive

![Aincrad suspended over a sea of clouds at sunset](public/art/social-cover.jpg)

An unofficial Sword Art Online tribute. Three evening scenes lead into a three-dimensional model of the floating castle, the walkable boss chambers of Illfang and Fuscus, seven floor records and an episode chronology.

## Run

Use Node 24 LTS. The repository includes an `.nvmrc` for version managers.

```sh
npm ci
npm run dev
```

## Build

```sh
npm run check
npm run build
npm run preview
```

Pushes to `main` build and publish the site on [GitHub Pages](https://holsoma.github.io/aincrad/). To build for another host, set `SITE_URL` to the full public URL, including any project path. Astro writes the site to `dist/`.

## Explore

- Choose a thumbnail on the cover to visit the exterior, the Town of Beginnings or the lakeside cabin. The entry link opens the castle model or the story for the selected floor. The town and cabin views can be bookmarked at `/#town` and `/#cabin`.
- Open the floor atlas and drag to orbit the castle. Scroll or pinch to zoom. With the model focused, use the arrow keys to orbit, plus and minus to zoom and Home to reset.
- Select **Cutaway** to open the shell and see the hundred floor plates. At a selected floor, a gold line marks its elevation.
- Choose **Illfang’s chamber** on floor 1 or **Fuscus’s chamber** on floor 5 to pass through the doors. Walk with WASD, the arrow keys or the on-screen arrows. Drag to look around, or use Q and E to turn. Walk back through the passage to return to the same floor on the castle.
- In Fuscus’s chamber, cross a blue line to mark the tile beneath you. Step aside to see a stone fist rise there. Choose **Asuna’s view** to enter from the other side of the steps with her rapier drawn.
- Other floors open an illustrated scene. **Locate on castle** returns to the same elevation in the model. Both the scene and the model view can be bookmarked.
- On floor 1, **Asuna’s view** opens an illustration and account from *Aria of a Starless Night*. Both chambers link to footage from their respective *Progressive* films.
- Reduced motion opens with a still rendered from the chamber and an **Explore in 3D** option that skips the camera journey. The same still appears when WebGL is unavailable.
- Sound is optional. The wind and tones are synthesised in the browser.

## Sources and interpretation

The [official chronology](https://www.swordart-onlineusa.com/chronology/), [Aincrad anime guide](https://www.swordart-online.net/aincrad/) and [Progressive film site](https://saop-anime.com/aria/story-character/story/) informed the records. The site distinguishes the original game from subsequent events in *Ordinal Scale*.

The model is an original procedural exterior study. It has a hundred floor elevations and seven documented locations. Surface ornament, proportions, lighting and the illustrated scenes are interpretations. The project uses original illustrations generated with ImageGen, self-hosted type and synthesised audio. Anime stills link to their original publisher and official video players load on request. Sword Art Online and its characters belong to their respective rights holders.

The chamber masonry uses Rob Tuytel’s [Rock 01 surface scan](https://polyhaven.com/a/rock_01), published under CC0 by Poly Haven. The two local texture maps are reduced to 512 pixels for the interactive view.

Illfang’s model and chamber lighting follow the opening phase of the raid in *Aria of a Starless Night*. The in-page film reference opens the official trailer at the encounter. [Aniplex trailer at 0:48](https://www.youtube.com/watch?v=h24YbwWGiF0&t=48s)

The atlas and Chronicle use Lenis for wheel scrolling and navigation to the selected scene or year. Touch scrolling and reduced motion retain native browser behaviour. [Lenis](https://github.com/darkroomengineering/lenis)

The visual references and design choices are recorded in [DESIGN.md](DESIGN.md).
