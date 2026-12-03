import json
from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session

from app.auth.rbac import ALL_PERMISSIONS, ROLE_PERMISSIONS_MAP
from app.auth.security import hash_password
from app.models.content import Concept, Course, Material, Module, Topic, TopicConcept
from app.models.labs import Hint, Question, Room, Task
from app.models.quizzes import Quiz, QuizQuestion
from app.models.users import Permission, Role, RolePermission, User, UserRole
from app.services.flag_service import hash_answer


def seed_rbac(db: Session) -> None:
    perm_map: dict[str, Permission] = {}
    for code in ALL_PERMISSIONS:
        perm = db.query(Permission).filter(Permission.code == code).first()
        if not perm:
            perm = Permission(code=code)
            db.add(perm)
            db.flush()
        perm_map[code] = perm

    for role_name, codes in ROLE_PERMISSIONS_MAP.items():
        role = db.query(Role).filter(Role.name == role_name).first()
        if not role:
            role = Role(name=role_name)
            db.add(role)
            db.flush()
        existing = {
            rp.permission_id
            for rp in db.query(RolePermission).filter(RolePermission.role_id == role.id).all()
        }
        for code in codes:
            pid = perm_map[code].id
            if pid not in existing:
                db.add(RolePermission(role_id=role.id, permission_id=pid))
    db.commit()


def create_superadmin(db: Session, email: str, password: str) -> User:
    seed_rbac(db)
    normalized = email.strip().lower()
    user = db.query(User).filter(User.email == normalized).first()
    if not user:
        user = User(
            email=normalized,
            auth_provider="password",
            password_hash=hash_password(password),
            status="active",
            email_verified=True,
        )
        db.add(user)
        db.flush()
    role = db.query(Role).filter(Role.name == "superadmin").first()
    if role and not db.query(UserRole).filter(UserRole.user_id == user.id, UserRole.role_id == role.id).first():
        db.add(UserRole(user_id=user.id, role_id=role.id))
    db.commit()
    db.refresh(user)
    return user


def seed_curriculum(db: Session) -> None:
    seed_rbac(db)
    if db.query(Course).filter(Course.code == "CSE-4744").first():
        return

    course = Course(
        code="CSE-4744",
        title="Computer Security",
        description="Hands-on security engineering for IIUC CSE students: learn the theory, exploit isolated targets, and verify your patch.",
        version=1,
    )
    db.add(course)
    db.flush()

    # Starter Concept Library (Section 4)
    concepts_data = [
        ("ports", "What a Port Number Is and Why It Exists", "https://www.youtube.com/embed/RDotMcs0Erg",
         "A port number (0–65535) identifies a specific application or service on a host so the OS knows which process receives incoming packets.",
         "flowchart LR\n  Browser -->|TCP :80/:443| WebServer\n  Client -->|TCP :5432| PostgreSQL"),
        ("ip-dns", "IP Addresses and DNS", "https://www.youtube.com/embed/mpQZVYPuDGU",
         "IP addresses route packets across networks; DNS translates human-readable hostnames like `iiuc.ac.bd` into IP addresses.",
         "flowchart LR\n  Browser -->|Query| DNS\n  DNS -->|IP| Browser\n  Browser -->|HTTP| Server"),
        ("http-request", "How an HTTP Request Works", "https://www.youtube.com/embed/iYM2zFP3Zn0",
         "HTTP requests carry a method (GET/POST), headers, and an optional body. Inputs in query strings, headers, or bodies are untrusted.",
         "flowchart LR\n  Client -->|GET /login?user=...| App\n  App -->|200 OK + Set-Cookie| Client"),
        ("cookies-sessions", "Cookies and Sessions", "https://www.youtube.com/embed/sovAIX4doOE",
         "Cookies store session tokens in the browser. `HttpOnly` blocks JavaScript (`document.cookie`) from reading them during XSS.",
         "flowchart LR\n  Login -->|Set-Cookie: HttpOnly| Browser\n  XSS -->|document.cookie| Blocked"),
        ("hashing-vs-encryption", "Hashing vs Encryption", "https://www.youtube.com/embed/cczlpiiu42M",
         "Hashing is one-way (passwords, integrity). Encryption is reversible with a key (confidentiality).",
         "flowchart LR\n  Plaintext -->|Hash| Digest\n  Plaintext -->|Encrypt + Key| Ciphertext -->|Decrypt + Key| Plaintext"),
        ("db-query", "How a Database Query Is Built", "https://www.youtube.com/embed/ciNHn38EyRc",
         "String concatenation mixes SQL code and user data, enabling SQL injection. Parameterized queries keep data separate from SQL syntax.",
         "flowchart LR\n  Concat[\"f'SELECT * FROM users WHERE u={user}'\"] -->|Unsafe| SQLi\n  Param[\"cursor.execute('... WHERE u=?', (user,))\"] -->|Safe| Parameterized"),
    ]
    concept_objs: dict[str, Concept] = {}
    for slug, title, video_url, summary_md, diagram in concepts_data:
        c = Concept(slug=slug, title=title, video_url=video_url, summary_md=summary_md, diagram_mermaid=diagram)
        db.add(c)
        db.flush()
        concept_objs[slug] = c

    modules_spec = [
        ("01 Security Foundations", "CIA triad, networking basics, ports, HTTP, and threat modeling.", 1),
        ("02 Web Application Security", "SQL injection, Cross-Site Scripting (XSS), and OWASP Juice Shop.", 2),
        ("03 Authentication and Defense", "Sessions, cookies, RBAC, and secure password storage.", 3),
        ("04 Cryptography Essentials", "Classical ciphers, XOR, hashing, and weak RSA.", 4),
    ]
    modules: list[Module] = []
    for title, desc, order in modules_spec:
        m = Module(course_id=course.id, title=title, description=desc, order=order)
        db.add(m)
        db.flush()
        modules.append(m)

    # Topics
    t_http = Topic(module_id=modules[0].id, title="HTTP, Ports & Networking Basics", summary="Understand ports, DNS, and HTTP request anatomy.", order=1)
    t_sqli = Topic(module_id=modules[1].id, title="SQL Injection (SQLi)", summary="Exploit string-concatenated SQL queries, explain root cause, and patch with parameterized queries.", order=1)
    t_xss = Topic(module_id=modules[1].id, title="Cross-Site Scripting (XSS)", summary="Exploit reflected/stored XSS against an admin bot and understand HttpOnly & output encoding.", order=2)
    t_auth = Topic(module_id=modules[2].id, title="Cookies, Sessions & Access Control", summary="Session hijacking, RBAC enforcement, and Argon2 password hashing.", order=1)
    t_crypto = Topic(module_id=modules[3].id, title="Cryptography Workbench", summary="Break Caesar/Vigenère, repeated-key XOR, unsalted MD5, and weak RSA in the browser.", order=1)
    for t in [t_http, t_sqli, t_xss, t_auth, t_crypto]:
        db.add(t)
    db.flush()

    # Link concepts to topics
    links = [
        (t_http.id, "ports"), (t_http.id, "ip-dns"), (t_http.id, "http-request"),
        (t_sqli.id, "http-request"), (t_sqli.id, "db-query"),
        (t_xss.id, "http-request"), (t_xss.id, "cookies-sessions"),
        (t_auth.id, "cookies-sessions"), (t_auth.id, "hashing-vs-encryption"),
        (t_crypto.id, "hashing-vs-encryption"),
    ]
    for tid, slug in links:
        db.add(TopicConcept(topic_id=tid, concept_id=concept_objs[slug].id))

    # Sample Materials
    db.add_all([
        Material(
            topic_id=t_sqli.id,
            title="SQL Injection Lecture Notes",
            type="note",
            content_md="# SQL Injection\n\nNever build SQL queries with f-strings or string concatenation:\n```python\n# Vulnerable\ncursor.execute(f\"SELECT * FROM users WHERE username = '{username}'\")\n\n# Fixed\ncursor.execute(\"SELECT * FROM users WHERE username = ?\", (username,))\n```",
        ),
        Material(
            topic_id=t_sqli.id,
            title="OWASP SQL Injection Overview (Video)",
            type="video",
            url="https://www.youtube.com/embed/ciNHn38EyRc",
        ),
        Material(
            topic_id=t_xss.id,
            title="XSS & Cookie Protection Notes",
            type="note",
            content_md="# Cross-Site Scripting (XSS)\n\nEscape untrusted HTML output and mark session cookies `HttpOnly`.",
        ),
        Material(
            topic_id=t_crypto.id,
            title="Symmetric & Asymmetric Crypto Primer",
            type="note",
            content_md="# Cryptography Essentials\n\n- **Caesar/Vigenère**: vulnerable to frequency analysis.\n- **Repeated-key XOR**: vulnerable when key length is shorter than plaintext.\n- **Unsalted MD5**: vulnerable to wordlist/rainbow attacks.\n- **Weak RSA**: small `n` can be factored to recover `d`.",
        ),
    ])

    # SQLi Room (4-competency assessment)
    r_sqli = Room(
        topic_id=t_sqli.id,
        title="SQL Injection: Break & Fix",
        difficulty="beginner",
        description="Attack a vulnerable SQLite login app on `MACHINE_IP:5000`, extract the flag from `admin_secrets`, explain why it worked, and patch the Python code.",
        lab_mode="container",
        version=1,
        rubric_version=1,
    )
    db.add(r_sqli)
    db.flush()

    task_sqli_1 = Task(
        room_id=r_sqli.id,
        title="Task 1: Recognition — Exploit the Login",
        body_md="Start the machine and open `http://MACHINE_IP:5000` from your AttackBox. Bypass authentication or dump `admin_secrets` to retrieve your per-student flag.",
        target_image="sqli-box",
        order=1,
    )
    task_sqli_2 = Task(
        room_id=r_sqli.id,
        title="Task 2: Explanation — Root Cause",
        body_md="Identify why the vulnerable query allowed unauthorized access.",
        target_image="sqli-box",
        order=2,
    )
    task_sqli_3 = Task(
        room_id=r_sqli.id,
        title="Task 3: Remediation & Verification — Patch the Code",
        body_md="Fix the `login_user` function below using parameterized queries. The patch checker will run both the **exploit suite** (must fail) and **functionality suite** (must pass).",
        target_image="sqli-box",
        order=3,
    )
    db.add_all([task_sqli_1, task_sqli_2, task_sqli_3])
    db.flush()

    q_sqli_flag = Question(
        task_id=task_sqli_1.id,
        prompt="Submit the flag from `admin_secrets`:",
        type="flag",
        points=25.0,
        competency="recognition",
        challenge_id="sqli-admin-secret",
        order=1,
    )
    q_sqli_explain = Question(
        task_id=task_sqli_2.id,
        prompt="Which statement best explains why `' OR '1'='1` bypassed the login?",
        type="mcq",
        options_json=json.dumps([
            "User input was concatenated directly into the SQL command string",
            "SQLite does not support password hashing",
            "HTTPS was disabled on port 5000",
            "The browser cached the admin cookie",
        ]),
        answer_hash=hash_answer("User input was concatenated directly into the SQL command string"),
        points=25.0,
        competency="explanation",
        order=1,
    )
    starter_sqli_code = (
        "def login_user(conn, username: str, password: str):\n"
        "    cursor = conn.cursor()\n"
        "    # VULNERABLE: fix this query!\n"
        "    query = f\"SELECT id, username, role FROM users WHERE username = '{username}' AND password = '{password}'\"\n"
        "    cursor.execute(query)\n"
        "    return cursor.fetchone()\n"
    )
    q_sqli_patch = Question(
        task_id=task_sqli_3.id,
        prompt="Patch `login_user` and click Verify Patch (25 pts Remediation + 25 pts Verification):",
        type="patch",
        points=50.0,
        competency="remediation",
        starter_code=starter_sqli_code,
        order=1,
    )
    db.add_all([q_sqli_flag, q_sqli_explain, q_sqli_patch])
    db.flush()

    db.add_all([
        Hint(question_id=q_sqli_flag.id, body="Try `' UNION SELECT ... FROM admin_secrets--` in the username field.", cost_pct=10, order=1),
        Hint(question_id=q_sqli_flag.id, body="Check `curl -s -X POST http://MACHINE_IP:5000/login -d \"username=' OR 1=1--&password=x\"`.", cost_pct=25, order=2),
    ])

    # XSS Room
    r_xss = Room(
        topic_id=t_xss.id,
        title="XSS: Stealing the Admin Cookie",
        difficulty="intermediate",
        description="Exploit a stored XSS vulnerability on `MACHINE_IP:5001` where a headless admin bot visits your comment holding the flag in a cookie.",
        lab_mode="container",
        version=1,
        rubric_version=1,
    )
    db.add(r_xss)
    db.flush()
    task_xss = Task(
        room_id=r_xss.id,
        title="Task 1: Capture the Admin Bot Cookie",
        body_md="Post a payload on `http://MACHINE_IP:5001` that exfiltrates `document.cookie` to your AttackBox listener.",
        target_image="xss-box",
        order=1,
    )
    db.add(task_xss)
    db.flush()
    db.add_all([
        Question(
            task_id=task_xss.id,
            prompt="Submit the flag from the admin bot's cookie:",
            type="flag",
            points=50.0,
            competency="recognition",
            challenge_id="xss-admin-cookie",
            order=1,
        ),
        Question(
            task_id=task_xss.id,
            prompt="Which cookie attribute prevents JavaScript (`document.cookie`) from reading a session cookie?",
            type="short_answer",
            answer_regex=r"^(?i)http[-_]?only$",
            points=50.0,
            competency="remediation",
            order=2,
        ),
    ])

    # Crypto Room (browser-based, no container)
    r_crypto = Room(
        topic_id=t_crypto.id,
        title="Browser Crypto Lab: Classical, XOR, MD5 & Weak RSA",
        difficulty="beginner",
        description="Crack ciphers and weak hashes directly in your browser using the built-in Web Crypto workbench—no container required.",
        lab_mode="browser_crypto",
        version=1,
        rubric_version=1,
    )
    db.add(r_crypto)
    db.flush()
    task_crypto = Task(
        room_id=r_crypto.id,
        title="Task 1: Crack Classical & Weak Primitives",
        body_md="Use the Browser Crypto Workbench on the right to decode Caesar, XOR, MD5, and factor a small RSA modulus.",
        target_image=None,
        order=1,
    )
    db.add(task_crypto)
    db.flush()
    db.add_all([
        Question(
            task_id=task_crypto.id,
            prompt="Decode the Caesar-shifted ciphertext `FBEHUYHUVH{FDHVDU_VKLIW}` (shift 3):",
            type="short_answer",
            answer_regex=r"^CYBERVERSE\{CAESAR_SHIFT\}$",
            points=25.0,
            competency="recognition",
            order=1,
        ),
        Question(
            task_id=task_crypto.id,
            prompt="What is the plaintext of MD5 `5f4dcc3b5aa765d61d8327deb882cf99`?",
            type="short_answer",
            answer_regex=r"^password$",
            points=25.0,
            competency="explanation",
            order=2,
        ),
        Question(
            task_id=task_crypto.id,
            prompt="For weak RSA with `p=61, q=53, e=17`, what is `n = p * q`?",
            type="short_answer",
            answer_regex=r"^3233$",
            points=25.0,
            competency="remediation",
            order=3,
        ),
        Question(
            task_id=task_crypto.id,
            prompt="Why should passwords use Argon2 or bcrypt instead of unsalted MD5?",
            type="mcq",
            options_json=json.dumps([
                "Argon2/bcrypt use per-user salts and are intentionally slow/memory-hard",
                "MD5 produces strings that are too long for SQLite",
                "Argon2 encrypts passwords so admins can decrypt them",
                "MD5 cannot hash numbers",
            ]),
            answer_hash=hash_answer("Argon2/bcrypt use per-user salts and are intentionally slow/memory-hard"),
            points=25.0,
            competency="verification",
            order=4,
        ),
    ])

    # OWASP Juice Shop Room
    r_juice = Room(
        topic_id=t_sqli.id,
        title="OWASP Juice Shop: SQLi & XSS Challenges",
        difficulty="intermediate",
        description="Attack OWASP Juice Shop on `http://MACHINE_IP:3000` from your AttackBox in CTF mode. Mapped challenges: Login Admin, Login Jim, DOM XSS, and Reflected XSS.",
        lab_mode="container",
        version=1,
        rubric_version=1,
    )
    db.add(r_juice)
    db.flush()
    task_juice = Task(
        room_id=r_juice.id,
        title="Task 1: Exploit Juice Shop Challenges",
        body_md="Start the Juice Shop machine and solve `Login Admin`, `Login Jim`, or `DOM XSS` at `http://MACHINE_IP:3000`. Solves are recorded automatically via webhook or by submitting the CTF flag.",
        target_image="juice-shop",
        order=1,
    )
    db.add(task_juice)
    db.flush()
    db.add_all([
        Question(
            task_id=task_juice.id,
            prompt="Submit your Juice Shop CTF flag for Login Admin:",
            type="flag",
            points=25.0,
            competency="recognition",
            challenge_id="juice-login-admin",
            order=1,
        ),
        Question(
            task_id=task_juice.id,
            prompt="Which HTTP parameter or input vector enabled the Login Admin bypass in Juice Shop?",
            type="short_answer",
            answer_regex=r"(?i)(email|sql|sqlite|admin@juice-sh\.op)",
            points=25.0,
            competency="explanation",
            order=2,
        ),
    ])

    # Sample Quiz on SQL Injection
    now = datetime.now(timezone.utc)
    quiz = Quiz(
        topic_id=t_sqli.id,
        title="SQL Injection Mastery Quiz",
        time_limit_minutes=15,
        max_attempts=2,
        opens_at=now - timedelta(days=1),
        closes_at=now + timedelta(days=30),
        version=1,
    )
    db.add(quiz)
    db.flush()
    db.add_all([
        QuizQuestion(
            quiz_id=quiz.id,
            type="mcq",
            body="Which technique prevents SQL injection at the database driver level?",
            options_json=json.dumps(["Parameterized queries / prepared statements", "Base64 encoding", "Hiding the form", "Using GET instead of POST"]),
            answer_key="Parameterized queries / prepared statements",
            explanation="Parameterized queries bind user input as data rather than executable SQL syntax.",
            points=5.0,
            order=1,
        ),
        QuizQuestion(
            quiz_id=quiz.id,
            type="short_answer",
            body="Name the SQL clause commonly used in SQLi to combine results from another table (one word):",
            answer_key="UNION",
            explanation="UNION appends the results of a second SELECT query to the original query.",
            points=5.0,
            order=2,
        ),
    ])

    db.commit()

