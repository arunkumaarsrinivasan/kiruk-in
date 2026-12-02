import type { AtlasChapter } from "@/components/work-showcase/atlas/Atlas";
import type { AtlasData } from "@/components/work-showcase/atlas/layout";

/**
 * The Square Bridge Figma file's "Reference" page as an atlas: every frame on
 * it, from the notebook sketches through two early iterations to the brand
 * and the three products. Tiles were cut from Figma renders of the page by
 * scripts/work-intake/atlas.cjs, with every photo in a screen blurred (they
 * are stock placeholders of real people), then packed into sprite sheets by
 * scripts/work-intake/atlas-sprites.cjs, which also gives `sprite` and
 * `sheetCols` below. Clusters follow the page's own
 * sections; a link joins two clusters where one led to or feeds the other.
 */
export const SB_ATLAS: AtlasData = {
  base: "/work/square-bridge/atlas",
  // the three products wear the colours their screens do; the rest stay quiet
  colors: { process: "#8a8a84", brand: "#121d26", link: "#ebe30d", quest: "#f2935c", pick: "#66805d", states: "#c9c9c2" },
  anchors: {
    process: [-720, 60],
    brand: [-300, -160],
    link: [-280, 220],
    quest: [200, -160],
    pick: [240, 220],
    states: [660, 30],
  },
  clusters: [
    { id: "sketches", label: "sketches", group: "process", cell: "sketch", note: "The notebook pages, photographed: maps, flows, personas, first wireframes and logo studies.", tiles: [[640,902],[640,871],[640,898],[640,888],[640,892],[640,889],[640,897],[640,898],[640,880],[640,890],[640,898],[640,893],[640,885],[640,890],[640,880],[640,881],[640,902],[640,866],[640,896],[640,863],[640,898],[640,877],[640,873],[640,899],[640,910],[640,899],[640,913],[640,865],[640,901],[640,777],[640,900],[640,796]], sprite: [0, 0, 11], sheetCols: 13 },
    { id: "first-iteration", label: "first-iteration", group: "process", cell: "screen", note: "The first pass, then called Freshpick: a light dashboard with a yellow accent.", tiles: [[640,455],[640,455],[640,455],[640,455],[640,455],[640,455]], sprite: [418, 0, 4], sheetCols: 6 },
    { id: "next-iteration", label: "next-iteration", group: "process", cell: "screen", note: "The second pass: a dark bar along the top and a yellow switcher between the products.", tiles: [[640,455],[640,455],[640,455],[640,840],[640,455],[640,455],[640,455],[640,840],[640,455],[640,455]], sprite: [690, 0, 4], sheetCols: 7 },
    { id: "marks", label: "marks", group: "brand", cell: "mark", note: "Marks for SNS Square's products, Bridge, Link, Quest, Pick, Pilot, Pulse and Nexus, in colour, white and black.", tiles: [[457,457],[457,457],[457,457],[457,457],[640,437],[457,457],[457,457],[457,457],[457,457],[457,457],[457,457],[457,457],[640,437],[457,457],[457,457],[457,457],[640,640],[457,457],[457,457],[457,457],[457,457],[457,457],[457,457],[457,457]], sprite: [962, 0, 8], sheetCols: 10 },
    { id: "brand-books", label: "brand-books", group: "brand", cell: "sheet", note: "Brand sheets for Square Link, Square Pilot and Square Pulse: the mark, its ideation, colour and type.", tiles: [[295,1400],[470,1400],[470,1400]], sprite: [1346, 0, 3], sheetCols: 3 },
    { id: "landing", label: "landing", group: "brand", cell: "screen", note: "The Square Bridge site: landing pages, blog, contact and about.", tiles: [[640,360],[392,1400],[392,1400],[583,1400],[640,631],[583,1400],[640,360],[640,360],[640,360]], sprite: [1460, 0, 4], sheetCols: 7 },
    { id: "link-onboarding", label: "link-onboarding", group: "link", cell: "screen", note: "Square Link sign-up for students: sign-in, a one-time code, personal and education details, help.", tiles: [[566,319],[566,319],[566,319],[566,319],[566,319],[566,319],[566,319],[566,319],[566,319],[561,317],[561,317],[566,319],[566,319],[561,317],[566,292],[566,319],[566,319],[566,319],[566,319],[566,319],[566,319],[566,319]], sprite: [0, 162, 6], sheetCols: 7 },
    { id: "link-profile", label: "link-profile", group: "link", cell: "screen", note: "The student profile and portfolio, built around the skills radar.", tiles: [[561,317],[566,1078],[566,1078],[566,1078],[566,1078],[566,1078],[561,317],[561,502],[561,317],[561,317],[561,317],[561,317],[558,317],[566,319],[558,317],[558,317],[558,317],[561,317],[566,1136],[566,1078],[566,319],[566,319],[566,428],[566,428]], sprite: [408, 162, 7], sheetCols: 7 },
    { id: "quest-onboarding", label: "quest-onboarding", group: "quest", cell: "screen", note: "Square Quest sign-up for a placement officer, and the college's details.", tiles: [[438,246],[438,246],[438,246],[165,175],[438,246],[438,246],[438,246],[438,246],[438,246],[438,246],[165,175],[438,246],[438,246],[438,246],[438,226],[438,246],[438,246],[438,246]], sprite: [884, 162, 6], sheetCols: 7 },
    { id: "quest-dashboard", label: "quest-dashboard", group: "quest", cell: "screen", note: "The placement officer's home: bookings, students, dashboards and quick access.", tiles: [[438,246],[438,246],[438,246],[438,246],[438,246],[438,246],[438,246],[438,246],[438,246],[438,246],[438,315],[438,246],[438,246],[438,261],[438,246],[438,344],[438,246],[438,246],[438,246],[438,246],[438,246],[438,249],[438,654],[438,261],[438,410],[438,330],[438,246],[438,246],[438,246],[438,246],[438,261],[438,344],[137,248],[438,246],[438,246],[438,246],[438,246],[438,298],[438,246],[438,246],[438,246],[438,261],[438,246],[438,246]], sprite: [1292, 162, 9], sheetCols: 7 },
    { id: "quest-jobs", label: "quest-jobs", group: "quest", cell: "screen", note: "Job requests from companies, and the jobs the college manages.", tiles: [[438,261],[438,286],[267,395],[438,286],[438,261],[438,261],[438,261],[438,261],[438,286],[438,261],[438,232],[438,261],[438,232],[438,232],[438,261],[438,255],[438,261],[438,232],[438,232]], sprite: [0, 372, 6], sheetCols: 7 },
    { id: "quest-students", label: "quest-students", group: "quest", cell: "screen", note: "Students, shared features, the email template and booking.", tiles: [[438,334],[438,225],[438,248],[438,246],[438,246],[438,348],[438,246],[438,246],[438,246],[438,249],[438,334],[438,248],[438,246]], sprite: [408, 372, 5], sheetCols: 7 },
    { id: "quest-settings", label: "quest-settings", group: "quest", cell: "screen", note: "Settings and FAQ.", tiles: [[438,246],[438,246],[438,246],[438,246],[438,246],[438,246],[438,246],[438,246],[438,246],[438,246],[438,246],[438,246],[438,794],[438,246],[438,246],[438,246],[438,246],[185,142],[438,246],[185,117],[438,246],[438,246],[438,246],[438,246],[438,246],[438,246],[204,115],[204,215],[204,154]], sprite: [748, 372, 7], sheetCols: 7 },
    { id: "pick-onboarding", label: "pick-onboarding", group: "pick", cell: "screen", note: "Square Pick sign-up for a recruiter's team.", tiles: [[438,246],[438,246],[438,246],[438,246],[438,330],[438,291],[438,246]], sprite: [1224, 372, 4], sheetCols: 7 },
    { id: "pick-dashboard", label: "pick-dashboard", group: "pick", cell: "screen", note: "The recruiter's home and main screens.", tiles: [[438,283],[438,253],[438,253],[126,112],[132,139],[438,246],[438,246],[140,248],[438,246],[438,246],[438,246],[438,246],[438,246],[438,246],[438,246],[438,316],[438,244],[438,246],[438,246],[438,246],[438,246],[438,246],[438,246],[438,246],[438,246],[438,261],[438,246],[247,1400],[438,353],[438,268],[438,268],[438,443],[438,427],[438,427],[438,427],[438,246],[180,69],[438,246],[438,246],[438,246],[438,246],[438,246],[438,446],[438,259],[438,487],[305,165],[438,224],[438,259],[438,246],[438,446],[438,246],[438,259],[438,261],[208,97],[438,259]], sprite: [0, 582, 10], sheetCols: 7 },
    { id: "pick-jobs", label: "pick-jobs", group: "pick", cell: "screen", note: "Posting a job, sending it to colleges, inviting a college.", tiles: [[438,246],[438,283],[438,246],[438,259],[438,259],[438,259],[438,246],[438,425],[438,343],[438,283],[438,246],[236,415],[438,246],[438,323],[438,283],[438,246],[438,283],[438,246],[181,168],[438,246],[438,246],[438,259],[438,246],[438,246],[438,246],[438,247],[438,246],[438,261],[438,246],[438,261],[438,261]], sprite: [680, 582, 8], sheetCols: 7 },
    { id: "pick-interviews", label: "pick-interviews", group: "pick", cell: "screen", note: "Interview rounds, adding a round, chat and booking.", tiles: [[438,246],[438,330],[438,253],[438,253],[438,253],[438,253],[438,268],[438,268],[438,268],[438,246],[438,246],[438,259],[438,246],[438,246],[438,253],[438,253],[438,253],[438,291],[438,268],[438,246],[438,246],[438,291],[438,253],[438,253],[438,246],[438,291],[438,268],[438,253],[438,291],[438,253],[438,291],[438,291],[438,259],[438,259],[438,259],[438,259],[438,259],[438,291]], sprite: [1224, 582, 8], sheetCols: 7 },
    { id: "pick-team", label: "pick-team", group: "pick", cell: "screen", note: "Hiring managers, and assigning HR to a job.", tiles: [[438,246],[438,246],[438,246],[438,246],[438,246],[438,256],[438,246],[438,246],[208,77],[438,246],[438,246],[208,73]], sprite: [0, 834, 5], sheetCols: 7 },
    { id: "empty-states", label: "empty-states", group: "states", cell: "screen", note: "Empty states for Quest and Pick, before there is anything to show.", tiles: [[438,246],[438,344],[438,246],[438,246],[438,261],[438,246],[438,261],[438,246],[438,261],[438,286],[438,246],[438,232],[438,246],[438,246],[438,261],[438,246],[438,344],[438,344],[438,261],[438,246],[438,261],[438,344],[438,246],[438,261],[438,261],[438,253],[438,244],[438,246],[438,259],[438,246],[438,246],[438,246],[438,246],[438,246],[438,261],[438,244],[438,243],[438,246],[438,246],[438,246],[438,244],[438,246]], sprite: [340, 834, 9], sheetCols: 7 },
  ],
  links: [
    ["sketches", "first-iteration"],
    ["first-iteration", "next-iteration"],
    ["next-iteration", "link-profile"],
    ["next-iteration", "quest-dashboard"],
    ["next-iteration", "pick-dashboard"],
    ["sketches", "marks"],
    ["marks", "brand-books"],
    ["marks", "landing"],
    ["landing", "link-onboarding"],
    ["brand-books", "link-onboarding"],
    ["marks", "quest-onboarding"],
    ["marks", "pick-onboarding"],
    ["link-onboarding", "link-profile"],
    ["link-profile", "quest-students"],
    ["quest-onboarding", "quest-dashboard"],
    ["quest-dashboard", "quest-jobs"],
    ["quest-dashboard", "quest-students"],
    ["quest-dashboard", "quest-settings"],
    ["pick-onboarding", "pick-dashboard"],
    ["pick-dashboard", "pick-jobs"],
    ["pick-dashboard", "pick-interviews"],
    ["pick-dashboard", "pick-team"],
    ["quest-jobs", "pick-jobs"],
    ["empty-states", "quest-dashboard"],
    ["empty-states", "pick-dashboard"],
  ],
};

export const SB_ATLAS_CHAPTERS: AtlasChapter[] = [
  { id: "process", label: "Process", groups: ["process"], note: "Paper first, then two passes in Figma before the final screens. The first one still went by Freshpick." },
  { id: "brand", label: "Brand", groups: ["brand"], note: "One family of marks for SNS Square's products, a sheet for each, and the site that introduces them." },
  { id: "link", label: "Square Link", groups: ["link"], note: "For students: sign up with a college email, then build a profile that proves each skill." },
  { id: "quest", label: "Square Quest", groups: ["quest", "states"], note: "For placement officers: the college, its students, company requests and bookings in one place." },
  { id: "pick", label: "Square Pick", groups: ["pick", "states"], note: "For recruiters: post a job, reach colleges, run the interview rounds." },
];
