import {
  circleGeometry, circularSegment, sphereGeometry, sphericalCap, boxVolume, cylinderSurfaceArea,
  cylinderVolume, parabolicSegment, paraboloidalCap,
} from "./geometry";
import { idealGasLaw, centrifugalForce, flywheel, massMomentOfInertia, spinCastRotation, weightFromMass } from "./physics";
import { loanPayment, effectiveInterestRate } from "./financial-simple";
import { wireGauge, helixSizing, kilnWattage, thermalMassStorage, materialMass } from "./materials";
import { solarPanels, chemicalStorage } from "./energy-domain";
import { telescopeMirror } from "./telescope";
import { tensionCalculator } from "./tension";
import { fuelEquivalence } from "./fuel-equivalence";
import { energyConversionChain } from "./energy-conversion-chain";
import type { CalculatorSpec } from "@/lib/calculator";

export type CalculatorGroup = "geometry" | "physics" | "materials" | "energy" | "weather" | "financial";

const tag = (group: CalculatorGroup, specs: CalculatorSpec[]) => specs.map((spec) => ({ ...spec, group }));

export const genericCalculatorSpecs: (CalculatorSpec & { group: CalculatorGroup })[] = [
  ...tag("geometry", [
    circleGeometry, circularSegment, sphereGeometry, sphericalCap, boxVolume, cylinderSurfaceArea,
    parabolicSegment, paraboloidalCap, cylinderVolume, telescopeMirror,
  ]),
  ...tag("physics", [
    idealGasLaw, centrifugalForce, flywheel, massMomentOfInertia, spinCastRotation, weightFromMass, tensionCalculator,
  ]),
  ...tag("financial", [loanPayment, effectiveInterestRate]),
  ...tag("materials", [wireGauge, helixSizing, kilnWattage, thermalMassStorage, materialMass]),
  ...tag("energy", [solarPanels, fuelEquivalence, energyConversionChain, chemicalStorage]),
];
