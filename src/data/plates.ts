export const plates = [
  {
    file: "exterior",
    name: "The floating castle",
    type: "Exterior view",
    title: "Aincrad",
    japanese: "アインクラッド",
    description:
      "A hundred floors of steel and stone, suspended in an endless sky. A tribute to the world of Sword Art Online.",
    alt: "The terraced iron castle of Aincrad floats above a sea of clouds at sunset.",
    floor: null,
  },
  {
    file: "first-floor",
    name: "Town of Beginnings",
    type: "Floor 01",
    title: "Beginnings",
    japanese: "はじまりの街",
    description:
      "The adventure begins on the lowest floor, in a town square where ten thousand players first entered a new world.",
    alt: "Warm light falls across a stone town square beneath the underside of the next floor.",
    floor: 1,
  },
  {
    file: "woodland",
    name: "The lakeside cabin",
    type: "Floor 22",
    title: "The cabin",
    japanese: "第二十二層",
    description:
      "Beyond Coral City, the forest opens onto a quiet lake. A small wooden cabin stands along its shore.",
    alt: "A timber cabin beside a forest lake, with lamplight reflected in the water.",
    floor: 22,
  },
] as const;
