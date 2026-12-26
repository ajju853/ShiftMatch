import json
import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
from fastapi.middleware.cors import CORSMiddleware

from . import models  # noqa: F401  (tables register karne ke liye)
from .config import get_settings
from .database import Base, engine
from .errors import (INTERNAL_SERVER_ERROR, VALIDATION_ERROR, ApiException,
                     code_for, error_body)
from .routers import (admin, auth, chat, disputes, fees, matches, notifications,
                      payments, safety, shifts, users)
from .schemas import HealthOut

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



# ---------------------------------------------------------- error envelope (G10)
@app.exception_handler(ApiException)
async def api_exception_handler(_request: Request, exc: ApiException):
    return JSONResponse(status_code=exc.status_code,
                        content=error_body(exc.code, str(exc.detail), exc.details))


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(_request: Request, exc: StarletteHTTPException):
    message = exc.detail if isinstance(exc.detail, str) else "Request failed"
    return JSONResponse(status_code=exc.status_code,
                        content=error_body(code_for(exc.status_code, message), message))


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request: Request, exc: RequestValidationError):
    errors = [{"loc": [str(x) for x in e["loc"]], "msg": e["msg"], "type": e["type"]}
              for e in exc.errors()]
    message = errors[0]["msg"] if errors else "Validation failed"
    return JSONResponse(status_code=422,
                        content=error_body(VALIDATION_ERROR, message,
                                           {"errors": errors}))


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, exc: Exception):
    logger.exception("Unhandled error: %s", exc)
    return JSONResponse(status_code=500,
                        content=error_body(INTERNAL_SERVER_ERROR, "Internal server error"))

@app.get("/health", response_model=HealthOut, tags=["meta"])
def health():
    return {"status": "ok", "env": settings.env}


app.include_router(auth.router)
app.include_router(users.router)
app.include_router(shifts.router)
app.include_router(matches.router)
app.include_router(chat.router)
app.include_router(chat.ws_router)
app.include_router(fees.router)
app.include_router(admin.router)
app.include_router(notifications.router)
app.include_router(disputes.router)
app.include_router(payments.router)
app.include_router(chat.chat_router)
app.include_router(safety.router)
app.include_router(matches.bulk_router)

# Dev photo storage: local uploads folder static serve hota hai.
# Production me S3 adapter public URL dega, ye mount zaroori nahi rahega.
from pathlib import Path

from fastapi.staticfiles import StaticFiles

_upload_dir = Path(settings.upload_dir)
_upload_dir.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(_upload_dir)), name="uploads")
