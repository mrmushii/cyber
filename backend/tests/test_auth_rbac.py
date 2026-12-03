def login_dev_student(client, email="c233125@iiuc.ac.bd", hd="iiuc.ac.bd", complete_profile=True):
    res = client.post(
        "/api/auth/student/google",
        json={"id_token": "dev", "dev_email": email, "dev_hd": hd, "dev_name": "Mushfiq"},
    )
    if res.status_code == 200 and complete_profile:
        client.post(
            "/api/auth/student/profile",
            json={"name": "Mushfiq", "department": "CSE", "semester": "8th"},
        )
    return res


def test_student_iiuc_domain_and_regex_enforced(client):
    # Wrong hd claim
    r1 = client.post(
        "/api/auth/student/google",
        json={"id_token": "dev", "dev_email": "c233125@iiuc.ac.bd", "dev_hd": "gmail.com"},
    )
    assert r1.status_code == 403

    # Non-student email pattern on iiuc.ac.bd
    r2 = client.post(
        "/api/auth/student/google",
        json={"id_token": "dev", "dev_email": "professor@iiuc.ac.bd", "dev_hd": "iiuc.ac.bd"},
    )
    assert r2.status_code == 403

    # Valid IIUC student
    r3 = login_dev_student(client, complete_profile=False)
    assert r3.status_code == 200
    data = r3.json()
    assert data["student_profile"]["student_id"] == "C233125"
    assert data["student_profile"]["completed"] is False

    # Blocked from courses until profile completed
    r_courses = client.get("/api/courses")
    assert r_courses.status_code == 403

    # Complete profile
    r_prof = client.post(
        "/api/auth/student/profile",
        json={"name": "Mushfiq", "department": "CSE", "semester": "8th"},
    )
    assert r_prof.status_code == 200
    assert r_prof.json()["student_profile"]["completed"] is True

    # Now allowed
    assert client.get("/api/courses").status_code == 200


def test_instructor_pending_until_superadmin_approves(client):
    r = client.post("/api/auth/instructor/signup", json={"email": "inst@iiuc.ac.bd", "password": "Password123!"})
    assert r.status_code == 200
    assert r.json()["status"] == "pending"
    inst_id = r.json()["id"]

    # Pending instructor can log in but cannot access instructor endpoints
    r_login = client.post("/api/auth/login", json={"email": "inst@iiuc.ac.bd", "password": "Password123!"})
    assert r_login.status_code == 200
    assert r_login.json()["status"] == "pending"
    assert client.get("/api/instructor/grid").status_code == 403

    # Superadmin logs in and approves
    client.post("/api/auth/login", json={"email": "superadmin@iiuc.ac.bd", "password": "SuperSecure123!"})
    r_app = client.post(f"/api/admin/instructors/{inst_id}/approve")
    assert r_app.status_code == 200
    assert r_app.json()["status"] == "active"

    # Audit log recorded
    logs = client.get("/api/admin/audit-log").json()
    assert any(l["action"] == "instructor:approved" and l["target"] == "inst@iiuc.ac.bd" for l in logs)

    # Instructor can now access grid
    client.post("/api/auth/login", json={"email": "inst@iiuc.ac.bd", "password": "Password123!"})
    assert client.get("/api/instructor/grid").status_code == 200


def test_login_non_leaking_error_and_rate_limit(client):
    for _ in range(10):
        r = client.post("/api/auth/login", json={"email": "nobody@iiuc.ac.bd", "password": "wrong"})
        assert r.status_code == 401
        assert r.json()["detail"] == "Invalid credentials"

    r11 = client.post("/api/auth/login", json={"email": "nobody@iiuc.ac.bd", "password": "wrong"})
    assert r11.status_code == 429


def test_instructor_password_reset_and_admin_role_change_audit(client):
    # Instructor signup + password reset flow
    r_su = client.post("/api/auth/instructor/signup", json={"email": "resetinst@iiuc.ac.bd", "password": "OldPassword1!"})
    assert r_su.status_code == 200
    uid = r_su.json()["id"]

    r_req = client.post("/api/auth/instructor/password-reset-request", json={"email": "resetinst@iiuc.ac.bd"})
    assert r_req.status_code == 200
    token = r_req.json()["dev_reset_token"]
    assert token

    r_conf = client.post(
        "/api/auth/instructor/password-reset-confirm",
        json={"token": token, "new_password": "NewPassword2!"},
    )
    assert r_conf.status_code == 200

    r_login = client.post("/api/auth/login", json={"email": "resetinst@iiuc.ac.bd", "password": "NewPassword2!"})
    assert r_login.status_code == 200

    # Superadmin role change + course creation
    client.post("/api/auth/login", json={"email": "superadmin@iiuc.ac.bd", "password": "SuperSecure123!"})
    r_role = client.post(f"/api/admin/users/{uid}/roles", json={"role_name": "student"})
    assert r_role.status_code == 200
    assert r_role.json()["roles"] == ["student"]

    r_course = client.post("/api/admin/courses", json={"code": "CSE-4745", "title": "Network Security"})
    assert r_course.status_code == 200

    logs = client.get("/api/admin/audit-log").json()
    assert any(l["action"] == "user:role_changed" and l["target"] == "resetinst@iiuc.ac.bd" for l in logs)

