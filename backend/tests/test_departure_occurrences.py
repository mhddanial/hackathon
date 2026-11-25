"""Dated metadata joins with the actual authenticated endpoint and mocked read-only I/O."""
from copy import deepcopy

from pydantic import ValidationError
import pytest

from departure_config import DepartureConfig
from services.departure_dependencies import OCCURRENCE_FIELDS
from test_departure_api import AUTH, PATH, harness


def enable_occurrences(state, app):
    original = deepcopy(state["data"]["schedules"])
    state["occurrences"] = [{"schedule_id": row["schedule_id"], **{key: row.get(key) for key in OCCURRENCE_FIELDS}} for row in original]
    # Match the user-reported legacy schema: stable identity/labels and bare clocks.
    state["data"]["schedules"] = [{"id": row["schedule_id"], "terminal_id": "TM001", "terminal": row["terminal"],
        "destination": row["destination"], "departure_time": "09:30:00", "cutoff_time": "09:00:00",
        "created_at": row["verified_at"], "cargo_capacity_tons": 100} for row in original]
    app.state.departure_config = DepartureConfig(schedule_mode="occurrences")


@pytest.mark.parametrize("mode", ["legacy", "occurrences"])
def test_mode_is_explicit_and_validated(mode):
    assert DepartureConfig.from_environment({"DEPARTURE_SCHEDULE_MODE": mode}).schedule_mode == mode
    with pytest.raises(ValidationError):
        DepartureConfig(schedule_mode="guess")
    assert DepartureConfig().schedule_mode == "legacy"


@pytest.mark.parametrize("road_time,status,buffer", [("08:00", "SAFE", 30), ("08:20", "RISKY", 10), ("09:10", "MISSED", -40)])
def test_dated_metadata_repairs_clock_only_parent_without_altering_it(harness, road_time, status, buffer):
    client, state, app = harness
    enable_occurrences(state, app)
    parent = deepcopy(state["data"]["schedules"])
    state["data"]["request"]["departure_time"] = road_time
    response = client.post(PATH, json=state["data"]["request"], headers=AUTH)
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["status"] == status and body["buffer_min"] == buffer
    assert body["selected_schedule"]["service_date"] == state["data"]["request"]["service_date"]
    assert state["data"]["schedules"] == parent
    assert all(call["method"] == "GET" for call in state["calls"])
    metadata = [call for call in state["calls"] if call["path"].endswith("/departure_schedule_occurrences")]
    assert metadata and all(call["params"]["limit"] == "101" for call in metadata)
    assert all(call["token"] == AUTH["Authorization"] for call in metadata)


def test_automatic_selection_uses_dated_rows_and_preserves_null_request_target(harness):
    client, state, app = harness
    enable_occurrences(state, app)
    state["data"]["request"]["schedule_id"] = None
    body = client.post(PATH, json=state["data"]["request"], headers=AUTH).json()
    assert body["status"] == "SAFE" and body["selection"]["mode"] == "automatic"
    assert body["plan"]["schedule_id"] is None


@pytest.mark.parametrize("automatic", [False, True])
def test_database_dummy_occurrences_are_reported_as_synthetic(harness, automatic):
    client, state, app = harness
    enable_occurrences(state, app)
    state["source"] = "database"
    for occurrence in state["occurrences"]:
        occurrence["verification_source"] = "DUMMY: departure-demo-20261118-v1"
    if automatic:
        state["data"]["request"]["schedule_id"] = None
    response = client.post(PATH, json=state["data"]["request"], headers=AUTH)
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["status"] == "SAFE"
    assert body["selected_schedule"]["source"] == "synthetic_fixture"
    assert body["sources"]["schedule"] == "synthetic_fixture"
    assert body["sources"]["cutoff"] == "synthetic_fixture"
    assert all(row["schedule"]["source"] == "synthetic_fixture" for row in body["alternatives"])


def test_verified_database_occurrence_keeps_database_source(harness):
    client, state, app = harness
    enable_occurrences(state, app)
    state["source"] = "database"
    for occurrence in state["occurrences"]:
        occurrence["verification_source"] = "Recorded operator reference"
    body = client.post(PATH, json=state["data"]["request"], headers=AUTH).json()
    assert body["selected_schedule"]["source"] == "database"


@pytest.mark.parametrize("field,reason", [("source_timezone", "MISSING_SOURCE_ZONE"), ("source_departure_at", "MISSING_DEPARTURE"),
    ("source_cutoff_at", "MISSING_CUTOFF"), ("allowed_service_kinds", "SERVICE_UNKNOWN"), ("verified_at", "FRESHNESS_UNKNOWN")])
def test_partial_metadata_never_invents_missing_values(harness, field, reason):
    client, state, app = harness
    enable_occurrences(state, app)
    state["occurrences"][0][field] = None
    body = client.post(PATH, json=state["data"]["request"], headers=AUTH).json()
    assert body["status"] == "UNAVAILABLE" and body["reason_code"] == reason
    assert body["buffer_min"] is None


def test_other_service_date_is_not_borrowed(harness):
    client, state, app = harness
    enable_occurrences(state, app)
    state["occurrences"][0]["service_date"] = "2026-10-24"
    body = client.post(PATH, json=state["data"]["request"], headers=AUTH).json()
    assert body["status"] == "UNAVAILABLE" and body["reason_code"] == "MISSING_SERVICE_DATE"
    assert "MISSING_DATED_OCCURRENCE" in [warning["code"] for warning in body["warnings"]]


@pytest.mark.parametrize("patch", [{"schedule_id": "00000000-0000-4000-8000-000000000099"}, {"service_date": "2026-10-24"}])
def test_out_of_scope_metadata_response_fails_closed(harness, patch):
    client, state, app = harness
    enable_occurrences(state, app)
    state["raw_occurrences"] = True
    state["occurrences"][0].update(patch)
    response = client.post(PATH, json=state["data"]["request"], headers=AUTH)
    assert response.status_code == 503 and response.json()["detail"]["code"] == "INVALID_DEPENDENCY_RESPONSE"


@pytest.mark.parametrize("code", ["PGRST205", "42P01"])
def test_missing_occurrence_storage_is_setup_error_not_a_plausible_result(harness, code):
    client, state, app = harness
    enable_occurrences(state, app)
    state["occurrence_error"] = code
    response = client.post(PATH, json=state["data"]["request"], headers=AUTH)
    assert response.status_code == 503 and response.json()["detail"]["code"] == "OCCURRENCE_STORAGE_UNAVAILABLE"
    assert "private" not in response.text


def test_metadata_cannot_override_parent_binding(harness):
    client, state, app = harness
    enable_occurrences(state, app)
    state["occurrences"][0].update(terminal="sekupang", destination="Different label", id="wrong")
    body = client.post(PATH, json=state["data"]["request"], headers=AUTH).json()
    assert body["status"] == "SAFE"
    assert body["selected_schedule"]["terminal"] == "batu_ampar"
    assert body["selected_schedule"]["destination"] == state["data"]["request"]["ferry_destination"]


def test_conflicting_metadata_cannot_choose_one_silently(harness):
    client, state, app = harness
    enable_occurrences(state, app)
    conflict = deepcopy(state["occurrences"][0])
    conflict["source_cutoff_at"] = "2026-10-23T08:50:00+07:00"
    state["occurrences"].append(conflict)
    body = client.post(PATH, json=state["data"]["request"], headers=AUTH).json()
    assert body["status"] == "UNAVAILABLE" and body["reason_code"] == "AMBIGUOUS_SCHEDULE"


def test_legacy_mode_makes_no_occurrence_query(harness):
    client, state, app = harness
    assert client.post(PATH, json=state["data"]["request"], headers=AUTH).status_code == 200
    assert not any(call["path"].endswith("/departure_schedule_occurrences") for call in state["calls"])


@pytest.mark.parametrize("zone,road_time,service_date,departure,cutoff,expected", [
    ("Asia/Jakarta", "23:50", "2026-10-24", "2026-10-24T00:50:00+07:00", "2026-10-24T00:40:00+07:00", 20),
    ("Asia/Singapore", "22:00", "2026-10-23", "2026-10-24T00:30:00+08:00", "2026-10-24T00:00:00+08:00", 30),
])
def test_occurrence_store_preserves_midnight_and_source_zone(harness, zone, road_time, service_date, departure, cutoff, expected):
    client, state, app = harness
    enable_occurrences(state, app)
    state["data"]["request"].update(departure_time=road_time, service_date=service_date)
    state["occurrences"][0].update(service_date=service_date, source_timezone=zone, source_departure_at=departure, source_cutoff_at=cutoff)
    body = client.post(PATH, json=state["data"]["request"], headers=AUTH).json()
    assert body["status"] == "SAFE" and body["buffer_min"] == expected
    assert body["selected_schedule"]["source_departure_at"] == departure
    assert body["selected_schedule"]["departure_at"].startswith(service_date)


def test_occurrence_mode_still_checks_freshness_and_route_confidence(harness):
    client, state, app = harness
    enable_occurrences(state, app)
    verified = state["occurrences"][0]["verified_at"]
    state["occurrences"][0]["verified_at"] = "2026-10-20T07:00:00+07:00"
    assert client.post(PATH, json=state["data"]["request"], headers=AUTH).json()["reason_code"] == "STALE_SCHEDULE"
    state["occurrences"][0]["verified_at"] = verified
    state["corridor"] = None
    body = client.post(PATH, json=state["data"]["request"], headers=AUTH).json()
    assert body["status"] == "UNAVAILABLE" and body["reason_code"] == "ROUTE_CONTEXT_UNKNOWN"


def test_candidate_overflow_stays_unavailable(harness):
    client, state, app = harness
    enable_occurrences(state, app)
    base = state["data"]["schedules"][0]
    state["candidate_rows"] = [{**base, "id": f"00000000-0000-4000-8000-{n:012d}"} for n in range(1, 102)]
    state["data"]["request"]["schedule_id"] = None
    body = client.post(PATH, json=state["data"]["request"], headers=AUTH).json()
    assert body["status"] == "UNAVAILABLE" and body["reason_code"] == "CANDIDATE_LIMIT"
    assert body["selection"]["truncated"] is True and not body["alternatives"]


def test_invalid_parent_identity_is_not_sent_to_the_occurrence_store(harness):
    client, state, app = harness
    enable_occurrences(state, app)
    state["data"]["request"]["schedule_id"] = None
    state["data"]["schedules"][0]["id"] = "invalid-parent-id"
    response = client.post(PATH, json=state["data"]["request"], headers=AUTH)
    assert response.status_code == 200 and response.json()["status"] == "UNAVAILABLE"
    assert not any(call["path"].endswith("/departure_schedule_occurrences") for call in state["calls"])


def test_utc_database_verification_time_is_normalized_without_losing_source_offset(harness):
    client, state, app = harness
    enable_occurrences(state, app)
    state["occurrences"][0]["verified_at"] = "2026-10-22T23:00:00+00:00"
    body = client.post(PATH, json=state["data"]["request"], headers=AUTH).json()
    assert body["status"] == "SAFE"
    assert body["selected_schedule"]["verified_at"] == "2026-10-23T06:00:00+07:00"
    assert body["selected_schedule"]["source_departure_at"].endswith("+07:00")
