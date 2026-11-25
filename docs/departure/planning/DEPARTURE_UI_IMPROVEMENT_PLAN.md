# Departure Recommendation UI improvement proposal

25 October 2026, Asia/Jakarta. Originally prepared as a source-inspected proposal before implementation, as requested. **The user subsequently approved all six steps; implementation and controlled verification are recorded in the [UI improvement report](../sprints/SPRINT_6_UI_IMPROVEMENT.md).** The sections below preserve the proposed scope and order, not claims of real signed-in or participant acceptance.

Scope: improve the existing departure form/result experience using the installed shadcn components and the Route Planner's visual conventions. This refines D5-03–D5-06 and supplies future D6-05 fix/retest work; it does not close those acceptance gates, resolve authentication or start Sprint 7. Existing completed tasks retain their historical scope. Read `frontend/AGENTS.md` and the relevant installed Next guides before implementation.

References: [current Planner](../../../frontend/src/components/planner/RoutePlanner.tsx), [current departure result](../../../frontend/src/components/departure/DepartureResult.tsx), [frozen wireframe](../design/WIREFRAME.md), [execution/environment guide](../reports/VALIDATION_ENVIRONMENT.md).

## Findings from the current implementation

- `DepartureRecommendation.tsx` places the full form above the result. The Planner uses a responsive form/result layout, sectioned cards, an illustrated empty state and loading skeletons.
- Departure already uses shadcn `Card`, `Button` and `Input`. Its terminal, service and sailing controls remain native selects; origins and ferry destinations use datalists.
- `DepartureResult.tsx` mixes status, reason codes, UUIDs, dates, metrics and technical source labels in a long facts list. Its source section is already expandable, so refine this rather than duplicating it.
- The current controls and hook already implement important behavior: target retention, validation focus, edit invalidation, cancellation, generation checks, account isolation and retry. Presentation changes must preserve that behavior.
- These are code-level design findings. They do not establish a measured usability problem or improvement.

## Recommendations, in priority order

| Priority | Recommendation | User benefit and implementation boundary |
| --- | --- | --- |
| P1 | Match the Planner's visual structure | Reuse card headers/descriptions, typography, spacing, icons, badges and borders. Use form left/result right on sufficiently wide screens; stack form then result on mobile. Do not change the Planner itself. |
| P1 | Group the form into three numbered sections | **1. Your journey:** origin and terminal. **2. Ferry service:** destination, required service and ferry service date. **3. Road departure:** road date/time and automatic/recorded target. Keep everything on one page, with no mandatory wizard or extra submit step. |
| P1 | Reuse the installed shadcn Select controls | Use the same Base UI-backed `Select`, `SelectTrigger`, `SelectValue`, `SelectContent` and `SelectItem` imports as the Planner. Set feature controls to at least 44 px; the shared Select default is shorter. No package installation or shared primitive rewrite is needed. |
| P1 | Make location input explicit | Show supported Batam locations with a **Custom coordinates** option following the Planner pattern. Keep coordinate validation and supported aliases; switching modes must not submit an invented origin. |
| P1 | Make ferry inputs understandable | Render friendly terminal/service labels. Offer destinations from existing catalog rows while retaining a way to enter an exact recorded destination if the catalog is empty or fails. Catalog failure must not disable automatic planning or conceal its actual error. |
| P1 | Replace UUID-first sailing labels | Lead with available destination, full service date and departure time; label unknown metadata explicitly. Keep the actual UUID as identity and in accessible details. Automatic selection gets a clear explanation; a chosen target stays selected even when mismatched or missed. Never invent a date from an undated source clock. |
| P1 | Lead the result with status and meaning | Use a status icon, visible backend status and a short explanation. Follow with the backend reason and a relevant next action. Avoid claims such as guaranteed boarding or an unevaluated recommendation to leave now. |
| P1 | Make the three decision facts prominent | Large, clearly labeled **Estimated terminal arrival**, **Recorded cutoff** and **Time before/after cutoff**. Keep the signed buffer visible and explain that it is cutoff minus arrival. Show the configured positive safety threshold near the status. |
| P1 | Add a simple journey timeline | Labeled road departure, terminal arrival, recorded cutoff and ferry departure, with real returned dates and WIB. Use readable milestone cards/list items rather than a fabricated proportional progress bar. Late arrival must visibly remain after cutoff; midnight and source-zone conversions must retain their full dates. |
| P1 | Explain the next action for each outcome | SAFE: review estimate/limits or revise. RISKY: consider an earlier road time or an evaluated alternative. MISSED: retain the chosen sailing and show evaluated alternatives where supplied. UNAVAILABLE: identify the returned missing requirement and an available corrective/retry action. All suggestions remain tied to backend results. |
| P1 | Improve alternative comparison | Cards show destination, ferry date/time, cutoff, ETA, status and signed buffer, then **Choose and recalculate**. Keep the same road plan when selecting an alternative. Display only the returned alternatives, at most three; explain empty or truncated comparison. |
| P1 | Design unavailable and error states separately | Use shadcn `Alert` for validation, connection/service failure and expired-session recovery. UNAVAILABLE is a returned assessment with an explanation; a failed HTTP request is an error. Route-only fallback estimates must remain visibly unsuitable for safety decisions. |
| P2 | Reduce technical detail in the main reading path | Move raw reason codes, full UUIDs, source timestamps, exclusions and diagnostic counts into the existing expandable details. Keep the actual explanation, critical warnings, simulation label and calculation limitations visible in the summary. Tooltips may explain ETA/cutoff/buffer but must not be the only explanation. |
| P2 | Clarify the latest departure estimate | Label it **Estimated latest road departure** with nearby text saying it uses the submitted travel duration and needs recalculation for the proposed time. Retain the fill-and-recalculate interaction; it must not automatically submit or promise a safe outcome. |
| P2 | Give loading and empty states useful guidance | Reuse Planner-style skeletons and a simple Ship/Clock icon. Explain which inputs are needed. Keep a live loading announcement and keyboard-accessible Stop; remove any earlier success while loading, after edits or after errors. |
| P2 | Use accessible and responsive presentation | Text plus icons plus color for every status; visible labels and focus; result/error focus management; keyboard-operable Select popups; usable 375/390 px layouts and 200% zoom. Prefer semantic theme colors with checked light/dark contrast. Respect reduced motion. |

Use existing `Card` subcomponents, `Select`, `Input`, `Button`, `Badge`, `Alert`, `Separator`, `Skeleton`, `Tooltip` and Lucide icons where useful. Keep native date/time inputs styled with the installed Input: Calendar/DatePicker/Accordion/Command wrappers are not currently present. The existing native disclosure is sufficient for technical details. Tabs are installed, but essential status/times/warnings should remain visible together; do not add tabs merely to imitate every Planner element.

## Proposed result language

Keep the backend status visible and authoritative. These are presentation headings, not new statuses or a replacement decision algorithm.

| Backend status | Proposed heading | Supporting content |
| --- | --- | --- |
| SAFE | **SAFE · Estimated buffer meets the threshold** | Signed minutes before cutoff, configured threshold, estimated arrival and planning limitations |
| RISKY | **RISKY · Limited buffer before cutoff** | Returned explanation, signed buffer including zero, threshold and supported revision/alternative actions |
| MISSED | **MISSED · Estimated arrival is after cutoff** | Signed negative buffer, original selected target, and only evaluated alternatives |
| UNAVAILABLE | **UNAVAILABLE · This plan cannot be assessed yet** | Returned reason, known facts, missing requirement and appropriate recovery action; unavailable decision values remain unavailable |

Keep `SAFE`/`RISKY`/`MISSED`/`UNAVAILABLE` as data states. Do not classify from rounded display values. For tiny negative buffers, retain the existing “less than 0.01 min late” handling. Exactly zero remains RISKY. A value that displays as the threshold can still be RISKY; retain a concise precision explanation where relevant. Do not hardcode 15 minutes as the policy; display the returned positive configured threshold.

## Proposed layout

```text
Departure Recommendation
Check your estimated arrival against a recorded ferry cutoff.
Visible simulation / important data limitations

WIDE SCREEN
[ Journey / ferry / road-time form ] [ Status + plain explanation     ]
[ Recorded target summary         ] [ ETA | cutoff | signed buffer   ]
[ Calculate recommendation        ] [ Dated journey timeline         ]
                                     [ Next action / latest estimate  ]
                                     [ Evaluated alternatives        ]
                                     [ Sources and technical details ]

MOBILE: same reading order, one column; timeline is vertical.
```

Keep the form before the result in DOM order. Start without a sticky independently scrolling form; test the natural layout first so tall forms, Select portals and zoom remain usable. Consider desktop-only sticky positioning only if it fits without nested-scroll or focus problems. No map is needed for the first pass: the core decision is about arrival versus cutoff and the departure contract does not supply a route geometry for a new map.

## Step-by-step implementation plan

### Step 1 — Agree the presentation and freeze the behavior boundary

Review this proposal before application edits, as requested. Confirm the one-page grouped form, wide-screen columns, result hierarchy, status wording and existing component reuse. Retain English UI copy to match the app, with explicit WIB labels; bilingual support is a separate decision. List the existing scenarios that must survive the redesign. The current auth/DNS problem stays an independent blocker for real signed-in acceptance.

**Deliverable:** reviewed layout/copy and an explicit form/result/state checklist. **Gate:** no frontend decision rules, backend changes or new service assumptions.

### Step 2 — Restructure the workspace and form

Update `DepartureRecommendation.tsx` and `DepartureForm.tsx`. Add the responsive workspace, Card headers/descriptions, numbered field groups, installed Select controls and readable recorded-target summary. Preserve field error associations, supported location/coordinate validation, typed form values and the existing hook/API boundary. Use an explicit UI-only sentinel for automatic selection if Base UI cannot represent an empty item; map it back to the current empty/null schedule value at the form boundary. Never send the sentinel to the API.

The target remains visibly retained when other inputs stop matching it; display the mismatch and require correction rather than silently replacing the selection. A catalog failure remains visible, with its own retry and a usable automatic-plan path.

**Deliverable:** consistent, keyboard-usable form. **Gate:** request payload/selected-target behavior unchanged for the same valid plan; errors focus the visible trigger or input. Update interaction tests as controls change rather than keeping native `selectOption()` calls against custom Select widgets.

### Step 3 — Rebuild the result reading order

Update `DepartureResult.tsx`; extract departure-only presentation components if that makes the markup easier to maintain, for example status summary, time facts and journey timeline. Add the status summary, three decision facts, full-date timeline and short buffer explanation. Render values from the validated response, reusing existing time/signed-buffer helpers. Show friendly terminal/service labels while retaining IDs in details.

**Deliverable:** a result that answers “What is the outcome, why, and how much time is available?” **Gate:** correct display of null, zero, negative, fractional and threshold-boundary values; no extra congestion multiplication, invented cutoff or frontend status calculation. Only show timeline milestones actually known in an UNAVAILABLE response.

### Step 4 — Refine actions, alternatives and details

Improve action prominence and alternatives cards, keeping **Choose and recalculate** and the explicit-target binding. Explain the fixed-duration latest-departure estimate and preserve the existing requirement to calculate after adopting it. Reorganize the existing disclosure for sources/verification. Keep important simulation/fallback/truncation warnings visible even when details are closed. Empty alternatives must not imply that all real sailings were searched.

**Deliverable:** a clear next action and readable comparison. **Gate:** alternatives stay backend-supplied, service-date-bound and limited to three; selection changes the target while preserving road date/time. The latest-time action fills fields, clears old results and does not auto-submit.

### Step 5 — Polish every lifecycle state and accessibility

Style initial, loading, validation, UNAVAILABLE, service/connection error and expired-session states with the installed components. Keep Stop, retry, reload catalog and sign-in actions distinct. Retain hook cancellation/generation/account behavior. Check labels, focus announcements, popup keyboard navigation, readable metadata and touch sizes. Avoid hover-only explanations or animation that obscures current status.

**Deliverable:** coherent desktop/mobile states, not only an improved SAFE screen. **Gate:** no stale status after edits, Stop, request failure, logout or account change; no horizontal overflow at 375/390 px or blocked controls at 200% zoom.

### Step 6 — Verify, inspect and document the actual result

Run the affected checks once the UI changes are ready:

```sh
# From frontend/, these checks do not need a real sign-in.
node scripts/check-departure.mjs
npx --no-install tsc --noEmit --incremental false
npx --no-install eslint src/components/departure src/hooks/use-departure-recommendation.ts scripts/check-departure-ui.js scripts/check-departure-u4-ui.js
npm run lint
```

These commands are planned, not executed by this planning task. Include additional new departure-only components/helpers in lint and relevant helper checks. No backend change is proposed, so do not rerun unrelated backend gates solely for this styling work.

Update and run the existing controlled headless checks, preserving coverage of all four statuses, exact zero, tiny negative and threshold rounding, catalog failure, malformed results, mismatch/404/422, alternative selection, midnight/source-zone conversion, delayed response edits, Stop, expiry/logout/account changes and keyboard focus. Add meaningful checks for the new Select interactions, summary explanations and disclosure visibility; do not merely assert CSS classes or screenshots exist. Keep existing helper coverage and update any selector/label assumptions affected by actual control changes.

Build using the documented isolated-copy method with repository environment files excluded and explicit synthetic configuration. Capture and inspect 1440 px desktop and 375/390 px mobile screenshots, including RISKY, MISSED and UNAVAILABLE rather than SAFE alone. If shared primitives or Planner code must change, first justify that scope and run the existing affected shared/Planner regressions; the default plan keeps changes departure-only.

The current handoff prohibits the assistant from starting replacement services or operating the user's browser. Before any controlled browser/build execution, use the existing documented handoff or obtain an explicit change to that execution arrangement; do not quietly restart services. This is a user-retained execution constraint, not a new approval requirement imposed by a skill. Source-only helper/type/lint checks remain independent.

**Deliverable:** exact commands/results, inspected before/after screenshots, limitations and a short UI-change report linked from Sprint 6. No fixture is a real sailing or real login. D6-02 and participant acceptance remain open until genuine evidence is supplied. An easier-to-understand UI is a design goal until the user/participants actually review it.

## Acceptance checklist for the UI improvement

- A user can locate origin, ferry details, road date/time, automatic/target selection and the Calculate action without reading internal identifiers.
- Status, explanation, terminal arrival, recorded cutoff, signed buffer and configured threshold are visible together.
- Every calculated timestamp has a clear meaning and WIB/full-date context, including overnight plans.
- SAFE is an estimate, RISKY includes zero, MISSED preserves negative values, and UNAVAILABLE never presents a safety decision from missing/fallback data.
- Known source/simulation limitations are visible without opening technical details; technical IDs and raw codes remain available in the disclosure.
- Alternative and latest-time actions preserve their existing calculation/recalculation behavior and never imply guaranteed boarding.
- Keyboard, mobile, zoom, loading/error and stale-response behavior pass the affected controlled checks and actual layout inspection.
- The production/authentication DNS problem is tracked separately; the UI change does not claim to repair or verify it.

## Files and sequencing

Primary application files: `frontend/src/components/departure/DepartureRecommendation.tsx`, `DepartureForm.tsx`, `DepartureResult.tsx`, with small new components in the same directory if needed. Update departure-specific helpers only for presentation labels/formatting and retain existing validated types. Update `frontend/scripts/check-departure-ui.js`, `check-departure-u4-ui.js` and affected helper checks when control semantics change. Keep shared UI primitives, Planner, auth, backend services, contracts/policy, dependencies and environment files outside the proposed implementation scope.

After implementation, add a dated UI report under `docs/departure/sprints/`, separate synthetic evidence under the existing Sprint 6 evidence area, and a link from the feature README. Treat the old wireframe as the frozen Sprint 1 design; this document is the later UI proposal rather than a silent rewrite of the original design. Record actual feedback separately from proposed benefits.

Recommended order: **workspace/form → status and times → alternatives/actions → error/mobile/accessibility → verification → user review**. The original planning turn created only this document. The subsequent approved implementation and controlled service/browser verification are recorded in the linked report; no environment-file access, deployment or new full Sprint 6 acceptance is claimed.
