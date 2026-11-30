import { sitePath } from "../lib/site-path";
export interface SourceLink {
  title: string;
  url: string;
}

interface Scene {
  title: string;
  description: string;
  art: string;
  alt: string;
  work: string;
  source: SourceLink;
}

export interface FloorRecord {
  number: number;
  label: string;
  scene: Scene;
  outcome: string;
  spoilerScope: string;
  clip?: { id: string; start: number; title: string; label: string };
  asuna?: Scene & {
    video: string;
    videoLabel: string;
  };
  still?: { url: string; alt: string; source: string };
}

const episode = (n: number): SourceLink => ({
  title: "Official episode guide",
  url:
    "https://www.swordart-onlineusa.com/aincrad/story/?no=" +
    String(n).padStart(2, "0"),
});
const aria = {
  title: "Official film guide",
  url: "https://saop-anime.com/aria/story-character/story/",
};
const scherzo = {
  title: "Official film guide",
  url: "https://saop-anime.com/intro-character/story/",
};
const chronology = "https://www.swordart-onlineusa.com/chronology/";

export const floors: FloorRecord[] = [
  {
    number: 1,
    label: "Illfang’s chamber",
    clip: {
      id: "h24YbwWGiF0",
      start: 48,
      title: "Aria of a Starless Night · First-floor raid",
      label: "See Illfang in the film trailer",
    },
    scene: {
      title: "Illfang the Kobold Lord",
      work: "Episode 2 · Beater",
      art: sitePath("/art/chamber/illfang"),
      alt: "Illfang crouches between two rows of violet columns, an axe in one hand and a round shield beneath his gold shoulder guard.",
      description:
        "Diabel leads the first raid. Kirito has fought Illfang in the beta test, but when the Kobold Lord changes weapons, the pattern he remembers breaks.",
      source: episode(2),
    },
    outcome:
      "Kirito and Asuna switch places in the fight and bring Illfang down. The route to the second floor opens.",
    spoilerScope: "Episode 2",
    still: {
      url: chronology + "assets/img/visual/img_04.jpg",
      alt: "Kirito looks back at the players gathered in the first-floor boss chamber.",
      source: chronology,
    },
    asuna: {
      title: "Before she was the Flash",
      work: "Progressive · Aria of a Starless Night",
      art: sitePath("/art/floors/asuna-first-floor"),
      alt: "Mito watches as Asuna extends her rapier beneath the overhanging floor of Aincrad.",
      description:
        "The television episode meets Asuna at the raid meeting. Aria starts earlier. Her classmate Mito introduces her to SAO, and Asuna has to learn how to use a rapier before she can offer to fight beside Kirito.",
      source: aria,
      video: "lWQhKCBnCiY",
      videoLabel: "Watch the Beginner clip",
    },
  },
  {
    number: 5,
    label: "Fuscus’s chamber",
    clip: {
      id: "_JQy_lGsqlY",
      start: 26,
      title: "Scherzo of Deep Night · Fuscus",
      label: "See Fuscus in the film trailer",
    },
    scene: {
      title: "Fuscus the Vacant Colossus",
      work: "Progressive · Scherzo of Deep Night",
      art: sitePath("/art/chamber/fuscus"),
      alt: "Fuscus’s stone face hangs above blue channels in the floor. A great fist breaks through the paving to its left.",
      description:
        "The raiders search the chamber for a boss. The stone beneath their feet is part of it. Fuscus rises in pieces, scattering the party across the floor.",
      source: scherzo,
    },
    outcome:
      "Asuna and Kirito’s party clears the floor and secures the guild flag. The two rival guilds are denied the prize that could have set them against each other.",
    spoilerScope: "Scherzo of Deep Night",
    asuna: {
      title: "Between the blue lines",
      work: "Progressive · Scherzo of Deep Night",
      art: sitePath("/art/chamber/fuscus-asuna"),
      alt: "From behind Asuna’s rapier, blue lines lead across the stone floor towards Fuscus’s luminous eyes.",
      description:
        "Asuna comes here after overhearing a plot to set two guilds against each other. With her rapier drawn, she has to watch the paving as well as the boss. One step across a blue line marks the stone beneath her feet.",
      source: scherzo,
      video: "ulYxPXqp13Q",
      videoLabel: "Watch the film trailer",
    },
  },
  {
    number: 22,
    label: "Lakeside cabin",
    scene: {
      title: "A house by the lake",
      work: "Episode 11 · The Girl of Morning Dew",
      art: sitePath("/art/dusk-cabin"),
      alt: "A cabin window lights the edge of a quiet lake in the woods of floor 22.",
      description:
        "Asuna takes leave from the Knights of the Blood Oath. She and Kirito move into a log cabin in the woods, far below the front line.",
      source: episode(11),
    },
    outcome:
      "Searching the woods after a report of a ghost, they find a lost child. The only name she remembers is Yui.",
    spoilerScope: "Episode 11",
    still: {
      url: chronology + "assets/img/visual/img_22.jpg",
      alt: "Asuna leans over the cabin railing, with Kirito beside her.",
      source: chronology,
    },
  },
  {
    number: 50,
    label: "Algade",
    scene: {
      title: "Agil’s shop",
      work: "Episode 10 · Crimson Killing Intent",
      art: sitePath("/art/floors/algade"),
      alt: "Agil stands behind his wooden counter, with lanterns burning along the Algade street outside.",
      description:
        "In Algade, Kirito changes into the uniform of the Knights of the Blood Oath. Asuna finally learns why he has spent so much of the game alone.",
      source: episode(10),
    },
    outcome:
      "Kirito tells Asuna about the Moonlit Black Cats. He had hidden his level from them and still holds himself responsible for their deaths.",
    spoilerScope: "Episodes 3 and 10",
    still: {
      url: chronology + "assets/img/visual/img_20.jpg",
      alt: "Kirito tries on the white and red uniform of the Knights of the Blood Oath in Algade.",
      source: chronology,
    },
  },
  {
    number: 74,
    label: "The Gleam Eyes",
    scene: {
      title: "The Gleam Eyes",
      work: "Episode 9 · The Blue-Eyed Demon",
      art: sitePath("/art/floors/gleam-eyes"),
      alt: "The horned Gleam Eyes holds a broad sword over the raid party in a hall lit by blue flames.",
      description:
        "Kirito and Asuna retreat after their first glimpse of the boss. When soldiers from the Army enter the chamber, Asuna hears their cries and runs back in.",
      source: episode(9),
    },
    outcome:
      "Kirito draws his second sword. With Asuna and Klein buying him time, he uses Dual Blades to defeat The Gleam Eyes.",
    spoilerScope: "Episode 9",
    still: {
      url: "https://www.swordart-onlineusa.com/aincrad/assets/img/story/pic/9_pic1.jpg",
      alt: "A close-up of The Gleam Eyes in the seventy-fourth floor’s boss chamber.",
      source: episode(9).url,
    },
  },
  {
    number: 75,
    label: "The Skull Reaper",
    scene: {
      title: "The Skull Reaper",
      work: "Episodes 13 and 14 · Aincrad",
      art: sitePath("/art/floors/skull-reaper"),
      alt: "The Skull Reaper hangs from the ceiling, its two front scythes poised above the raid party.",
      description:
        "The raid leaves Collinia together. Inside the chamber, the doors close and the danger comes from overhead. Teleport crystals cannot get the party out.",
      source: episode(14),
    },
    outcome:
      "After the Skull Reaper falls, Kirito exposes Heathcliff as Kayaba. Their duel ends the original game on 7 November 2024.",
    spoilerScope: "The ending of the Aincrad arc",
    still: {
      url: chronology + "assets/img/visual/img_29.jpg",
      alt: "Klein and Agil greet the others in Collinia before the floor 75 raid.",
      source: chronology,
    },
  },
  {
    number: 100,
    label: "Ruby Palace",
    scene: {
      title: "The Ruby Palace",
      work: "Sword Art Online the Movie · Ordinal Scale",
      art: sitePath("/art/floors/ruby-palace"),
      alt: "A crimson palace rises above the last inhabited tier of the floating castle.",
      description:
        "The palace crowns Aincrad’s hundredth floor. It is the destination Kayaba sets for the players at the start of the game.",
      source: { title: "Official film site", url: "https://sao-movie.net/us/" },
    },
    outcome:
      "The original game ends on floor 75. Kirito and his friends enter the summit palace later in Ordinal Scale.",
    spoilerScope: "Aincrad and Ordinal Scale",
  },
];

export function floorURL(number: number, asuna = false, model = false) {
  if (!number) return sitePath("/atlas/");
  const query = new URLSearchParams({ floor: String(number) });
  if (asuna) query.set("perspective", "asuna");
  if (model) query.set("view", "model");
  return sitePath(`/atlas/?${query}`);
}
