import Layout from "./Layout";
import Home from "./Home";
import Projects from "./Projects";
import CalculatorsList from "./projects/Calculators";
import Physical from "./projects/Physical";
import Gaming from "./projects/Gaming";
import ShapezSpeedrun from "./projects/gaming/ShapezSpeedrun";
import ShapezSaveEditor from "./projects/gaming/ShapezSaveEditor";
import FtlSaveEditor from "./projects/gaming/FtlSaveEditor";
import Misc from "./projects/Misc";
import PiPrecision from "./projects/misc/PiPrecision";
import SnowmakingWetBulb from "./projects/misc/SnowmakingWetBulb";
import AirFilterClasses from "./projects/misc/AirFilterClasses";
import Resume from "./Resume";
import UnitConverter from "./UnitConverter";
import ResistiveElementSizing from "./ResistiveElementSizing";
import Mortgage from "./calculators/Mortgage";
import Retirement from "./calculators/Retirement";
import CalculatorPage from "@/components/calculators/CalculatorPage";
import PhysicalProjectPage from "./projects/PhysicalProjectPage";
import { genericCalculatorSpecs } from "@/data/calculator-specs";
import { physicalProjects } from "@/data/physical-projects";
import { useEffect } from "react";
import { BrowserRouter as Router, Navigate, Route, Routes, useLocation } from "react-router-dom";

function ScrollToTop() {
  const { pathname } = useLocation();
  // biome-ignore lint/correctness/useExhaustiveDependencies: pathname is the intentional trigger to re-run on navigation
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function Pages() {
  return (
    <Router>
      <ScrollToTop />
      <Layout>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/resume" element={<Resume />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/projects/physical" element={<Physical />} />
          {physicalProjects.map((project) => (
            <Route
              key={project.slug}
              path={`/projects/physical/${project.slug}`}
              element={<PhysicalProjectPage project={project} />}
            />
          ))}
          <Route path="/projects/gaming" element={<Gaming />} />
          <Route path="/projects/gaming/shapez-speedrun" element={<ShapezSpeedrun />} />
          <Route path="/projects/gaming/shapez-save-editor" element={<ShapezSaveEditor />} />
          <Route path="/projects/gaming/ftl-save-editor" element={<FtlSaveEditor />} />
          <Route path="/projects/misc" element={<Misc />} />
          <Route path="/projects/misc/pi-precision" element={<PiPrecision />} />
          <Route path="/projects/misc/snowmaking-wet-bulb" element={<SnowmakingWetBulb />} />
          <Route path="/projects/misc/air-filter-classes" element={<AirFilterClasses />} />
          {/* Old addresses from before Misc was split out of Gaming and Calculators. */}
          <Route path="/projects/gaming/pi-precision" element={<Navigate to="/projects/misc/pi-precision" replace />} />
          <Route path="/projects/calculators/snowmaking-wet-bulb" element={<Navigate to="/projects/misc/snowmaking-wet-bulb" replace />} />
          <Route path="/projects/calculators" element={<CalculatorsList />} />
          <Route path="/projects/calculators/unit-converter" element={<UnitConverter />} />
          <Route path="/projects/calculators/resistive-element-sizing" element={<ResistiveElementSizing />} />
          <Route path="/projects/calculators/mortgage" element={<Mortgage />} />
          <Route path="/projects/calculators/retirement" element={<Retirement />} />
          {genericCalculatorSpecs.map((spec) => (
            <Route
              key={spec.slug}
              path={`/projects/calculators/${spec.slug}`}
              element={<CalculatorPage spec={spec} />}
            />
          ))}
        </Routes>
      </Layout>
    </Router>
  );
}
