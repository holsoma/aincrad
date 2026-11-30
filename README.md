# Aincrad Archive

![Aincrad suspended over a sea of clouds at sunset](public/art/social-cover.jpg)

An unofficial Sword Art Online tribute. Three evening scenes lead into a three-dimensional model of the floating castle, Illfang’s walkable boss chamber, seven floor records and an episode chronology.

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

Astro writes the static site to `dist/`. To host it, set `SITE_URL` to the chosen HTTPS origin before building. This enables canonical URLs and the sitemap. Serve the contents of `dist/` at the domain root and configure the host to use `404.html` for missing pages. The repository contains no deployment workflow.

## Explore

- Choose a thumbnail on the cover to visit the exterior, the Town of Beginnings or the lakeside cabin. The entry link opens the castle model or the story for the selected floor. The town and cabin views can be bookmarked at `/#town` and `/#cabin`.
- Open the floor atlas and drag to orbit the castle. Scroll or pinch to zoom. With the model focused, use the arrow keys to orbit, plus and minus to zoom and Home to reset.
- Select **Cutaway** to open the shell and see the hundred floor plates. At a selected floor, a gold line marks its elevation.
- Choose **Illfang’s chamber** to fly to floor 1 and pass through its doors. Walk with WASD, the arrow keys or the on-screen arrows. Drag to look around, or use Q and E to turn. Walk back through the passage arch to return to the castle. The reset button restores your starting position inside the hall.
- Other floors open an illustrated scene. **Locate on castle** returns to the same elevation in the model. Both the scene and the model view can be bookmarked.
- On floors one and five, **Asuna’s view** opens a second illustration and account from the *Progressive* films. The first floor includes an official clip from *Aria of a Starless Night*. The fifth includes the official *Scherzo of Deep Night* trailer.
- Reduced motion opens with a still rendered from the chamber and an **Explore in 3D** option that skips the camera journey. The same still appears when WebGL is unavailable.
- Sound is optional. The wind and tones are synthesised in the browser.

## Sources and interpretation

The [official chronology](https://www.swordart-onlineusa.com/chronology/), [Aincrad anime guide](https://www.swordart-online.net/aincrad/) and [Progressive film site](https://saop-anime.com/aria/story-character/story/) informed the records. The site distinguishes the original game from subsequent events in *Ordinal Scale*.

The model is an original procedural exterior study. It has a hundred floor elevations and seven documented locations. Surface ornament, proportions, lighting and the illustrated scenes are interpretations. The project uses original illustrations generated with ImageGen, self-hosted type and synthesised audio. Anime stills link to their original publisher and official video players load on request. Sword Art Online and its characters belong to their respective rights holders.

The chamber masonry uses Rob Tuytel’s [Rock 01 surface scan](https://polyhaven.com/a/rock_01), published under CC0 by Poly Haven. The two local texture maps are reduced to 512 pixels for the interactive view.

Illfang’s model and chamber lighting follow the opening phase of the raid in *Aria of a Starless Night*. The in-page film reference opens the official trailer at the encounter. [Aniplex trailer at 0:48](https://www.youtube.com/watch?v=h24YbwWGiF0&t=48s)

The atlas and Chronicle use Lenis for wheel scrolling and navigation to the selected scene or year. Touch scrolling and reduced motion retain native browser behaviour. [Lenis](https://github.com/darkroomengineering/lenis)

The visual references and design choices are recorded in [DESIGN.md](DESIGN.md).
