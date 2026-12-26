/**
 * The site as it stood at a commit, rebuilt from that commit and photographed.
 * An email address (971a76b) and a postcode (b61b3ee) are blocked out in the picture.
 * `hash` must be in commits.json; each picture stands until the next one's commit.
 */
export interface Shot {
  hash: string;
  name: string;
  src: string;
  alt: string;
}

export const SHOTS: Shot[] = [
  {
    hash: "d73dc61",
    name: "The page you scribble on",
    src: "/making/evolution/d73dc61.webp",
    alt: "A white page with three pen scribbles, the name Kiruk, and loose handwritten words in Tamil and English around the edges",
  },
  {
    hash: "dd34b6a",
    name: "The desk",
    src: "/making/evolution/dd34b6a.webp",
    alt: "A ruled notebook page with notes that have been dragged around, a strip of tape, a coffee stain and a toolbar",
  },
  {
    hash: "971a76b",
    name: "The first eras: the desk in 1995",
    src: "/making/evolution/971a76b.webp",
    alt: "The same desk recoloured for 1995: yellow capitals and a yellow to pink note on a purple grid, with an era slider at level 5 of 22",
  },
  {
    hash: "948fa80",
    name: "The detective game",
    src: "/making/evolution/948fa80.webp",
    alt: "A green on black case file headed Subject: Kiruk, with a mission bar, objectives, points and a pixel photo of Arun",
  },
  {
    hash: "26114e6",
    name: "The three hats",
    src: "/making/evolution/26114e6.webp",
    alt: "A green terminal page that says Hey, I'm Arun, with a pixel character in a green hat and three buttons: designer, bridge, developer",
  },
  {
    hash: "f54d93b",
    name: "The page in two halves",
    src: "/making/evolution/f54d93b.webp",
    alt: "The home page torn down the middle: handwriting on ruled paper on the left, a green terminal on the right, and one pixel character standing on the tear",
  },
  {
    hash: "0348db0",
    name: "A different site for each era: 1995",
    src: "/making/evolution/0348db0.webp",
    alt: "The 1995 home page: Welcome to Kiruk in pink and blue letters on a starry sky, with a scrolling banner, a globe and a rate my site row of stars",
  },
  {
    hash: "c8bc74f",
    name: "The shader eye, looking at the pointer",
    src: "/making/evolution/c8bc74f.webp",
    alt: "One huge eye with a green iris fills the screen, a terminal reflected in it, and 1970 on a dial of years below",
  },
  {
    hash: "b4fc797",
    name: "The 3D eye on a 1970 tube",
    src: "/making/evolution/b4fc797.webp",
    alt: "A lifelike eye with lashes, drawn in green lines on a curved screen, a block cursor in its pupil",
  },
  {
    hash: "b61b3ee",
    name: "Home inside the tube",
    src: "/making/evolution/b61b3ee.webp",
    alt: "The 1970 home on a curved green screen: Kiruk Station, seven research records, each with a small drawing",
  },
];
