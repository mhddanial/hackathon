import logging
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status
from postgrest.exceptions import APIError
from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator

from auth import AuthenticatedContext, get_authenticated_context
from database import get_supabase_client

router = APIRouter()
logger = logging.getLogger(__name__)
TABLE = "ferry_schedules"

# Terminal dan tujuan yang tersedia. Nama terminal diisi server supaya seragam.
TERMINALS = {
    "TM001": ("batu_ampar", "Pelabuhan Batu Ampar"),
    "TM002": ("batam_center", "Batam Center Ferry Terminal"),
    "TM003": ("sekupang", "Sekupang Ferry Terminal"),
}
DESTINATIONS = {"Harbourfront Singapore", "Tanah Merah Singapore", "Singapore"}
TIME_PATTERN = r"^([01]\d|2[0-3]):[0-5]\d$"


class ScheduleInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    terminal_id: str
    destination: str
    vessel_type: str = Field(min_length=1, max_length=120)
    departure_time: str = Field(pattern=TIME_PATTERN)
    cutoff_time: str = Field(pattern=TIME_PATTERN)
    cargo_capacity_tons: float | None = Field(default=None, ge=0, allow_inf_nan=False)

    @model_validator(mode="after")
    def check_rules(self):
        if self.terminal_id not in TERMINALS:
            raise ValueError("Terminal tidak tersedia")
        if self.destination not in DESTINATIONS:
            raise ValueError("Tujuan tidak tersedia")
        if self.cutoff_time >= self.departure_time:
            raise ValueError("Cutoff harus sebelum jam keberangkatan")
        return self

    def to_row(self) -> dict:
        terminal, terminal_name = TERMINALS[self.terminal_id]
        return {**self.model_dump(), "terminal": terminal, "terminal_name": terminal_name}


class SchedulePatch(BaseModel):
    model_config = ConfigDict(extra="forbid")

    terminal_id: str | None = None
    destination: str | None = None
    vessel_type: str | None = None
    departure_time: str | None = None
    cutoff_time: str | None = None
    cargo_capacity_tons: float | None = None


def require_admin(
    context: AuthenticatedContext = Depends(get_authenticated_context),
) -> AuthenticatedContext:
    if (context.user.app_metadata or {}).get("role") != "admin":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Hanya admin yang boleh mengubah jadwal")
    return context


def run(query) -> list:
    try:
        return query.execute().data
    except APIError as exc:
        if exc.code == "42501":
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Database menolak perubahan") from None
        logger.exception("Schedule query failed")
        raise HTTPException(500, "Gagal memproses jadwal") from None


def found(rows: list) -> dict:
    if not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Jadwal tidak ditemukan")
    return rows[0]


@router.get("")
@router.get("/")
def get_all_schedules():
    """
    Returns all ferry schedules for the dashboard and schedule pages.
    """
    try:
        supabase = get_supabase_client()
        response = supabase.table(TABLE).select("*").execute()

        if not response.data:
            return {"schedules": []}

        return {"schedules": response.data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("", status_code=status.HTTP_201_CREATED)
def create_schedule(payload: ScheduleInput, context: AuthenticatedContext = Depends(require_admin)):
    return found(run(context.database.table(TABLE).insert(payload.to_row())))


@router.put("/{schedule_id}")
def replace_schedule(schedule_id: UUID, payload: ScheduleInput,
                     context: AuthenticatedContext = Depends(require_admin)):
    query = context.database.table(TABLE).update(payload.to_row()).eq("id", str(schedule_id))
    return found(run(query))


@router.patch("/{schedule_id}")
def update_schedule(schedule_id: UUID, payload: SchedulePatch,
                    context: AuthenticatedContext = Depends(require_admin)):
    table = context.database.table
    current = found(run(table(TABLE).select("*").eq("id", str(schedule_id))))
    merged = {name: current.get(name) for name in ScheduleInput.model_fields}
    for name in ("departure_time", "cutoff_time"):
        merged[name] = (merged[name] or "")[:5]
    merged.update(payload.model_dump(exclude_unset=True))
    try:
        checked = ScheduleInput(**merged)
    except ValidationError as exc:
        raise HTTPException(422, "; ".join(error["msg"] for error in exc.errors())) from None
    return found(run(table(TABLE).update(checked.to_row()).eq("id", str(schedule_id))))


@router.delete("/{schedule_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_schedule(schedule_id: UUID, context: AuthenticatedContext = Depends(require_admin)):
    found(run(context.database.table(TABLE).delete().eq("id", str(schedule_id))))
    return Response(status_code=status.HTTP_204_NO_CONTENT)