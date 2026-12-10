import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database import Base, SessionLocal, engine
from app.models import *  # noqa: F401, F403
from app.routers import admin, auth, labs, lms
from app.services.seed import seed_curriculum
from app.services.seed_dvwa import seed_dvwa_sqli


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
        seed_dvwa_sqli(db)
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

from urllib.parse import parse_qs, urlparse
import re
from fastapi import Cookie, Depends, Header, HTTPException, Request, status
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session
from app.auth.security import verify_lab_ticket
from app.database import get_db
from app.models.labs import LabInstance

app.include_router(auth.router)
app.include_router(lms.router)
app.include_router(labs.router)
app.include_router(admin.router)


@app.get("/_cv_auth")
def lab_cookie_auth(
    request: Request,
    lab_ticket: str,
    db: Session = Depends(get_db),
):
    host = (request.headers.get("x-forwarded-host") or request.headers.get("host") or "").split(":")[0].lower()
    if not re.match(r"^lab-[a-f0-9]{12}\.localhost$", host):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid lab host")
    instance_id = host.removeprefix("lab-").split(".")[0]
    uid = verify_lab_ticket(lab_ticket, instance_id)
    if not uid:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid lab ticket")
    lab = db.query(LabInstance).filter(LabInstance.id == instance_id, LabInstance.status == "running").first()
    if not lab:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lab not running")
    resp = RedirectResponse(url="/", status_code=status.HTTP_302_FOUND)
    resp.set_cookie(
        key="cv_lab_auth",
        value=lab_ticket,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        max_age=7200,
        path="/",
    )
    return resp


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "cyberverse-lite"}

