// Railway Infrastructure as Code for sacdia-admin.
// https://docs.railway.com/infrastructure-as-code
//
// Railway does not read this file on deploy. It is applied by hand with the
// Railway CLI (5.42.1 or newer) from a directory linked to the project and to
// ONE environment:
//
//   railway config plan     # preview the diff, changes nothing
//   railway config apply    # apply it, asks before anything destructive
//
// The project has two environments. `production` deploys the `main` branch,
// every other environment (preproduction, used for QA) deploys `preproduction`.
// Run plan/apply once per environment.
//
// This file is the `admin` partial. sacdia-backend holds the `api` partial of
// the same project (API and Redis) in its own .railway/railway.ts. A resource
// belongs to the partial that first applies it, so never declare the API here.
//
// Secrets and NEXT_PUBLIC_* values are set in the Railway dashboard, never in
// this file. NEXT_PUBLIC_* values are inlined at build time, so changing one
// needs a new deploy. `preserve()` declares that the variable exists and keeps
// whatever value Railway holds. Variables matched by `ignore` are left alone.
// Anything else found on the service shows up in the plan as a removal.
import { defineRailway, github, preserve, project, service } from "railway/iac";

export const partial = "admin";

// US East (Virginia), same region as the API.
const REGION = "us-east4-eqdc4a";

export default defineRailway((ctx) => {
  const production = ctx.isEnvironment("production");

  const admin = service("admin", {
    source: github("abn-r/sacdia-admin", {
      branch: production ? "main" : "preproduction",
    }),
    build: { builder: "RAILPACK" },
    // The `start` script pins port 3001. Railway injects PORT and `next start`
    // listens on it when no -p flag is given.
    start: "node_modules/.bin/next start",
    // Tiny handler outside the proxy matcher and the root layout.
    healthcheck: "/api/health",
    // `deploy.region` is accepted but Railway ignores it on services.
    regions: { [REGION]: 1 },
    deploy: {
      // Outside production the panel sleeps when idle and wakes on the next
      // request, so QA does not pay for it around the clock.
      sleepApplication: !production,
    },
    env: {
      // Same Node major as CI. The repo has no `engines` field.
      RAILPACK_NODE_VERSION: "22",
      // Must match ADMIN_PROXY_SECRET on the API.
      ADMIN_PROXY_SECRET: preserve(),
    },
  });

  return project("sacdia", {
    resources: [admin],
    variables: {
      ignore: ["NEXT_PUBLIC_*", "SENTRY_*"],
    },
  });
});
