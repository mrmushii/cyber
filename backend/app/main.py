import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database import Base, SessionLocal, engine
from app.models import *  # noqa: F401, F403
from app.routers import admin, auth, labs, lms
from app.services.seed import seed_curriculum


@asynccontextmanager
async def lifespan(app: FastAPI):
    cfg = get_settings()
    if os.getenv("ENV") == "production" and (
        "change-me" in cfg.secret_key or "dev-session" in cfg.secret_key or "change-me" in cfg.flag_hmac_secret
    ):
        raise RuntimeError("Production startup blocked: SECRET_KEY and FLAG_HMAC_SECRET must be overridden.")
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_curriculum(db)
    finally:
        db.close()
    yield


settings = get_settings()
app = FastAPI(title=settings.app_name, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url, "http://localhost:3000", "http://localhost"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(lms.router)
app.include_router(labs.router)
app.include_router(admin.router)


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "cyberverse-lite"}

