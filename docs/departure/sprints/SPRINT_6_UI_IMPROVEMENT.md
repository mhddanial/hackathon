# Departure UI improvement — implemented and verified with synthetic dependencies

25 October 2026, Asia/Jakarta. Scope: the six steps of the [approved UI improvement plan](../planning/DEPARTURE_UI_IMPROVEMENT_PLAN.md), refining D5-03–D5-06 and documenting the related D6-05/D6-07 work. The user explicitly requested implementation of all steps in order, including controlled verification. Real signed-in D6-02 acceptance and deferred D6-04 participant testing remain incomplete.

## Result and sequence

| Plan step | Delivered behavior | Evidence / boundary |
| --- | --- | --- |
| 1 — Presentation and behavior boundary | Followed the approved one-page grouped form, responsive columns and status-first reading order. Preserved backend decision ownership and existing request/account lifecycle. | Source inspection; backend, frozen contracts/policy, auth and Planner unchanged. |
| 2 — Workspace and form | Three numbered fieldsets; installed shadcn Select controls; supported locations/custom coordinates; catalog destinations/manual recorded destination; readable target labels and retained-target explanation. | Browser checks validate real Base UI popup/keyboard interactions, custom payloads, catalog-failure recovery and target retention. |
| 3 — Status, times and timeline | Status icon/code and plain explanation; prominent ETA, recorded cutoff and signed buffer; threshold; full-date WIB timestamps; timeline ordered by actual returned instants. | Zero and tiny negative buffers retain their meaning. Late arrival follows cutoff in the timeline. Helpers also cover unrounded threshold boundaries. |
| 4 — Actions, alternatives and details | Outcome-specific next steps; explicit fixed-duration latest departure estimate; independently evaluated alternative cards; expandable IDs, reason codes and provenance. | Recalculate is explicit. Alternative choice preserves road date/time. Simulation, warnings and truncation remain visible with technical details closed. |
| 5 — States and accessibility | Initial guidance, skeletons, field/error alerts, retry, Stop, session recovery, result/error focus, 44 px controls and responsive stacking. | Existing stale-request/account guards preserved. Manual destination mode stays mounted when the entered text matches a catalog name, preserving input focus. |
| 6 — Verification and review material | Isolated production build, offline helpers/type/lint, 31 departure browser groups and 5 overnight/source-zone groups, screenshots and source comparison. | All application data is explicitly synthetic. Physical-device, native browser-UI zoom, full assistive-technology/conformance and participant findings are not established. |

Departure already used some shadcn components; this update reuses the installed Card subcomponents, Select, Button, Input, Badge, Alert, Separator and Skeleton, plus Lucide icons. No dependencies, shared primitives, map, auth bypass or new backend behavior were introduced. `.gitignore` has one departure-helper exception so the new `departure-display.ts` file is reviewable rather than silently ignored by the existing lib allowlist.

## Changed files

- `frontend/src/components/departure/DepartureRecommendation.tsx`: responsive workspace, guidance, loading/empty/error presentation and error focus.
- `frontend/src/components/departure/DepartureForm.tsx`: grouped shadcn controls, manual-input modes, target/catalog presentation and accessible field associations.
- `frontend/src/components/departure/DepartureResult.tsx`: outcome hierarchy, decision facts, time-ordered milestones, next actions, alternatives and provenance disclosure.
- `frontend/src/lib/departure-display.ts` and its `.gitignore` exception: friendly terminal/service/catalog labels without inferring dated occurrences from source clocks.
- `frontend/scripts/check-departure.mjs`, `check-departure-ui.js`, `check-departure-u4-ui.js`: component assertions and browser interactions adapted to the new controls; five additional browser groups.
- `docs/departure/evidence/sprint-6/run_browser.mjs`: optional `--ui-refresh` writes new evidence to its own dated directory instead of replacing historical Sprint 6 results.
- This report, the feature README, plan status, Sprint 6 follow-up and the separate [UI evidence directory](../evidence/sprint-6/ui-improvement-20261025/README.md).

## Commands and actual results

From `frontend/`, unless indicated:

| Command | Result |
| --- | --- |
| `node scripts/check-departure.mjs` | **19 groups passed**: frozen examples, parsing, binding, cancellation/account lifecycle, status/precision rendering, chronological timeline and form/label assertions. |
| `npx --no-install tsc --noEmit --incremental false` | Exit 0. |
| `npx --no-install eslint src/components/departure src/lib/departure-display.ts scripts/check-departure.mjs scripts/check-departure-ui.js scripts/check-departure-u4-ui.js` | Exit 0, no diagnostics. |
| `npm run lint` | Exit 0, **0 errors / 13 warnings** in unchanged shared/Oracle/auth files. |
| `node scripts/prepare-departure-check.mjs` | Created `/private/tmp/departure-sprint5-1a1fjY`; repository environment files excluded. |
| Isolated build below | Exit 0; `/departure` included, 12 static pages generated. |
| `PLAYWRIGHT_BROWSERS_PATH=/private/tmp/departure-headless-d5-06/browsers node docs/departure/evidence/sprint-6/run_browser.mjs --ui-refresh` (repository root) | **31 groups passed**, 4 cancelled requests, zero uncaught page errors. |
| Same browser command with `--u4` | **5 groups passed**, 1 cancelled request, zero uncaught page errors. |
| Source SHA-256 comparison | All **80 frontend source files** match the isolated build input; four changed source hashes recorded. |
| `git diff --check` | Passed. |

Isolated build command, from `/private/tmp/departure-sprint5-1a1fjY/frontend`:

```sh
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:9011 NEXT_PUBLIC_SUPABASE_ANON_KEY=synthetic-local-key NEXT_PUBLIC_API_URL=http://127.0.0.1:9011 NEXT_TELEMETRY_DISABLED=1 npm run build -- --webpack
```

The first sandboxed build failed Google Fonts DNS; its approved network retry passed. A later final build used the cached fonts and passed with the existing middleware/Edge-runtime warnings. Browser launch and loopback binds initially required sandbox approval; approved retries used only the synthetic services. No dependency installation was needed.

The first two UI attempts captured a closing Select animation during the immediate viewport change, producing transient overflow. A later keyboard attempt saw both the previous closing popup and newly opened popup. The harness now waits for popup closure after selection and before layout capture. These were test timing problems, not established application layout defects. Failed captures are retained beside the final passing results. The manual-mode focus issue was separately identified in source and protected by a final browser regression.

## Visual review and evidence limits

Inspected the desktop layout and native-width mobile result summaries. Form sections, dates, status explanations, signed values, warning/source separation and actions are readable; no overlap or horizontal overflow was observed after popup closure. The automated suite additionally checks 375 and 390 px viewports, keyboard focus/Select navigation and 720 CSS px reflow equivalent to viewing 1440 px content at 200%. That last case is **reflow equivalence, not a native browser-toolbar zoom test**. No broad accessibility certification or measured usability benefit is claimed.

- [Desktop, synthetic SAFE](../evidence/sprint-6/ui-improvement-20261025/departure-desktop.png)
- [Mobile, synthetic SAFE](../evidence/sprint-6/ui-improvement-20261025/departure-safe-mobile-summary.png)
- [Mobile, synthetic RISKY](../evidence/sprint-6/ui-improvement-20261025/departure-risky-mobile-summary.png)
- [Mobile, synthetic MISSED](../evidence/sprint-6/ui-improvement-20261025/departure-missed-mobile-summary.png)
- [Mobile, synthetic UNAVAILABLE](../evidence/sprint-6/ui-improvement-20261025/departure-unavailable-mobile-summary.png)
- [Overnight/source-zone mobile details](../evidence/sprint-6/ui-improvement-20261025/u4-mobile-375.png)

No previous screenshot/output was relabeled as fresh. The earlier 431 backend assertions and shared/Planner browser runs remain historical; backend/Planner/shared primitives were unchanged and those suites were not rerun. Actual sign-in, real schedules/route dependencies, observed traffic and participant outcomes were not exercised. Dark-theme/system accessibility and physical-device review remain manual follow-up rather than reported passes.

## Cleanup and remaining work

The synthetic Next frontend on 3011 and fixture on 9011 were stopped after the final checks; no listener remains on either port. The user's 3000/8080 processes were not stopped or replaced. No environment file was opened, loaded or edited; no live data write, migration, deployment or commit occurred.

The user's operator-run diagnostic previously returned `DNS_ERROR`. That is separate from this UI implementation. The user must restore connectivity to the intended Supabase project before real signed-in testing at `/departure`; do not bypass authentication or treat synthetic Auth as a fix. D6-02, real latency and deferred participant/report/release gates stay pending. The new screenshots let the user review the interface while that connection is unresolved. No full Sprint 6 task checkbox is newly closed by this UI work.
