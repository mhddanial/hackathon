"""Network-disabled regression run for the occurrence integration; never loads .env."""
import json
import os
from pathlib import Path
import socket
import sys

os.environ["PYTHON_DOTENV_DISABLED"] = "1"
ROOT = Path(__file__).resolve().parents[4]
OUT = Path(__file__).with_name("occurrence-repair-20261025")
OUT.mkdir(exist_ok=True)
sys.path[:0] = [str(ROOT / "backend"), str(ROOT / "backend/tests")]


def denied(*args, **kwargs):
    raise AssertionError("External connections are forbidden in synthetic occurrence tests")


socket.socket.connect = denied
socket.create_connection = denied
import pytest


class Results:
    def __init__(self):
        self.tests = {}

    def pytest_runtest_logreport(self, report):
        self.tests.setdefault(report.nodeid, {})[report.when] = report.outcome


names = ["test_departure_occurrences.py", "test_departure_alternatives.py", "test_departure_api.py",
         "test_departure_contracts.py", "test_departure_calculation.py", "test_departure_dependencies.py",
         "test_route_visualization.py", "test_route_oracle_parity.py", "test_congestion.py", "test_oracle_auth.py"]
results = Results()
code = int(pytest.main([*[str(ROOT / "backend/tests" / name) for name in names], "-q", "--tb=short",
                       f"--junitxml={OUT / 'backend-tests.xml'}"], plugins=[results]))
counts = {name: sum(any(value == name for value in phases.values()) for phases in results.tests.values()) for name in ("failed", "skipped")}
counts["passed"] = sum(all(value == "passed" for value in phases.values()) for phases in results.tests.values())
(OUT / "backend-results.json").write_text(json.dumps({"date": "2026-10-25", "timezone": "Asia/Jakarta",
    "provenance": "SYNTHETIC: real ASGI/auth SDK/owner-route code with mocked Auth/database/OSRM/model; no real login/sailing/traffic.",
    "dotenv_disabled": True, "network_blocked": True, "exit_code": code, "counts": counts, "tests": results.tests}, indent=2) + "\n")
print(json.dumps({"exit_code": code, "counts": counts}))
raise SystemExit(code)
