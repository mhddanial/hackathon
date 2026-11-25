# Occurrence repair evidence — isolated/synthetic

25 October 2026, Asia/Jakarta. [Implementation report](../../../sprints/SPRINT_6_OCCURRENCE_REPAIR.md), [operator activation](../../../reports/OCCURRENCE_SETUP.md).

- `backend-results.json`, `backend-tests.xml`, `backend-tests.log`: final **476 passed / 0 failed / 0 skipped**, including 25 occurrence cases and affected departure/route/congestion/auth cases. Real ASGI/auth SDK/route logic with synthetic Auth/database/OSRM/model; dotenv disabled and network blocked.
- `migration-results.json`, `migration-tests.log`: **14 passing in-memory PostgreSQL 18.6/PGlite 0.5.11 groups** with synthetic roles/parent rows. Applies only the new generated migration, verifies constraints/parent RLS/privileges and preserves the isolated legacy schema. Not a Supabase deployment, native PG17 or real signed JWT test.
- `frontend-helpers.log`: **19 passing groups**, including safe missing-occurrence-store messaging.
- `typecheck.log`, `scoped-lint.log`: successful with no diagnostic output.
- `verification.json`: final command/source-hash summary and explicit remaining activation/data gates.

The initial focused tests encountered bypassed route I/O hooks and failed at sandbox DNS. The scope-specific three-hook restoration was verified in the final network-blocked run. No actual dependency failure is hidden by a synthetic success, and no imported/created schedule row is presented as real evidence.

Driver scripts: `../run_occurrence_checks.py` and `../check_occurrence_migration.mjs`. PGlite/CLI live in temporary directories, not application dependencies. No existing Sprint 6 acceptance capture was overwritten, no `.env` file was loaded, and no Supabase schema/data/live write, deployment or commit occurred.
