import pytest

from app.services.video_url import normalize_video_url
from tests.test_auth_rbac import login_dev_student


@pytest.mark.parametrize(
    "raw,expected",
    [
        ("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s", "https://www.youtube.com/embed/dQw4w9WgXcQ"),
        ("https://youtu.be/dQw4w9WgXcQ?si=abc", "https://www.youtube.com/embed/dQw4w9WgXcQ"),
        ("https://www.youtube.com/shorts/dQw4w9WgXcQ", "https://www.youtube.com/embed/dQw4w9WgXcQ"),
        ("https://www.youtube.com/embed/dQw4w9WgXcQ", "https://www.youtube.com/embed/dQw4w9WgXcQ"),
        ("https://player.vimeo.com/video/12345", "https://player.vimeo.com/video/12345"),
    ],
)
def test_normalize_video_url(raw, expected):
    assert normalize_video_url(raw) == expected


@pytest.mark.parametrize("raw", ["http://youtu.be/dQw4w9WgXcQ", "javascript:alert(1)", "https://youtu.be/short", ""])
def test_normalize_video_url_rejects(raw):
    with pytest.raises(ValueError):
        normalize_video_url(raw)


def test_students_cannot_manage_content(client):
    login_dev_student(client)
    assert client.delete("/api/quizzes/1").status_code == 403
    assert client.put("/api/quizzes/1", json={"title": "x", "questions": []}).status_code == 403
    assert client.patch("/api/materials/1", json={"title": "x"}).status_code == 403
    assert client.delete("/api/materials/1").status_code == 403
    assert client.patch("/api/topics/1", json={"title": "x"}).status_code == 403
    assert client.get("/api/instructor/quizzes/1").status_code == 403


def login_admin(client):
    r = client.post("/api/auth/login", json={"email": "superadmin@iiuc.ac.bd", "password": "SuperSecure123!"})
    assert r.status_code == 200


def test_admin_content_lifecycle(client):
    login_admin(client)
    course = client.get("/api/courses").json()[0]

    # structure: create, edit, delete a path and a class
    mod = client.post(f"/api/courses/{course['id']}/modules", json={"title": "Temp path"}).json()
    topic = client.post(f"/api/modules/{mod['id']}/topics", json={"title": "Temp class"}).json()
    assert client.patch(f"/api/topics/{topic['id']}", json={"title": "Renamed class"}).json()["title"] == "Renamed class"

    # YouTube watch link is normalised on upload; edit and delete the material
    vid = client.post(
        f"/api/topics/{topic['id']}/materials",
        data={"title": "Intro", "type": "video", "url": "https://youtu.be/dQw4w9WgXcQ"},
    ).json()
    topic_detail = client.get(f"/api/topics/{topic['id']}").json()
    assert topic_detail["materials"][0]["url"] == "https://www.youtube.com/embed/dQw4w9WgXcQ"
    bad = client.post(f"/api/topics/{topic['id']}/materials", data={"title": "x", "type": "video", "url": "http://x.test"})
    assert bad.status_code == 400
    assert client.patch(f"/api/materials/{vid['id']}", json={"title": "Intro v2"}).json()["title"] == "Intro v2"
    assert client.patch(f"/api/materials/{vid['id']}", json={"content_md": "x"}).status_code == 400

    # quiz with settings: mcq + short answer, then edit in place
    body = {
        "title": "Temp quiz",
        "time_limit_minutes": 20,
        "max_attempts": 3,
        "closes_at": "2099-01-01T00:00:00Z",
        "questions": [
            {"type": "mcq", "body": "Pick B", "options": ["A", "B"], "answer_key": "B", "points": 2},
            {"type": "short_answer", "body": "Say hi", "answer_key": "hi", "points": 3},
        ],
    }
    qz = client.post(f"/api/topics/{topic['id']}/quizzes", json=body).json()
    full = client.get(f"/api/instructor/quizzes/{qz['id']}").json()
    assert full["max_attempts"] == 3 and full["closes_at"].startswith("2099-01-01")
    assert [q["type"] for q in full["questions"]] == ["mcq", "short_answer"]

    keep_id = full["questions"][0]["id"]
    full["questions"] = [full["questions"][0] | {"points": 4}, {"type": "short_answer", "body": "New", "answer_key": "n", "points": 1}]
    full["title"] = "Temp quiz 2"
    updated = client.put(f"/api/quizzes/{qz['id']}", json=full).json()
    assert updated["title"] == "Temp quiz 2"
    assert updated["questions"][0]["id"] == keep_id and updated["questions"][0]["points"] == 4
    assert len(updated["questions"]) == 2

    # student catalog sees it with its placement
    assert any(q["id"] == qz["id"] for q in client.get("/api/quizzes").json())

    # validation
    for bad_q in (
        {"type": "mcq", "body": "q", "options": ["A"], "answer_key": "A"},
        {"type": "mcq", "body": "q", "options": ["A", "B"], "answer_key": "C"},
        {"type": "short_answer", "body": "q", "answer_key": "a", "points": 0},
    ):
        r = client.post(f"/api/topics/{topic['id']}/quizzes", json={"title": "bad", "questions": [bad_q]})
        assert r.status_code == 422
    r = client.post(
        f"/api/topics/{topic['id']}/quizzes",
        json={"title": "bad", "opens_at": "2030-01-02T00:00:00Z", "closes_at": "2030-01-01T00:00:00Z"},
    )
    assert r.status_code == 422

    # deleting the path removes its classes, materials and quizzes
    assert client.delete(f"/api/modules/{mod['id']}").status_code == 204
    assert client.get(f"/api/topics/{topic['id']}").status_code == 404
    assert client.get(f"/api/instructor/quizzes/{qz['id']}").status_code == 404

    # a class that has practice rooms is protected
    sqli = client.get("/api/courses").json()[0]["modules"][1]["topics"][0]
    assert client.delete(f"/api/topics/{sqli['id']}").status_code == 409


def test_instructor_role_can_manage_structure():
    from app.auth.rbac import ROLE_PERMISSIONS_MAP

    for perm in ("course:manage", "material:create", "material:delete", "quiz:manage", "concept:manage"):
        assert perm in ROLE_PERMISSIONS_MAP["instructor"]
