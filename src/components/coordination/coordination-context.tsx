"use client";

import { createContext, useContext } from "react";

import type {
  CoordinationAssignment,
  CoordinationCandidate,
  CoordinationDistrict,
  CoordinationFieldCoverage,
  CoordinationPerson,
  CoordinationZone,
} from "@/lib/api/coordination";
import type { Slot } from "@/lib/coordination/coverage";

/** What the assign dialog opens with: a slot already chosen (the gap you touched), a person, or «Reemplazar». */
export type AssignPreset = {
  slot?: Slot;
  /** Kind of scope picked without its details (e.g. «Asignar una sección»). */
  kind?: Slot["kind"];
  person?: CoordinationCandidate | (CoordinationPerson & { role_name?: string | null });
  /** Opened from «Reemplazar»: the assignment to replace. */
  replacing?: CoordinationAssignment;
};

export type CoordinationActions = {
  assign: (preset?: AssignPreset) => void;
  replace: (assignment: CoordinationAssignment) => void;
  terminate: (assignment: CoordinationAssignment) => void;
  editDates: (assignment: CoordinationAssignment) => void;
  openPerson: (userId: string) => void;
  createZone: (districtIds?: number[]) => void;
  renameZone: (zone: CoordinationZone) => void;
  zoneDistricts: (zone: CoordinationZone) => void;
  addToZone: (district: CoordinationDistrict) => void;
  toggleZone: (zone: CoordinationZone) => void;
  suggestGeneral: () => void;
  scrollToFree: () => void;
};

export type CoordinationFieldContextValue = {
  coverage: CoordinationFieldCoverage;
  /** `coordination.manage` and `can_manage` of this field: false paints no action at all. */
  manage: boolean;
  /** The viewer opens Usuarios (link «Dar el rol en Usuarios»). */
  canOpenUsers: boolean;
  actions: CoordinationActions;
};

const CoordinationFieldContext = createContext<CoordinationFieldContextValue | null>(null);

export const CoordinationFieldProvider = CoordinationFieldContext.Provider;

export function useCoordinationField(): CoordinationFieldContextValue {
  const value = useContext(CoordinationFieldContext);
  if (!value) throw new Error("useCoordinationField must be used inside CoordinationFieldProvider");
  return value;
}
