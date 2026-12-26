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


# SEC-02: interactive docs/OpenAPI only in dev; prod must not publish the
# full API map. Bearer-token auth (no cookies) => CORS credentials off,
# explicit methods/headers, and CSRF is not applicable (no ambient auth).
app = FastAPI(title="ShiftMatch API", version="1.0.0", lifespan=lifespan,
              docs_url="/docs" if settings.is_dev else None,
              redoc_url="/redoc" if settings.is_dev else None,
              openapi_url="/openapi.json" if settings.is_dev else None,
              description="Tinder-style gig shift matching. Worker free, employer per filled shift fee deta hai.")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.cors_origins.split(",") if o.strip()],
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Idempotency-Key"],
    expose_headers=["X-Total-Count"],
)

MAX_BODY_BYTES = 3 * 1024 * 1024  # photo cap is 2MB; everything else is JSON


class BodySizeLimitMiddleware:
    """BH-43: 3MB body cap Content-Length par hi check hota tha — chunked
    bodies (koi Content-Length nahi) cap bypass kar deti thi. Ye pure-ASGI
    guard body ko cap tak buffer karke count karta hai; cap cross hote hi
    handler chalaye bina 413. Buffering bounded hai (cap + ek chunk), aur
    handlers pehle bhi body buffer karte the (JSON/photo bounded reads).
    WebSocket/lifespan scopes untouched."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope.get("type") != "http":
            await self.app(scope, receive, send)
            return
        messages = []
        total = 0
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                messages.append(message)
                break
            if message["type"] != "http.request":
                messages.append(message)
                continue
            total += len(message.get("body", b""))
            if total > MAX_BODY_BYTES:
                response = JSONResponse(status_code=413, content=error_body(
                    "VALIDATION_ERROR", "Request body too large"))
                await response(scope, receive, send)
                return
            messages.append(message)
            if not message.get("more_body", False):
                break

        replay = iter(messages)

        async def replay_receive():
            try:
                return next(replay)
            except StopIteration:
                # Body pura replay ho gaya. Aage ki receive() calls asal
                # disconnect ka wait hain (FileResponse/StreamingResponse
                # inhe poll karte hain) — synthetic disconnect bhejne se
                # photo download beech me abort ho jaata tha (core audit).
                return await receive()

        await self.app(scope, replay_receive, send)


app.add_middleware(BodySizeLimitMiddleware)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    # SEC-02/11: reject oversized bodies before handlers buffer them.
    length = request.headers.get("content-length")
    if length is not None:
        try:
            if int(length) > MAX_BODY_BYTES:
                return JSONResponse(status_code=413, content=error_body(
                    "VALIDATION_ERROR", "Request body too large"))
        except ValueError:
            return JSONResponse(status_code=400, content=error_body(
                "VALIDATION_ERROR", "Invalid Content-Length"))
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    response.headers["Cross-Origin-Resource-Policy"] = "same-site"
    if not request.url.path.startswith(("/docs", "/redoc", "/openapi")):
        response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
        # API responses carry PII; never let a shared cache store them.
        response.headers.setdefault("Cache-Control", "no-store")
    if not settings.is_dev:
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response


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
    return {"status": "ok", "env": settings.env if settings.is_dev else "prod"}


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
