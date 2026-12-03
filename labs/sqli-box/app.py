import os
import sqlite3
from flask import Flask, request, render_template_string

app = Flask(__name__)
DB_PATH = "/tmp/sqli_lab.db"


def init_db():
    flag = os.getenv("CYBERVERSE_FLAG", "CYBERVERSE{dev_sqli_flag}")
    conn = sqlite3.connect(DB_PATH)
    conn.execute("DROP TABLE IF EXISTS users")
    conn.execute("DROP TABLE IF EXISTS admin_secrets")
    conn.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT, password TEXT, role TEXT)")
    conn.execute("CREATE TABLE admin_secrets (id INTEGER PRIMARY KEY, secret_name TEXT, flag TEXT)")
    conn.execute("INSERT INTO users (username, password, role) VALUES ('alice', 'alice123', 'student')")
    conn.execute("INSERT INTO users (username, password, role) VALUES ('admin', 'sup3r_s3cr3t_admin', 'admin')")
    conn.execute("INSERT INTO admin_secrets (secret_name, flag) VALUES ('root_flag', ?)", (flag,))
    conn.commit()
    conn.close()


HTML = """
<!doctype html>
<html>
<head><title>IIUC Portal (Vulnerable SQLi Lab)</title></head>
<body style="font-family:sans-serif;max-width:480px;margin:40px auto;">
  <h2>Student Portal Login</h2>
  <form method="POST" action="/login">
    <input name="username" placeholder="Username" /><br/><br/>
    <input name="password" type="password" placeholder="Password" /><br/><br/>
    <button type="submit">Login</button>
  </form>
  {% if msg %}<p>{{ msg }}</p>{% endif %}
</body>
</html>
"""


@app.route("/", methods=["GET"])
def index():
    return render_template_string(HTML, msg="")


@app.route("/login", methods=["POST"])
def login():
    username = request.form.get("username", "")
    password = request.form.get("password", "")
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()
    # Intentionally vulnerable to SQL Injection for CSE-4744 lab
    query = f"SELECT id, username, role FROM users WHERE username = '{username}' AND password = '{password}'"
    try:
        cur.execute(query)
        row = cur.fetchone()
    except sqlite3.Error as exc:
        conn.close()
        return render_template_string(HTML, msg=f"SQL Error: {exc}"), 500
    conn.close()
    if row:
        return render_template_string(HTML, msg=f"Welcome {row[1]} (role={row[2]})")
    return render_template_string(HTML, msg="Invalid username or password"), 401


if __name__ == "__main__":
    init_db()
    app.run(host="0.0.0.0", port=5000)

