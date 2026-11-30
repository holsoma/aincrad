import { sitePath } from "../lib/site-path";
export const portraitMedia = "(max-width: 700px), (orientation: portrait)";
export const landscapeMedia = "(min-width: 701px) and (orientation: landscape)";

export const plates = [
  {
    id: "exterior",
    file: "dusk-exterior",
    name: "The exterior",
    title: "Aincrad",
    action: "Enter the castle",
    floor: null,
    alt: "Kirito and Asuna look out across the evening clouds towards Aincrad and its red summit.",
  },
  {
    id: "town",
    file: "dusk-town",
    name: "Town of Beginnings",
    title: "Town of Beginnings",
    action: "Visit floor 01",
    floor: 1,
    alt: "Lanterns light the paving stones of the Town of Beginnings beneath the iron ceiling of the next floor.",
  },
  {
    id: "cabin",
    file: "dusk-cabin",
    name: "Lakeside cabin",
    title: "The lakeside cabin",
    action: "Visit floor 22",
    floor: 22,
    alt: "A single cabin window glows on the far shore of a still forest lake.",
  },
] as const;

export const floorLink = (floor: number | null) =>
  floor === null ? sitePath("/atlas/") : sitePath(`/atlas/?floor=${floor}`);
