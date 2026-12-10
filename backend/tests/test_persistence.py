import os
import tempfile
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base, get_db
from app.main import app
from app.services.flag_service import generate_student_flag
from app.services.seed import seed_curriculum


def test_persistence_across_engine_restart():
    """Verify lab instances, submissions, and 4-part scores persist after backend/DB restart."""
    with tempfile.TemporaryDirectory() as tmpdir:
        db_path = os.path.join(tmpdir, "persist.db")
        url = f"sqlite:///{db_path}"

        # Boot 1: seed, login student, start lab, submit flag
        eng1 = create_engine(url, connect_args={"check_same_thread": False})
        Session1 = sessionmaker(autocommit=False, autoflush=False, bind=eng1)
        Base.metadata.create_all(bind=eng1)
        db1 = Session1()
        seed_curriculum(db1)
        db1.close()

        def override1():
            s = Session1()
            try:
                yield s
            finally:
                s.close()

        app.dependency_overrides[get_db] = override1
        with TestClient(app) as c1:
            r_login = c1.post(
                "/api/auth/student/google",
                json={"id_token": "dev", "dev_email": "c233999@iiuc.ac.bd", "dev_hd": "iiuc.ac.bd"},
            )
            assert r_login.status_code == 200
            stu_id = r_login.json()["id"]
            c1.post("/api/auth/student/profile", json={"name": "Tester", "department": "CSE", "semester": "8th"})

            rooms = c1.get("/api/rooms").json()
            sqli_room = next(r for r in rooms if "SQL Injection" in r["title"])
            c1.post(f"/api/rooms/{sqli_room['id']}/start", json={"attackbox_type": "terminal"})
            room_detail = c1.get(f"/api/rooms/{sqli_room['id']}").json()
            flag_q = room_detail["tasks"][0]["questions"][0]
            flag = generate_student_flag(stu_id, "sqli-admin-secret")
            c1.post(f"/api/questions/{flag_q['id']}/submit", json={"answer": flag})
            cookies = c1.cookies

        app.dependency_overrides.clear()
        eng1.dispose()

        # Boot 2: fresh engine & TestClient against the same database file
        eng2 = create_engine(url, connect_args={"check_same_thread": False})
        Session2 = sessionmaker(autocommit=False, autoflush=False, bind=eng2)

        def override2():
            s = Session2()
            try:
                yield s
            finally:
                s.close()

        app.dependency_overrides[get_db] = override2
        with TestClient(app, cookies=cookies) as c2:
            room_after = c2.get(f"/api/rooms/{sqli_room['id']}").json()
            assert room_after["active_lab"] is not None
            assert room_after["competencies"]["recognition"] == 25.0

        app.dependency_overrides.clear()
        eng2.dispose()

