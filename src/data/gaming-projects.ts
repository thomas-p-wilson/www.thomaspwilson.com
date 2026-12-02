export interface GamingProject {
  id: string;
  title: string;
  description: string;
  /** Combined with /projects/gaming/ to build this project's own page. Mutually exclusive with `url`. */
  slug?: string;
  url?: string;
  technologies?: string[];
}

// A good future candidate: the Big Pharma save-file calculator/simulator
// built in origin/2021-rework and origin/2022 — a real, well-built
// ingredient/effect/product-line engine for the video game Big Pharma,
// never ported forward into this rewrite.
export const gamingProjects: GamingProject[] = [
  {
    id: "pi-precision",
    slug: "pi-precision",
    title: "How Much Pi Do You Need?",
    description:
      "Truncate pi to as few or as many digits as you like and watch the resulting position error ripple across " +
      "the solar system — from Mercury out to the edge of the observable universe.",
    technologies: ["React", "TypeScript", "decimal.js"],
  },
  {
    id: "shapez-speedrun",
    slug: "shapez-speedrun",
    title: "shapez: Level 12 in 30 Minutes",
    description:
      "A speedrun checklist and split timer for the shapez Speedrun Master achievement: every goal from level 1 to 12, " +
      "how to build each shape, and how many machines it takes to keep pace.",
    technologies: ["React", "TypeScript"],
  },
  {
    id: "shapez-save-editor",
    slug: "shapez-save-editor",
    title: "shapez Save Editor",
    description:
      "Edit a shapez save in your browser: level, upgrades, delivered shapes, pinned shapes and map markers. " +
      "A web rebuild of an old, archived desktop save editor, updated for the game's current save format.",
    technologies: ["React", "TypeScript", "lz-string"],
  },
  {
    id: "ftl-save-editor",
    slug: "ftl-save-editor",
    title: "FTL Save Editor",
    description:
      "Change the hull, fuel, missiles, drone parts, scrap and reactor power of an FTL: Faster Than Light run " +
      "in your browser. A rebuild of an old side project of mine.",
    technologies: ["React", "TypeScript"],
  },
];
