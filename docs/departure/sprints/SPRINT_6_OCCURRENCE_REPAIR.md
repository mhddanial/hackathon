# Sprint 6 — Dated occurrence integration repair

25 October 2026, Asia/Jakarta. Follow-up to user-reported D6-02 `MISSING_SERVICE_DATE` and the explicit request to implement the repair. Scope: additive occurrence metadata, bounded read-only integration, necessary route I/O-hook restoration, targeted frontend setup error and regression evidence. No real schema/data access, `.env` load, deployment or commit was performed.

## Implemented behavior

- New `departure_schedule_occurrences` table is defined by [CLI-generated migration](../../../supabase/migrations/20261025072150_departure_schedule_occurrences.sql). Composite primary key is `(schedule_id, service_date)`, referencing the existing UUID schedule. Legacy templates/columns are not changed or seeded. Deleting a template cascades only its own occurrence children, preserving the existing ability to delete templates.
- Metadata fields are service date, source zone, original aware ISO departure/cutoff text, allowed service array, actual verification instant and optional verification reference. Constraints enforce explicit offsets, source-date normalization to WIB, cutoff-before-departure and allowed service values. Unknown nullable metadata has no fabricated default; runtime source-zone/freshness/context validation remains authoritative.
- `DepartureConfig.schedule_mode` supports explicit `legacy`/`occurrences`; default legacy preserves existing behavior. `DEPARTURE_SCHEDULE_MODE=occurrences` enables new reads after setup. Invalid modes fail configuration validation.
- The adapter retains the existing bounded template lookup and independently resolved selected target. It adds one bounded metadata read per template batch using canonical UUIDs and the exact requested service date. It copies only the six metadata fields; parent identity/terminal/destination and source label stay authoritative. Missing-date metadata is not inferred from a clock or borrowed from another date.
- Duplicate/conflicting/overflow metadata stays ambiguous/unavailable or truncated under the existing policy. Missing store returns a sanitized setup 503; permission/outage/malformed failures remain controlled transport errors. Selected missing-date metadata adds a readable warning. All dependency reads reuse the same authenticated request client, JWT, timeout/request budget and no-retry behavior.
- Three newer route helper call sites were bypassing the pre-existing `io_overrides` boundary: geometry matching, closest-segment fallback and OSRM fetch. Restored those optional hooks. Without a Departure override, they still call the same original database/requests functions; routing/congestion formulas and owner service interfaces are unchanged.
- The frontend maps `OCCURRENCE_STORAGE_UNAVAILABLE` to a useful setup/retry message without exposing SQL diagnostics. Form, calculation contract and layout are otherwise unchanged by this repair.

## Access rules

New table has RLS enabled. `authenticated` gets SELECT only; the policy requires a visible parent schedule through the parent's current RLS/SELECT permissions. This is shared operational reference data, not user-owned history. `anon` has no SELECT and ordinary authenticated users have no INSERT/UPDATE/DELETE grants. No policy or grant on the old table was changed. No secret key or user-editable JWT metadata is used for authorization. Operator population requires the existing authorized data-owner/admin process.

## Files

- `backend/departure_config.py`, `backend/services/departure_dependencies.py`, `backend/routers/departure_recommendation.py`: validated mode, dated joins and safe setup error.
- `backend/routers/route.py`: only the three context-aware I/O hooks described above.
- `backend/tests/test_departure_occurrences.py`, `backend/tests/test_departure_api.py`: new scenarios and updated HTTP mock support.
- `supabase/migrations/20261025072150_departure_schedule_occurrences.sql`: additive migration, generated with pinned CLI 2.122.0 in an isolated folder and copied with its generated filename.
- `frontend/src/lib/departure-api.ts`, `frontend/scripts/check-departure.mjs`: setup-message mapping and assertion.
- [Operator activation guide](../reports/OCCURRENCE_SETUP.md), this report, updated feature/proposal/status docs, and the [separate evidence directory](../evidence/sprint-6/occurrence-repair-20261025/README.md).

## Actual verification

| Command | Observed result |
| --- | --- |
| `.venv/bin/python docs/departure/evidence/sprint-6/run_occurrence_checks.py` | **476 passed**, 0 failed/skipped; network blocked and dotenv disabled before imports; one existing Starlette/httpx deprecation warning. Includes 25 new occurrence cases plus affected departure/route/congestion/auth regressions. |
| `node docs/departure/evidence/sprint-6/check_occurrence_migration.mjs` | **14 isolated PostgreSQL/PGlite groups passed**: real DDL, original rows/columns, source-offset text, uniqueness/FK/date/cutoff/array constraints, null verification, parent-RLS visibility, denied user writes/anonymous reads and FK cleanup. |
| `node scripts/check-departure.mjs` from frontend | **19 groups passed**, including the new setup error mapping. |
| `npx --no-install tsc --noEmit --incremental false` from frontend | Exit 0. |
| `npx --no-install eslint src/lib/departure-api.ts scripts/check-departure.mjs` from frontend | Exit 0, no diagnostics. |
| `git diff --check`; Node syntax check for migration driver | Passed. |

New HTTP cases cover SAFE/+30, RISKY/+10, MISSED/−40 from clock-only parents plus injected dated metadata; selected and automatic modes; each missing field; different dates/identities; missing schema; parent-binding protection; conflicting metadata; cap overflow; midnight/Singapore conversion; stale verification/unverified route context; invalid UUID exclusion; UTC verification serialization; and legacy mode not querying the new store. Tests assert GET-only dependency I/O with the existing user bearer and bounded limits.

The first focused HTTP run had 5 failures because the newer owner route helpers attempted to bypass the existing mock/deadline boundary. Those attempts failed at sandbox DNS; no live data was retrieved or written. Restoring the three scoped hooks yielded the passing run, and a fresh full network-blocked regression run verified the repair. The earlier failure was not attributed to metadata arithmetic or presented as passing.

Supabase CLI and PGlite were installed only in temporary cache/directories, with versions pinned at 2.122.0/0.5.11. CLI commands ran in `/private/tmp/departure-migration-gen` without linked config or environment files. CLI help initially needed a sandbox retry for its own telemetry settings. No project package/lockfile was changed. The migration was executed **only inside in-memory PostgreSQL 18.6/PGlite**, not on Supabase or a native PostgreSQL 17 instance. No new real Auth/JWT or Data API schema-cache acceptance is implied.

## Activation and remaining gates

**Code is implemented; live activation is not completed.** Follow the [activation guide](../reports/OCCURRENCE_SETUP.md): data owner reviews/applies the migration in an approved test environment, supplies genuinely verified occurrence records, then the operator restarts backend with the new mode. The assistant did none of those live writes and did not inspect the user's environment files.

The old target catalog remains `/schedules`; its preview may still show unknown occurrence dates until calculation uses the new store. Candidate search retains the existing 100-template cap and overflow semantics. This repair does not add recurrence expansion, fake operating days, observed traffic, a booking guarantee, history or Oracle integration. No frontend browser/build run was repeated for the isolated setup-message change; prior UI layout captures remain historical, while parser/component/type/lint and actual backend regressions were run fresh.

D6-02 remains pending genuine signed-in dependency observations; D6-04 stays deferred. No full Sprint 6 checkbox was newly closed. No local application services were started for this repair. This result distinguishes tested code/schema artifacts from applied setup and verified real data.
