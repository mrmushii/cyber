import os
import threading
import time
from flask import Flask, request, render_template_string

app = Flask(__name__)
COMMENTS: list[str] = []


def admin_bot_loop():
    """Headless admin bot holding the per-student flag in its cookie, visiting / every 10s."""
    from playwright.sync_api import sync_playwright

    flag = os.getenv("CYBERVERSE_FLAG", "CYBERVERSE{dev_xss_flag}")
    while True:
        time.sleep(10)
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(headless=True)
                context = browser.new_context()
                context.add_cookies([{"name": "flag", "value": flag, "url": "http://127.0.0.1:5001"}])
                page = context.new_page()
                page.goto("http://127.0.0.1:5001/", timeout=5000)
                page.wait_for_timeout(1500)
                browser.close()
        except Exception:
            pass


HTML = """
<!doctype html>
<html>
<head><title>Feedback Board (Vulnerable XSS Lab)</title></head>
<body style="font-family:sans-serif;max-width:600px;margin:40px auto;">
  <h2>Course Feedback Board</h2>
  <form method="POST" action="/comment">
    <textarea name="body" rows="3" style="width:100%" placeholder="Write a comment..."></textarea><br/>
    <button type="submit">Post Comment</button>
  </form>
  <h3>Recent Comments</h3>
  <ul>
    {% for c in comments %}
      <li>{{ c|safe }}</li>
    {% endfor %}
  </ul>
</body>
</html>
"""


@app.route("/", methods=["GET"])
def index():
    return render_template_string(HTML, comments=COMMENTS)


@app.route("/comment", methods=["POST"])
def post_comment():
    body = request.form.get("body", "")
    if body:
        COMMENTS.append(body)
    return render_template_string(HTML, comments=COMMENTS)


if __name__ == "__main__":
    t = threading.Thread(target=admin_bot_loop, daemon=True)
    t.start()
    app.run(host="0.0.0.0", port=5001)

