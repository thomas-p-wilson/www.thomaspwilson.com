import { Shapes } from "lucide-react";
import SimpleProjectListPage from "./SimpleProjectListPage";
import { miscProjects } from "@/data/misc-projects";

export default function Misc() {
  return (
    <SimpleProjectListPage
      title="Misc"
      titleAccent="Projects"
      description="Interactive odds and ends, charts and references that didn't fit anywhere else."
      icon={Shapes}
      items={miscProjects}
      emptyMessage="Nothing published here yet — check back soon."
      basePath="/projects/misc"
    />
  );
}
