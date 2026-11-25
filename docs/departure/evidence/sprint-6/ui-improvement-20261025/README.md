# UI improvement evidence — synthetic only

25 October 2026, Asia/Jakarta. [Implementation report](../../../sprints/SPRINT_6_UI_IMPROVEMENT.md). No real login, sailing, traffic, participant, production latency or deployment evidence.

- `browser-acceptance.json`: final **31 passing groups**, 4 cancelled requests, zero page errors. Captured inputs/responses are from loopback fake Auth/API.
- `u4-browser-acceptance.json`: final **5 passing overnight/source-zone groups**, 1 cancelled request, zero page errors and zero participant sessions.
- `helpers.log`: **19 passing groups**, including actual parser/hook behavior and component rendering with primitive stubs.
- `typecheck.log`, `scoped-lint.log`: successful, empty diagnostic output. `full-lint.log`: **0 errors / 13 existing warnings**.
- `build-final.log`: final isolated production build passed. The first build's sandbox Google Fonts failure and approved successful retry are described in the implementation report; this final log does not erase them.
- `source-comparison.json`: all **80 frontend source files** match the isolated build input, plus hashes of four changed application files. Repository environment files were excluded from the isolated copy.
- `verification.json`: commands/results, limitations and final process cleanup.
- `departure-desktop.png`, `departure-mobile-375.png`: final overall desktop/mobile layout. Per-status desktop captures and 375 px result-summary captures cover SAFE, RISKY, MISSED and UNAVAILABLE. `departure-reflow-390.png` and `departure-reflow-720.png` capture responsive reflow, not a physical-device or native browser-UI zoom claim. `u4-mobile-375.png` captures the source-zone details.
- `browser-attempt-1.json`, `browser-attempt-2.json`, `browser-attempt-4.json`: failed harness attempts retained. They caught transient closing-popover measurements/strict selector ambiguity, subsequently corrected by waiting for closure. `browser-failure.png` is a historical failed-attempt screenshot, not the final UI state.
- `browser-baseline-26-pass.json` retains the original 26-group pass on the first design build; `browser-before-focus-refinement.json` retains the expanded pass before the final manual-input focus refinement. Use the final `browser-acceptance.json` for current results.

Visual review found readable status/times/actions and no overlap or overflow in the inspected captures after popup closure. Automated keyboard/viewport checks do not establish full assistive-technology or accessibility conformance. Dark-theme/system accessibility, native zoom, physical devices, actual sign-in and real user comprehension remain unverified. No historical Sprint 6 artifact was overwritten by this dated evidence directory.
