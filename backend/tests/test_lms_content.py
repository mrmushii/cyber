from tests.test_auth_rbac import login_dev_student


def test_courses_topics_concepts_and_quiz_hides_answers_before_close(client):
    login_dev_student(client)

    courses = client.get("/api/courses").json()
    assert len(courses) == 1
    assert courses[0]["code"] == "CSE-4744"
    assert len(courses[0]["modules"]) == 4

    sqli_topic = courses[0]["modules"][1]["topics"][0]
    topic_detail = client.get(f"/api/topics/{sqli_topic['id']}").json()
    assert len(topic_detail["concepts"]) >= 1
    assert len(topic_detail["rooms"]) >= 1
    assert len(topic_detail["quizzes"]) == 1

    quiz_id = topic_detail["quizzes"][0]["id"]
    quiz = client.get(f"/api/quizzes/{quiz_id}").json()
    assert quiz["answers_released"] is False
    assert "answer_key" not in quiz["questions"][0]

    # Submit 2 attempts (max_attempts = 2), 3rd rejected
    q1_id = str(quiz["questions"][0]["id"])
    q2_id = str(quiz["questions"][1]["id"])
    r1 = client.post(
        f"/api/quizzes/{quiz_id}/attempt",
        json={"answers": {q1_id: "Parameterized queries / prepared statements", q2_id: "UNION"}},
    )
    assert r1.status_code == 200
    assert r1.json()["score"] == 10.0

    r2 = client.post(f"/api/quizzes/{quiz_id}/attempt", json={"answers": {}})
    assert r2.status_code == 200

    r3 = client.post(f"/api/quizzes/{quiz_id}/attempt", json={"answers": {}})
    assert r3.status_code == 400



def test_seed_dvwa_sqli_is_idempotent_and_adds_room_and_materials():
    from app.models.content import Material
    from app.models.labs import Room
    from app.services.seed_dvwa import DVWA_ROOM_TITLE, OLD_GENERIC_VIDEO_TITLE, seed_dvwa_sqli
    from conftest import TestingSessionLocal

    db = TestingSessionLocal()
    try:
        seed_dvwa_sqli(db)
        seed_dvwa_sqli(db)
        rooms = db.query(Room).filter(Room.title == DVWA_ROOM_TITLE).all()
        assert len(rooms) == 1
        room = rooms[0]
        assert [t.target_image for t in room.tasks] == ["dvwa"] * 5 + [None]
        # per-competency points must be able to reach exactly 25 each
        totals: dict[str, float] = {}
        for t in room.tasks:
            for q in t.questions:
                totals[q.competency] = totals.get(q.competency, 0) + q.points
        assert totals["recognition"] == 25.0 and totals["explanation"] == 25.0 and totals["remediation"] == 50.0
        titles = [m.title for m in db.query(Material).all()]
        assert OLD_GENERIC_VIDEO_TITLE not in titles
        assert sum("DVWA" in t for t in titles) == 2
        assert len(titles) == len(set(titles))
    finally:
        db.close()


def test_quiz_catalog_lists_all_quizzes_with_placement_and_attempts(client):
    login_dev_student(client)

    catalog = client.get("/api/quizzes")
    assert catalog.status_code == 200
    quizzes = catalog.json()
    assert len(quizzes) >= 1
    q = quizzes[0]
    assert q["course_title"] and q["topic_title"]
    assert q["attempts_used"] == 0 and q["best_score"] is None
    assert q["question_count"] >= 1

    client.post(f"/api/quizzes/{q['id']}/attempt", json={"answers": {}})
    after = next(x for x in client.get("/api/quizzes").json() if x["id"] == q["id"])
    assert after["attempts_used"] == 1 and after["best_score"] == 0.0

    topic = client.get("/api/courses").json()[0]["modules"][0]["topics"][0]
    assert isinstance(topic["materials"], list)


def test_quiz_catalog_requires_login(client):
    assert client.get("/api/quizzes").status_code in (401, 403)
