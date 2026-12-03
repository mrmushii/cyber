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

