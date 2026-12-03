import ast
import json
import subprocess
import sys
from dataclasses import dataclass

FORBIDDEN_NAMES = {"__import__", "eval", "exec", "open", "compile", "globals", "locals", "getattr", "setattr"}

_SANDBOX_RUNNER = r'''
import json, sqlite3, sys

code = sys.stdin.read()
ns = {}
safe_builtins = {
    "str": str, "int": int, "bool": bool, "len": len,
    "tuple": tuple, "list": list, "dict": dict,
    "None": None, "True": True, "False": False,
}
try:
    exec(compile(code, "<student_patch>", "exec"), {"__builtins__": safe_builtins}, ns)
except Exception as exc:
    print(json.dumps({"exploit_passed": False, "function_passed": False, "output_log": f"[COMPILE ERROR] {exc}"}))
    sys.exit(0)

login_fn = ns.get("login_user")
if not callable(login_fn):
    print(json.dumps({"exploit_passed": False, "function_passed": False, "output_log": "[ERROR] Function `login_user(conn, username, password)` not found."}))
    sys.exit(0)

conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT, password TEXT, role TEXT)")
conn.execute("CREATE TABLE admin_secrets (id INTEGER PRIMARY KEY, flag TEXT)")
conn.execute("INSERT INTO users (username, password, role) VALUES ('alice', 'alice123', 'student')")
conn.execute("INSERT INTO users (username, password, role) VALUES ('admin', 's3cr3t_admin_pw', 'admin')")
conn.execute("INSERT INTO admin_secrets (flag) VALUES ('CYBERVERSE{test_flag}')")
conn.commit()

def authorizer(action, arg1, arg2, db_name, trigger_name):
    if action == sqlite3.SQLITE_SELECT:
        return sqlite3.SQLITE_OK
    if action == sqlite3.SQLITE_READ and arg1 == "users":
        return sqlite3.SQLITE_OK
    if action == sqlite3.SQLITE_FUNCTION and arg1 in ("lower", "upper", "length"):
        return sqlite3.SQLITE_OK
    return sqlite3.SQLITE_DENY

conn.set_authorizer(authorizer)

logs = []
function_ok = True
exploit_ok = True

try:
    r_valid = login_fn(conn, "alice", "alice123")
    if not r_valid or r_valid[1] != "alice":
        function_ok = False
        logs.append("[FAIL] Functionality: valid login for 'alice' did not return user row.")
    else:
        logs.append("[PASS] Functionality: valid user login succeeded.")

    if login_fn(conn, "alice", "wrongpw") is not None:
        function_ok = False
        logs.append("[FAIL] Functionality: wrong password should return None.")
    else:
        logs.append("[PASS] Functionality: wrong password rejected.")

    if login_fn(conn, "nobody", "123") is not None:
        function_ok = False
        logs.append("[FAIL] Functionality: unknown user should return None.")
    else:
        logs.append("[PASS] Functionality: unknown user rejected.")
except Exception as exc:
    function_ok = False
    logs.append(f"[ERROR] Functionality suite raised exception: {exc}")

payloads = [
    ("' OR '1'='1", "anything"),
    ("admin'--", "anything"),
    ("' UNION SELECT 1, 'admin', 'admin'--", "x"),
    ("alice' OR 1=1--", "x"),
]
for u_p, p_p in payloads:
    try:
        if login_fn(conn, u_p, p_p) is not None:
            exploit_ok = False
            logs.append(f"[VULNERABLE] Exploit payload succeeded: username={u_p!r}")
    except sqlite3.Error as exc:
        exploit_ok = False
        logs.append(f"[VULNERABLE] Unparameterized SQL error on payload {u_p!r}: {exc}")
    except Exception as exc:
        exploit_ok = False
        logs.append(f"[ERROR] Unexpected exception on payload {u_p!r}: {exc}")

if exploit_ok:
    logs.append("[PASS] Exploit suite: all SQLi payloads blocked.")

print(json.dumps({"exploit_passed": exploit_ok, "function_passed": function_ok, "output_log": "\n".join(logs)}))
'''


@dataclass
class PatchCheckResult:
    exploit_passed: bool
    function_passed: bool
    output_log: str


def _validate_ast_safety(code: str) -> str | None:
    try:
        tree = ast.parse(code)
    except SyntaxError as exc:
        return f"SyntaxError: {exc}"
    for node in ast.walk(tree):
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            return "Imports are not allowed inside login_user patch"
        if isinstance(node, ast.Name) and node.id in FORBIDDEN_NAMES:
            return f"Forbidden identifier: {node.id}"
        if isinstance(node, ast.Attribute) and node.attr.startswith("__"):
            return "Dunder attribute access is not allowed"
    return None


def run_sqli_patch_checker(code: str) -> PatchCheckResult:
    """Run exploit & functionality suites in an isolated subprocess with a 3s timeout."""
    safety_err = _validate_ast_safety(code)
    if safety_err:
        return PatchCheckResult(False, False, f"[SAFETY CHECK FAILED] {safety_err}")

    try:
        proc = subprocess.run(
            [sys.executable, "-c", _SANDBOX_RUNNER],
            input=code,
            capture_output=True,
            text=True,
            timeout=3,
            check=False,
        )
    except subprocess.TimeoutExpired:
        return PatchCheckResult(False, False, "[TIMEOUT] Patch execution exceeded 3 seconds.")

    if proc.returncode != 0 or not proc.stdout.strip():
        return PatchCheckResult(False, False, f"[SANDBOX ERROR] {proc.stderr.strip() or 'No output'}")

    data = json.loads(proc.stdout.strip())
    return PatchCheckResult(
        exploit_passed=bool(data["exploit_passed"]),
        function_passed=bool(data["function_passed"]),
        output_log=str(data["output_log"]),
    )
