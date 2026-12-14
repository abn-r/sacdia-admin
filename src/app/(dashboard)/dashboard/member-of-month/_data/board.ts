import type { MomBoardProps } from "@/components/member-of-month/mom-board";
import { getMomCoverage, listMomSections, type MomSectionsPage } from "@/lib/api/member-of-month";
import type { AuthUser } from "@/lib/auth/types";
import { readBoardState } from "@/lib/reports/board-url";
import { defaultMonthlyPeriod, formatPeriodParam, parsePeriodParam, type MonthlyPeriodRef } from "@/lib/reports/period";

import { BOARD_LIMIT, boardFailure, loadBoardYears, rootIsAll, type BoardLoad } from "../../reports/_data/board";

type Query = Record<string, string | string[] | undefined>;

/** Levels whose board lists every section (not the territory's children). */
const SECTION_LEVELS = new Set(["coordinator", "local_field", "club"]);

export async function loadMomBoard(user: AuthUser, query: Query): Promise<BoardLoad<MomBoardProps>> {
  const state = readBoardState(query);
  const periodRef: MonthlyPeriodRef = parsePeriodParam("monthly", state.period) ?? defaultMonthlyPeriod();
  const base = { year: periodRef.year, month: periodRef.month, ...(state.scope ? { scope: state.scope } : {}) };
  const page = state.page ?? 1;
  const view = state.view ?? "territory";

  try {
    const [years, coverage, attention] = await Promise.all([
      loadBoardYears(),
      getMomCoverage(base),
      listMomSections({ ...base, view: "attention", page: view === "attention" ? page : 1, limit: BOARD_LIMIT }),
    ]);
    let sections: MomSectionsPage | null = null;
    if (SECTION_LEVELS.has(coverage.scope.level)) {
      sections = await listMomSections({
        ...base,
        view: "all",
        page: view === "attention" ? 1 : page,
        limit: BOARD_LIMIT,
      });
    }
    return {
      status: "ok",
      props: {
        period: formatPeriodParam(periodRef),
        periodRef,
        years,
        view,
        page,
        scope: state.scope,
        rootIsAll: rootIsAll(user),
        coverage,
        attention,
        sections,
      },
    };
  } catch (error) {
    return boardFailure(error);
  }
}
