# CyberVerse Lite — CSE-4744 Computer Security Lab

Learn a security concept → practise it in an isolated Kali AttackBox against real vulnerable targets → prove you can fix it (Recognise, Explain, Fix, Verify).

## One-Command Lab Exam / Teammate Setup (Recommended)

Make sure **Docker Desktop** or **OrbStack** is running, then run:

```bash
git clone https://github.com/mrmushii/cyber.git
cd cyber
./scripts/start-dev.sh
```

*(Pass `./scripts/start-dev.sh --desktop` if you also want the ~2.5 GB `kasmweb/kali-rolling-desktop:1.15.0` GUI image.)*

Then open **http://localhost**:
- **Student demo login**: `c233125@iiuc.ac.bd`
- **Superadmin login**: `superadmin@iiuc.ac.bd` / `SuperSecure123!`

To stop all containers later:
```bash
docker compose down
```

---

## Manual Setup (Local Development Without Compose)

### 1. Backend (FastAPI + SQLite/PostgreSQL)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python -m app.cli create-superadmin --email superadmin@iiuc.ac.bd --password SuperSecure123!
ALLOW_DEV_AUTH=true uvicorn app.main:app --reload --port 8000
```

Run backend tests:
```bash
cd backend
.venv/bin/pytest -v
```

### 2. Frontend (Next.js + TypeScript + Tailwind)
```bash
cd frontend
npm install
npm run dev
```
Open http://localhost:3000.
