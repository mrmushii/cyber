from tests.test_auth_rbac import login_dev_student


def test_student_cannot_access_admin_or_pseudonymized_export(client):
    login_dev_student(client, email="c233125@iiuc.ac.bd")

    assert client.get("/api/admin/users").status_code == 403
    assert client.get("/api/admin/audit-log").status_code == 403
    assert client.get("/api/instructor/grid").status_code == 403
    assert client.get("/api/instructor/export").status_code == 403

    # Superadmin can export pseudonymized CSV and it must NOT contain real email or C233125
    client.post("/api/auth/login", json={"email": "superadmin@iiuc.ac.bd", "password": "SuperSecure123!"})
    r_exp = client.get("/api/instructor/export")
    assert r_exp.status_code == 200
    csv_text = r_exp.text
    assert "STU-" in csv_text
    assert "c233125" not in csv_text.lower()

