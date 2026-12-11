import type { Activity } from "@/lib/api/activities";

export function activityAudienceText(
  activity: Activity,
  labels: { all: string; board: string; classes: string },
): string {
  if (activity.audience === "board") return labels.board;
  if (activity.audience === "classes") {
    const names = (activity.audience_classes ?? [])
      .map((item) => item.name.trim())
      .filter((name) => name.length > 0);
    if (names.length > 0) return names.join(", ");
    return labels.classes;
  }
  return labels.all;
}
