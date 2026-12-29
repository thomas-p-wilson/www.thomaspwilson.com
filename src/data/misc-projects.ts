import type { SimpleProject } from "@/pages/projects/SimpleProjectListPage";

/** Interactive odds and ends that aren't games or calculators. A `slug` links to /projects/misc/{slug}. */
export const miscProjects: SimpleProject[] = [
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
    id: "snowmaking-wet-bulb",
    slug: "snowmaking-wet-bulb",
    title: "Snowmaking Wet-Bulb Chart",
    description:
      "Wet-bulb temperature by air temperature and humidity, colour-coded for snowmaking, with and without " +
      "ice-nucleating protein.",
    technologies: ["React", "TypeScript"],
  },
  {
    id: "air-filter-classes",
    slug: "air-filter-classes",
    title: "Air Filter Class Comparison",
    description:
      "One table lining up air filter classes across ISO 16890, EN 779, ASHRAE MERV, ISO 29461, EN 1822 and " +
      "ISO 29463, from coarse pre-filters to ULPA.",
    technologies: ["React", "TypeScript"],
  },
];
