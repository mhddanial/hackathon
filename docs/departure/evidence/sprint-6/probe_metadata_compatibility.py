"""Offline metadata compatibility probe; synthetic records, no database or .env."""
import os
from pathlib import Path
import sys

os.environ["PYTHON_DOTENV_DISABLED"] = "1"
ROOT = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(ROOT / "backend"))

from datetime import datetime
import json
import socket
from zoneinfo import ZoneInfo


def deny_network(*args, **kwargs):
    raise AssertionError("Network is forbidden in this synthetic probe")


socket.socket.connect = deny_network
socket.create_connection = deny_network

from departure_config import DepartureConfig
from schemas.departure_recommendation import DepartureRequest, RouteInput
from services.departure_recommendation import assess_schedule, calculate_departure


def main():
    legacy = {
        "schedule_id": "00000000-0000-4000-8000-000000000001",
        "terminal": "batu_ampar", "destination": "Synthetic fixture destination",
        "departure_time": "09:30:00", "cutoff_time": "09:00:00",
        "created_at": "2026-10-25T00:00:00+00:00", "source": "synthetic_fixture",
    }
    complete = {
        **legacy, "service_date": "2026-10-25", "source_timezone": "Asia/Jakarta",
        "source_departure_at": "2026-10-25T09:30:00+07:00",
        "source_cutoff_at": "2026-10-25T09:00:00+07:00",
        "allowed_service_kinds": ["cargo"], "verified_at": "2026-10-25T00:00:00+00:00",
    }
    cases = [
        ("Clock-only schema cannot establish a dated occurrence", legacy, "MISSING_SERVICE_DATE"),
        ("Adding only service_date exposes the next missing requirement", {**legacy, "service_date": "2026-10-25"}, "MISSING_SOURCE_ZONE"),
        ("Complete explicit metadata passes occurrence assessment", complete, None),
        ("UTC serialization is not the original Jakarta source offset", {**complete, "source_departure_at": "2026-10-25T02:30:00+00:00"}, "INVALID_SOURCE_ZONE"),
        ("Missing recorded cutoff stays unavailable", {**complete, "source_cutoff_at": None}, "MISSING_CUTOFF"),
        ("Vessel/capacity cannot replace explicit service permission", {**complete, "allowed_service_kinds": None, "cargo_capacity_tons": 100}, "SERVICE_UNKNOWN"),
        ("Creation time is not verification time", {**complete, "verified_at": None}, "FRESHNESS_UNKNOWN"),
    ]
    checks = []
    for name, row, expected in cases:
        actual = assess_schedule(row).reason_code
        assert actual == expected, (name, expected, actual)
        checks.append({"name": name, "expected_reason": expected, "actual_reason": actual, "passed": True})
    plan = dict(origin={"lat": 1.0604795, "lng": 104.0303214}, terminal="batu_ampar",
                ferry_destination="Synthetic fixture destination", departure_date="2026-10-25",
                service_date="2026-10-25", service_kind="cargo", schedule_id=legacy["schedule_id"])
    route = RouteInput(final_time_min=30, routing_source="OSRM API", congestion_status="synthetic_estimate", context_verified=True)
    clock = datetime(2026, 10, 25, 7, 30, tzinfo=ZoneInfo("Asia/Jakarta"))
    for road_time, expected_status, expected_buffer in [("08:00", "SAFE", 30), ("08:20", "RISKY", 10), ("09:10", "MISSED", -40)]:
        result = calculate_departure(DepartureRequest(**plan, departure_time=road_time), assess_schedule(complete), route, DepartureConfig(), calculated_at=clock)
        assert result.status == expected_status and result.buffer_min == expected_buffer
        checks.append({"name": f"Complete synthetic metadata with road departure {road_time}", "actual_status": result.status, "actual_buffer_min": result.buffer_min, "passed": True})
    output = {"date": "2026-10-25", "timezone": "Asia/Jakarta", "provenance": "SYNTHETIC ONLY: injected clock, schedule permissions/timestamps and route. No database, real sailing, Auth, .env or external network.", "checks_passed": len(checks), "checks": checks, "ddl_executed": False, "live_data_written": False}
    path = Path(__file__).with_name("metadata-compatibility.json")
    path.write_text(json.dumps(output, indent=2) + "\n")
    print(f"PASS: {len(checks)} synthetic metadata/calculation cases; no database or .env access.")


if __name__ == "__main__":
    main()
