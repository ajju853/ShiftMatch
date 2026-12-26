from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from .config import get_settings

settings = get_settings()

_connect_args = {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}
# Phase 13: SQLAlchemy's default QueuePool (5 + 10 overflow, 30s timeout)
# is smaller than Starlette's 40-thread sync-endpoint threadpool, and a
# session holds its connection for the whole request. Under load the pool
# -- not the DB -- became the bottleneck: "QueuePool limit of size 5
# overflow 10 reached, connection timed out, timeout 30.00" 500s at
# concurrency >= ~25 (docs/performance/LOAD_TEST_REPORT.md). Size the pool
# to the threadpool; fail in 10s instead of hanging 30s. Multi-instance
# Postgres deployments should front this with PgBouncer and shrink these.
engine = create_engine(
    settings.database_url, connect_args=_connect_args, pool_pre_ping=True,
    pool_size=20, max_overflow=20, pool_timeout=10)

if settings.database_url.startswith("sqlite"):
    @event.listens_for(engine, "connect")
    def _sqlite_pragmas(dbapi_conn, _record):
        # Phase 11: SQLite ships with FK enforcement OFF per connection;
        # without this, orphan rows are silently possible in dev while
        # Postgres rejects them. busy_timeout makes concurrent writers
        # queue instead of erroring with "database is locked".
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA busy_timeout=30000")
        # Phase 13: WAL lets readers proceed while one writer commits.
        # In rollback-journal mode, concurrent booking writers blocked on
        # readers' SHARED locks until busy_timeout (accept c50 collapse in
        # docs/performance/LOAD_TEST_REPORT.md). synchronous=NORMAL is the
        # standard WAL pairing (still crash-safe, fewer fsyncs).
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA synchronous=NORMAL")
        cursor.close()
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
