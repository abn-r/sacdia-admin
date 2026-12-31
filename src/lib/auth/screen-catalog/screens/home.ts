import type { ScreenDefinition } from "../types";

const DASHBOARD_READ = "dashboard:read";

export const homeScreens: ScreenDefinition[] = [
  {
    id: "home",
    surfaces: ["admin"],
    viewAny: { permissions: [DASHBOARD_READ] },
    capabilities: [],
  },
];
