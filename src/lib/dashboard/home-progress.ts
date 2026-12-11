import type { TerritoryProgressSummary } from "@/lib/api/annual-progress-summary";
import type { OperationsDashboardScope } from "@/lib/api/operations-dashboard";
import type { ProgressLevel, ProgressNode } from "@/lib/annual-rankings/progress-scope";
import { recognizedCount } from "@/lib/annual-rankings/progress-scope";

/**
 * Inicio's scope as a node of «Progreso anual». A coordinator's set of clubs
 * has no territory node: no band.
 */
export function progressNodeForScope(scope: OperationsDashboardScope): ProgressNode | null {
  const ancestor = (level: "division" | "union") => scope.path.find((node) => node.level === level)?.id;
  switch (scope.level) {
    case "all":
      return { level: "all" };
    case "division":
      return scope.id ? { level: "division", divisionId: scope.id } : null;
    case "union":
      return scope.id ? { level: "union", unionId: scope.id, divisionId: ancestor("division") } : null;
    case "local_field":
      return scope.id
        ? {
            level: "local_field",
            localFieldId: scope.id,
            unionId: ancestor("union"),
            divisionId: ancestor("division"),
          }
        : null;
    default:
      return null;
  }
}

export type HomeProgressFiguresResult = {
  recognized: number;
  none: number;
  noFolder: number;
  total: number;
};

/**
 * Figures of the node from the territory summary. A super admin looking at a
 * division reads it with `scope=all` (R10), so its row is one of `rows`; every
 * other read answers for the node in `parent`.
 */
export function progressFiguresForNode(
  summary: TerritoryProgressSummary,
  node: ProgressNode,
  root: ProgressLevel,
): HomeProgressFiguresResult | null {
  const source =
    node.level === "division" && root === "all"
      ? summary.rows.find((row) => row.level === "division" && row.id === node.divisionId)
      : summary.parent;
  if (!source) return null;
  return {
    recognized: recognizedCount(source.by_tier),
    none: source.by_tier?.none ?? 0,
    noFolder: source.without_evaluated_folder_count,
    total: source.sections_count,
  };
}
