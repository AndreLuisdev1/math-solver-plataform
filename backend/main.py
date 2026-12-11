import asyncio
import os
from contextlib import asynccontextmanager
from datetime import datetime
from typing import Literal

import psycopg
from fastapi import FastAPI, HTTPException
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from pydantic import BaseModel, Field

from engine import CalculationError, calculate
from equations import solve_equation
from plots import build_plot
from systems import solve_system


def connect():
    return psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row, connect_timeout=5)


def init_database():
    with connect() as db:
        db.execute("""
            CREATE TABLE IF NOT EXISTS calculations (
                id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                expression text NOT NULL,
                result text NOT NULL,
                steps jsonb NOT NULL,
                created_at timestamptz NOT NULL DEFAULT now()
            )
        """)
        db.execute("ALTER TABLE calculations ADD COLUMN IF NOT EXISTS latex text")
        db.execute("ALTER TABLE calculations ADD COLUMN IF NOT EXISTS x text")
        db.execute("ALTER TABLE calculations ADD COLUMN IF NOT EXISTS angle text")
        db.execute("ALTER TABLE calculations ADD COLUMN IF NOT EXISTS kind text")


@asynccontextmanager
async def lifespan(_app):
    for attempt in range(10):
        try:
            await asyncio.to_thread(init_database)
            break
        except psycopg.OperationalError:
            if attempt == 9:
                raise
            await asyncio.sleep(1)
    yield



app = FastAPI(title="Math Solver Platform", lifespan=lifespan)


class CalculationInput(BaseModel):
    expression: str = Field(max_length=160)
    latex: str | None = Field(default=None, max_length=1024, pattern=r"^[^\x00]*$")
    x: str | None = Field(default=None, max_length=40)
    angle: Literal["deg", "rad"] = "deg"


class Step(BaseModel):
    rule: str
    equation: str
    explanation: str | None = None


class Calculation(BaseModel):
    id: int
    expression: str
    result: str
    steps: list[Step]
    created_at: datetime
    latex: str | None = None
    x: str | None = None
    angle: Literal["deg", "rad"] | None = None
    kind: Literal["calculation", "equation", "system"] | None = None


class PlotInput(BaseModel):
    expression: str = Field(max_length=160)
    x_min: float = Field(allow_inf_nan=False)
    x_max: float = Field(allow_inf_nan=False)
    y_min: float = Field(allow_inf_nan=False)
    y_max: float = Field(allow_inf_nan=False)


class PlotPoint(BaseModel):
    kind: Literal["root", "intercept", "intersection"]
    x: float
    y: float
    label: str


class Plot(BaseModel):
    title: str
    segments: list[list[tuple[float, float]]]
    points: list[PlotPoint]
    description: str
    angle_unit: Literal["rad"]


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.post("/api/calculations", status_code=201, response_model=Calculation, response_model_exclude_unset=True)
def create_calculation(request: CalculationInput):
    try:
        if ";" in request.expression:
            item = solve_system(request.expression)
        elif "=" in request.expression:
            item = solve_equation(request.expression)
        else:
            item = calculate(request.expression, request.x, request.angle)
    except CalculationError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    with connect() as db:
        return db.execute(
            "INSERT INTO calculations (expression, result, steps, latex, x, angle, kind) VALUES (%s, %s, %s, %s, %s, %s, %s) RETURNING *",
            (item["expression"], item["result"], Jsonb(item["steps"]), request.latex, item["x"], item["angle"], item["kind"]),
        ).fetchone()


@app.post("/api/plots", response_model=Plot)
def create_plot(request: PlotInput):
    try:
        return build_plot(request.expression, request.x_min, request.x_max, request.y_min, request.y_max)
    except CalculationError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.get("/api/calculations", response_model=list[Calculation], response_model_exclude_unset=True)
def list_calculations():
    with connect() as db:
        return db.execute("SELECT * FROM calculations ORDER BY id DESC LIMIT 30").fetchall()
