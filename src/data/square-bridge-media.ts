/**
 * Square Bridge's real material, taken from the project's Figma file
 * ("Finalized Screen - Square Bridge"): the notebook pages the product was
 * worked out on, and two recordings. Each caption says only what its page
 * shows. The files are exported by scripts/work-intake/sketches.cjs.
 */

export interface SketchPage {
  /** Path under `public/`. */
  src: string;
  width: number;
  height: number;
  /** What is on the page, for anyone who cannot see it. */
  alt: string;
  caption: string;
}

const at = (name: string) => `/work/square-bridge/${name}.webp`;

export const SB_SKETCHES: SketchPage[] = [
  {
    src: at("01-product-map"),
    width: 1172,
    height: 1600,
    alt: "A notebook page with a tree: SNS Square at the top, then Square Bridge, branching into Square Link, Square Pick and Square Quest, with notes under each.",
    caption: "The product map. Square Bridge splits into Square Link, Square Pick and Square Quest, with what each one needs written under it.",
  },
  {
    src: at("02-phases"),
    width: 1141,
    height: 1600,
    alt: "A handwritten plan: task one is the logos, then phases for the student, placement officer and company screens, then integration.",
    caption: "The plan on one page: the logos first, then the student, placement officer and company screens in phases, then integration.",
  },
  {
    src: at("03-empathy-map"),
    width: 1141,
    height: 1600,
    alt: "An empathy map in four quarters, does, feel, think and say, above a journey map with a small face drawn beside each step.",
    caption: "An empathy map for a college trying the product, and a journey map with a face for the mood at each step.",
  },
  {
    src: at("04-previous-workflow"),
    width: 1154,
    height: 1600,
    alt: "A flow sketch titled previous workflow: a WhatsApp group, a list of interested students, a spreadsheet, a shortlist, a company table, rounds one to N and a final list.",
    caption: "The workflow being replaced: a department WhatsApp group, a spreadsheet, a shortlist, then round after round.",
  },
  {
    src: at("05-whole-flow"),
    width: 1121,
    height: 1600,
    alt: "A flow chart in blue pen. A student goes from the landing page to sign-up, onboarding and a portfolio page; the placement officer follows the same steps into a web app.",
    caption: "The whole flow so far. A student goes from the landing page to sign-up, onboarding and a portfolio. The placement officer takes the same steps into a web app.",
  },
  {
    src: at("06-student-onboarding"),
    width: 1186,
    height: 1600,
    alt: "Three small screens in a row for a sign-up with a magic link, then two outcome screens drawn as a smiling face and a sad face.",
    caption: "Student onboarding with a magic link: a user name, then a full name and college email, then a one-time code. Verified and not verified are drawn as two faces.",
  },
  {
    src: at("07-sign-up-scenarios"),
    width: 1168,
    height: 1600,
    alt: "Six small form sketches joined by arrows, each with a note about a full name or an email address that the form should refuse.",
    caption: "What can go wrong at sign-up: a name too long or too short, a personal email where the college one is needed, an address already in use.",
  },
  {
    src: at("08-profile-sections-and-components"),
    width: 1151,
    height: 1600,
    alt: "Three columns headed personal information, skills and academics, and projects, above a ticked list of components and drawings of a text field and a password field.",
    caption: "What a student profile holds, in three columns. Below it, the component list ticked off beside the anatomy of a text field and a password field.",
  },
  {
    src: at("09-home-screen-flow"),
    width: 1152,
    height: 1600,
    alt: "A flow of five boxes leading to a home screen, a wireframe of that screen, and a handwritten list of what a user needs when opening it.",
    caption: "The home screen: how a user reaches it, a first wireframe, and a list of what someone needs on opening it.",
  },
  {
    src: at("10-home-screen-map"),
    width: 1142,
    height: 1600,
    alt: "A tree from a box marked home screen: logo, search bar, notification, recent board, link, booking and message, each with an arrow to what it opens. Rough block layouts below.",
    caption: "Every item on the home screen and where it leads, above rough block layouts.",
  },
  {
    src: at("11-dynamic-bar"),
    width: 1139,
    height: 1600,
    alt: "Two long rounded bars drawn in pen, the lower one with a small home tab and the words of a greeting inside it.",
    caption: "The dynamic bar: a navigation bar that names the screen and greets the user.",
  },
  {
    src: at("12-officer-home"),
    width: 1137,
    height: 1600,
    alt: "A fuller wireframe of a home screen: a navigation bar, a quick access tile holding three icons and a plus, a ring marked seventy percent, and a messages column.",
    caption: "A later home screen. The navigation bar, the quick access tile with its plus, the profile ring and the messages are all here.",
  },
  {
    src: at("13-proof-of-work-and-quick-access"),
    width: 1148,
    height: 1600,
    alt: "A flow from a student's portfolio page to a checklist, and below it a rounded panel holding one square and three circles with a small label under the first.",
    caption: "Proof of work: a student's portfolio page feeds a checklist. At the bottom, an early drawing of the quick access panel.",
  },
  {
    src: at("14-college-profile-contents"),
    width: 1184,
    height: 1600,
    alt: "A handwritten list for a college profile: vision and mission, rankings, accreditation, departments, students in each stream, a gallery. Below a line, a question in blue pen.",
    caption: "What a college profile should carry. Under the line, the question the placement officer's screen has to answer: what does he or she need to see?",
  },
  {
    src: at("15-logo-studies"),
    width: 1164,
    height: 1600,
    alt: "Pencil logo studies: the word SQUARE in rounded letters, several small square marks, and a rounded square holding a pattern of circles.",
    caption: "Logo studies for SNS Square and Square Bridge: the lettering, small square marks, and a mark built from the fruit of life pattern.",
  },
  {
    src: at("16-mark-and-feature-table"),
    width: 1146,
    height: 1600,
    alt: "Cube-shaped logo studies in pencil above a three-column table with ticks and crosses, headed students, college and companies.",
    caption: "Cube studies for the Square Pilot mark, above a table of which features go to students, colleges and companies.",
  },
];
