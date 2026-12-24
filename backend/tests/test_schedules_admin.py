"""Tes hak akses dan validasi endpoint jadwal, tanpa database asli."""
from types import SimpleNamespace

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from auth import AuthenticatedContext, get_authenticated_context
from routers import schedules

ID = "00000000-0000-0000-0000-000000000001"
BODY = {"terminal_id": "TM002", "destination": "Harbourfront Singapore", "vessel_type": "Fast Ferry",
        "departure_time": "06:00", "cutoff_time": "05:30", "cargo_capacity_tons": 0.5}


class FakeQuery:
    def __init__(self, rows):
        self.rows, self.written = rows, None

    def table(self, _):
        return self

    def select(self, *_):
        return self

    def insert(self, row):
        self.written, self.rows = row, [row]
        return self

    update = insert

    def delete(self):
        return self

    def eq(self, *_):
        return self

    def execute(self):
        return SimpleNamespace(data=self.rows)


def client(role="admin", rows=None):
    database = FakeQuery(rows if rows is not None else [{**BODY, "id": ID}])
    app = FastAPI()
    app.include_router(schedules.router, prefix="/schedules")
    user = SimpleNamespace(app_metadata={"role": role} if role else {})
    app.dependency_overrides[get_authenticated_context] = lambda: AuthenticatedContext(user, database)
    return TestClient(app), database


def test_admin_can_create_and_server_fills_terminal_name():
    api, database = client()
    assert api.post("/schedules", json=BODY).status_code == 201
    assert database.written["terminal_name"] == "Batam Center Ferry Terminal"


@pytest.mark.parametrize("change", [
    {"cutoff_time": "06:00"}, {"cutoff_time": "07:00"}, {"departure_time": "25:00"},
    {"cutoff_time": None}, {"terminal_id": "TM999"}, {"destination": "Mars"},
    {"cargo_capacity_tons": -1}, {"vessel_type": "  "},
])
def test_invalid_payload_is_rejected(change):
    api, database = client()
    assert api.post("/schedules", json={**BODY, **change}).status_code == 422
    assert database.written is None


@pytest.mark.parametrize("method,path,body", [
    ("post", "/schedules", BODY), ("put", f"/schedules/{ID}", BODY),
    ("patch", f"/schedules/{ID}", {"cutoff_time": "05:00"}), ("delete", f"/schedules/{ID}", None),
])
def test_non_admin_is_forbidden(method, path, body):
    api, _ = client(role=None)
    assert api.request(method, path, json=body).status_code == 403


def test_write_without_login_is_unauthorized():
    app = FastAPI()
    app.include_router(schedules.router, prefix="/schedules")
    assert TestClient(app).post("/schedules", json=BODY).status_code == 401


def test_patch_checks_the_merged_row():
    api, _ = client(rows=[{**BODY, "id": ID, "departure_time": "06:00:00", "cutoff_time": "05:30:00"}])
    assert api.patch(f"/schedules/{ID}", json={"cutoff_time": "05:00"}).status_code == 200
    assert api.patch(f"/schedules/{ID}", json={"departure_time": "04:00"}).status_code == 422


def test_delete_and_missing_row():
    api, _ = client()
    assert api.delete(f"/schedules/{ID}").status_code == 204
    api, _ = client(rows=[])
    assert api.delete(f"/schedules/{ID}").status_code == 404