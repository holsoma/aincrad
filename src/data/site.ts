export interface FloorRecord {
  number: number;
  name: string;
  description: string;
  spoiler: { scope: string; text: string };
  source: { title: string; url: string };
}

const chronology = {
  title: "Official Sword Art Online chronology",
  url: "https://www.swordart-onlineusa.com/chronology/",
};

export const floors: FloorRecord[] = [
  {
    number: 1,
    name: "Town of Beginnings",
    description:
      "On launch day, players gather in the town square. Here, game designer Akihiko Kayaba tells them what it will take to leave Aincrad.",
    spoiler: {
      scope: "Episode 2",
      text: "A month later, the first floor still stands. Kirito and Asuna join the raid on Illfang the Kobold Lord to open the way to floor two.",
    },
    source: chronology,
  },
  {
    number: 22,
    name: "Lakeside cabin",
    description:
      "Outside Coral City, anglers gather by a lake. The woods nearby shelter a log cabin, far below the floors where the raiding parties fight.",
    spoiler: {
      scope: "Episode 11",
      text: "Kirito and Asuna make their home here. Following a report of a ghost in the woods, they find a lost child named Yui.",
    },
    source: chronology,
  },
  {
    number: 50,
    name: "Algade",
    description:
      "Halfway up the castle lies the town of Algade. Kirito comes here to visit Agil, an axe fighter who also runs a shop.",
    spoiler: {
      scope: "Episode 10",
      text: "In Algade, Kirito puts on the uniform of the Knights of the Blood Oath. He tells Asuna what happened to the last guild he joined.",
    },
    source: chronology,
  },
  {
    number: 74,
    name: "The boss chamber",
    description:
      "At the end of this floor’s labyrinth, Kirito and Asuna find the doors to the boss chamber. The Gleam Eyes waits inside.",
    spoiler: {
      scope: "Episode 9",
      text: "With a party trapped in the chamber, Kirito draws his second sword. The other players see his Dual Blades skill for the first time.",
    },
    source: chronology,
  },
  {
    number: 75,
    name: "Collinia",
    description:
      "Players gather at Collinia’s teleport gate before the raid. In the labyrinth beyond the town, teleport crystals no longer offer a way out of the boss chamber.",
    spoiler: {
      scope: "Episode 14 · Aincrad ending",
      text: "After the Skull Reaper falls, Kirito identifies Heathcliff as Kayaba. Their duel ends the game on 7 November 2024.",
    },
    source: chronology,
  },
  {
    number: 100,
    name: "Ruby Palace",
    description:
      "A red palace crowns the hundredth floor. On launch day, this summit is the last destination standing between the players and home.",
    spoiler: {
      scope: "Aincrad ending and Ordinal Scale",
      text: "The original players win their freedom on floor 75. Kirito and his friends reach the Ruby Palace in the later events of Ordinal Scale.",
    },
    source: {
      title: "Ordinal Scale · official film site",
      url: "https://sao-movie.net/us/",
    },
  },
];
