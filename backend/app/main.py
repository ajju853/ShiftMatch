import json
import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from . import models  # noqa: F401  (tables register karne ke liye)
from .config import get_settings
from .database import Base, engine
from .routers import auth, chat, fees, matches, shifts, users

settings = get_settings()


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        return json.dumps({
            "level": record.levelname, "logger": record.name,
            "message": record.getMessage(),
        })


handler = logging.StreamHandler()
handler.setFormatter(JsonFormatter())
logging.basicConfig(level=logging.INFO, handlers=[handler])
logger = logging.getLogger("shiftmatch")

from contextlib import asynccontextmanager


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Local dev (SQLite) me tables auto-ban jaati hain. Production (Postgres) me
    # `alembic upgrade head` chalao, yahan kuch auto nahi hota.
    if settings.database_url.startswith("sqlite"):
        Base.metadata.create_all(bind=engine)
    if settings.is_dev and settings.jwt_secret == "dev-only-change-me":
        logger.warning("JWT_SECRET default dev value hai — production me .env se badlo")
    yield


app = FastAPI(title="ShiftMatch API", version="1.0.0", lifespan=lifespan,
              description="Tinder-style gig shift matching. Worker free, employer per filled shift fee deta hai.")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.cors_origins.split(",")],
    allow_credentials=True, allow_methods=["*"], allow_headers=["*"],
)


@app.middleware("http")
async def log_requests(request: Request, call_next):
    response = await call_next(request)
    logger.info("%s %s -> %s", request.method, request.url.path, response.status_code)
    return response


@app.get("/health", tags=["meta"])
def health():
    return {"status": "ok", "env": settings.env}


app.include_router(auth.router)
app.include_router(users.router)
app.include_router(shifts.router)
app.include_router(matches.router)
app.include_router(chat.router)
app.include_router(chat.ws_router)
app.include_router(fees.router)
