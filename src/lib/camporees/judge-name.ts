import type { CamporeeJudge } from "@/lib/api/camporee-scoring";

/** How a judge is named on screen: `name` alone is only the first name. */
export function camporeeJudgeName(judge: Pick<CamporeeJudge, "full_name" | "name">): string | null {
  return judge.full_name?.trim() || judge.name || null;
}
