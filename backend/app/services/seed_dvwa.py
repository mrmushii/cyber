"""Idempotent content migration: DVWA-based SQL injection room and PDF-derived materials.

`seed_curriculum` returns early once the course exists, so content added later lives here and is
safe to run on every startup. It only inserts what is missing and never touches student data.
"""

import json

from sqlalchemy.orm import Session

from app.models.content import Material, Topic
from app.models.labs import Hint, Question, Room, Task
from app.services.flag_service import hash_answer

SQLI_TOPIC_TITLE = "SQL Injection (SQLi)"
DVWA_ROOM_TITLE = "SQL Injection on DVWA: Detect, Union & Fix"
OLD_GENERIC_VIDEO_TITLE = "OWASP SQL Injection Overview (Video)"

DVWA_KALI_VIDEO = ("Setting up DVWA on Kali Linux (Video)", "https://www.youtube.com/embed/tjc58IGE2oA")
DVWA_WINDOWS_VIDEO = ("Optional: run DVWA at home on Windows with XAMPP (Video)", "https://www.youtube.com/embed/F0gX6Ykv3Q0")

BASICS_NOTE = (
    "SQL Injection: Basics and Types",
    """# SQL Injection

SQL injection is a vulnerability where an attacker interferes with the SQL queries an application makes to its database.

## SQL you need to know
- `SELECT` reads rows, `UNION` combines the output of two queries, `WHERE` filters, `ORDER BY` sorts.
- String delimiters: `'...'` and `"..."`. Comment delimiters: `--`, `/*` and `#`.

## Types of SQLi
1. **In-band, error-based**: detailed database errors leak table names, column names and versions. Example: `' ORDER BY 999 --`.
2. **In-band, union-based**: append your own `SELECT` to the original result. Example: `1' UNION SELECT username, password FROM logins--`.
3. **Blind, boolean-based**: no data or errors, only a true/false difference. `1' AND 1=1--` loads normally, `1' AND 1=2--` does not.
4. **Blind, time-based**: make the database pause, for example `SLEEP(5)`.
5. **Out-of-band**: make the database send data to a server you control.

## Preventing SQLi
- Use prepared statements (parameterized queries): fix the query structure first, then bind each input as data.
- Run the application with least-privilege database accounts.
- Validate input against an allow-list as a secondary defense.

```python
# Vulnerable
cursor.execute(f"SELECT account_balance FROM user_data WHERE user_name = '{name}'")

# Fixed
cursor.execute("SELECT account_balance FROM user_data WHERE user_name = ?", (name,))
```
""",
)

UNION_NOTE = (
    "UNION Attacks: Finding the Column Count",
    """# UNION attacks

`SELECT a, b FROM table1 UNION SELECT c, d FROM table2` returns one result set. For the injected query to work:
- both queries must return the **same number of columns**
- the column **data types must be compatible**

## Step 1: find the number of columns
**Method 1, ORDER BY.** Increase the column index until the page errors or changes:
```
' ORDER BY 1--
' ORDER BY 2--
' ORDER BY 3--
```
The last index that works is the column count.

**Method 2, UNION SELECT NULL.** Add one `NULL` at a time:
```
' UNION SELECT NULL--
' UNION SELECT NULL,NULL--
' UNION SELECT NULL,NULL,NULL--
```
`NULL` converts to every common data type, so it works whatever the real column types are. When the count matches, you usually get one extra row of nulls.

## Step 2: extract data
Replace the `NULL`s with real columns, for example `1' UNION SELECT user, password FROM users-- -`.

More: https://portswigger.net/web-security/sql-injection/union-attacks
""",
)

TASK_SETUP_BODY = (
    "Start the **Desktop** AttackBox (DVWA needs a browser) and open `http://MACHINE_IP` in it. This is the same DVWA you saw installed in the video. "
    "Log in with the default DVWA credentials from the video, click **Setup / Reset DB** then **Create / Reset Database**, "
    "log in again, and set **DVWA Security** to **Low**. Open the **SQL Injection** page: it takes a user ID and shows the matching user."
)
TASK_DETECT_BODY = (
    "In the **User ID** box, submit `1` and note the output. Then break the query with `1'` and read the error. "
    "Compare `1' AND 1=1-- -` with `1' AND 1=2-- -`. (In DVWA the `-- ` comment needs a trailing space, which is why `-- -` is used.)"
)
TASK_COLUMNS_BODY = (
    "Find how many columns the original query returns using the **ORDER BY** method: submit `1' ORDER BY 1-- -`, "
    "`1' ORDER BY 2-- -`, `1' ORDER BY 3-- -` and watch for the error."
)
TASK_NULL_BODY = (
    "Confirm the count with the **UNION SELECT NULL** method: `1' UNION SELECT NULL-- -`, then `1' UNION SELECT NULL,NULL-- -`. "
    "Then see which column is shown on the page with `1' UNION SELECT 'a','b'-- -`."
)
TASK_EXTRACT_BODY = (
    "Use what you found to read other tables. Start with `1' UNION SELECT user, password FROM users-- -`. "
    "Then list every table with `1' UNION SELECT table_schema, table_name FROM information_schema.tables WHERE table_schema NOT IN ('information_schema','mysql','performance_schema')-- -` "
    "and read the `secrets` table in the `cv` database to find your per-student flag."
)
TASK_FIX_BODY = (
    "DVWA's vulnerable code builds the query by string concatenation. Fix the Python version below with a parameterized query. "
    "The patch checker runs the **exploit suite** (must fail) and the **functionality suite** (must pass)."
)

STARTER_CODE = (
    "def login_user(conn, username: str, password: str):\n"
    "    cursor = conn.cursor()\n"
    "    # VULNERABLE: fix this query!\n"
    "    query = f\"SELECT id, username, role FROM users WHERE username = '{username}' AND password = '{password}'\"\n"
    "    cursor.execute(query)\n"
    "    return cursor.fetchone()\n"
)


def _ensure_material(db: Session, topic: Topic, title: str, **fields) -> None:
    exists = db.query(Material).filter(Material.topic_id == topic.id, Material.title == title).first()
    if not exists:
        db.add(Material(topic_id=topic.id, title=title, **fields))


def _mcq(db: Session, task: Task, prompt: str, correct: str, wrong: list[str], points: float, competency: str, order: int) -> Question:
    q = Question(
        task_id=task.id,
        prompt=prompt,
        type="mcq",
        options_json=json.dumps([correct, *wrong]),
        answer_hash=hash_answer(correct),
        points=points,
        competency=competency,
        order=order,
    )
    db.add(q)
    return q


def seed_dvwa_sqli(db: Session) -> None:
    topic = db.query(Topic).filter(Topic.title == SQLI_TOPIC_TITLE).first()
    if topic is None:
        return  # curriculum not seeded (or customised); nothing to attach to

    db.query(Material).filter(
        Material.topic_id == topic.id, Material.title == OLD_GENERIC_VIDEO_TITLE, Material.type == "video"
    ).delete()
    _ensure_material(db, topic, DVWA_KALI_VIDEO[0], type="video", url=DVWA_KALI_VIDEO[1])
    _ensure_material(db, topic, DVWA_WINDOWS_VIDEO[0], type="video", url=DVWA_WINDOWS_VIDEO[1])
    _ensure_material(db, topic, BASICS_NOTE[0], type="note", content_md=BASICS_NOTE[1])
    _ensure_material(db, topic, UNION_NOTE[0], type="note", content_md=UNION_NOTE[1])

    if db.query(Room).filter(Room.title == DVWA_ROOM_TITLE).first():
        db.commit()
        return

    room = Room(
        topic_id=topic.id,
        title=DVWA_ROOM_TITLE,
        difficulty="beginner",
        description=(
            "Attack the Damn Vulnerable Web Application (DVWA) from your AttackBox: detect SQL injection, "
            "count columns, run a UNION attack to read the flag, then patch the code."
        ),
        lab_mode="container",
        version=1,
        rubric_version=1,
    )
    db.add(room)
    db.flush()

    def task(order: int, title: str, body: str, image: str | None = "dvwa") -> Task:
        t = Task(room_id=room.id, title=title, body_md=body, target_image=image, order=order)
        db.add(t)
        db.flush()
        return t

    t0 = task(1, "Task 1: Setup, Log in to DVWA", TASK_SETUP_BODY)
    t1 = task(2, "Task 2: Detect the Injection", TASK_DETECT_BODY)
    t2 = task(3, "Task 3: Count the Columns (ORDER BY)", TASK_COLUMNS_BODY)
    t3 = task(4, "Task 4: Confirm with UNION SELECT NULL", TASK_NULL_BODY)
    t4 = task(5, "Task 5: Extract Data with UNION", TASK_EXTRACT_BODY)
    t5 = task(6, "Task 6: Remediate and Verify, Patch the Code", TASK_FIX_BODY, image=None)

    db.add(Question(
        task_id=t0.id,
        prompt="What is the default DVWA password for the `admin` user?",
        type="short_answer",
        answer_regex=r"^password$",
        points=5.0,
        competency="recognition",
        order=1,
    ))
    _mcq(
        db, t1,
        "Submitting `1'` returned a database error message. Which type of SQL injection does this error show?",
        "Error-based, in-band: the error message leaks information",
        ["Out-of-band: the data is sent to a DNS server", "Time-based blind: the response is delayed", "None: the error means the input was sanitized"],
        10.0, "explanation", 1,
    )
    db.add(Question(
        task_id=t2.id,
        prompt="How many columns does the original query return? (the last `ORDER BY` index that did not error)",
        type="short_answer",
        answer_regex=r"^2$",
        points=5.0,
        competency="recognition",
        order=1,
    ))
    _mcq(
        db, t3,
        "Why do we inject `NULL` values instead of strings or numbers when counting columns?",
        "NULL converts to every common data type, so the data types always match",
        ["NULL makes the database ignore the original query", "NULL bypasses the password check", "NULL is the only value `UNION` accepts"],
        10.0, "explanation", 1,
    )
    flag_q = Question(
        task_id=t4.id,
        prompt="Submit the flag from the `cv.secrets` table:",
        type="flag",
        points=15.0,
        competency="recognition",
        challenge_id="dvwa-sqli-secret",
        order=1,
    )
    db.add(flag_q)
    _mcq(
        db, t4,
        "The `password` column from `users` holds 32 hexadecimal characters such as `5f4dcc3b5aa765d61d8327deb882cf99`. What is it?",
        "An unsalted MD5 hash, which is weak and can be cracked with a wordlist",
        ["Encrypted text that can be decrypted with a key", "A random session token", "A Base64 encoded password"],
        5.0, "explanation", 2,
    )
    db.add(Question(
        task_id=t5.id,
        prompt="Patch `login_user` and click Verify Patch (25 pts Remediation + 25 pts Verification):",
        type="patch",
        points=50.0,
        competency="remediation",
        starter_code=STARTER_CODE,
        order=1,
    ))
    db.flush()
    db.add_all([
        Hint(question_id=flag_q.id, body="List the tables first: `1' UNION SELECT table_schema, table_name FROM information_schema.tables WHERE table_schema NOT IN ('information_schema','mysql','performance_schema')-- -`.", cost_pct=10, order=1),
        Hint(question_id=flag_q.id, body="Then read it: `1' UNION SELECT NULL, flag FROM cv.secrets-- -`.", cost_pct=25, order=2),
    ])
    db.commit()
