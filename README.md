# Aincrad Archive

![Aincrad suspended over a sea of clouds at sunset](public/art/social-cover.jpg)

An unofficial Sword Art Online tribute. Three evening scenes lead into a three-dimensional model of the floating castle, six floor records and an episode chronology.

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

- Choose a thumbnail on the cover to visit the exterior, the Town of Beginnings or the lakeside cabin. Follow the entry link to inspect that location in the model. The two interior scenes can be bookmarked at `/#town` and `/#cabin`.
- Open the floor atlas and drag to orbit the castle. Scroll or pinch to zoom. With the model focused, use the arrow keys to orbit, plus and minus to zoom and Home to reset.
- Select **Cutaway** to open the shell and see the hundred floor plates. Selecting a recorded floor highlights its elevation in the section.
- Select a floor to highlight its elevation. Floor selections can be bookmarked, including `/atlas/?floor=22`.
- The atlas displays a render of the same model when WebGL is unavailable or reduced motion is enabled. Floor records and their spoiler controls work in both views.
- Sound is optional. The wind and tones are synthesised in the browser.

## Sources and interpretation

The [official chronology](https://www.swordart-onlineusa.com/chronology/), [Aincrad anime guide](https://www.swordart-online.net/aincrad/) and [Progressive film site](https://saop-anime.com/aria/story-character/story/) informed the records. The site distinguishes the original game from subsequent events in *Ordinal Scale*.

The model is an original procedural exterior study. It has a hundred floor elevations and six documented locations. Surface ornament, proportions, lighting and the illustrated scenes are interpretations. The project uses original illustrations generated with ImageGen, self-hosted type and synthesised audio. Sword Art Online and its characters belong to their respective rights holders.

The visual references and design choices are recorded in [DESIGN.md](DESIGN.md).
