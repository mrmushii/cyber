# CyberVerse Lite — CSE-4744 Computer Security Lab

Learn a security concept → practise it in an isolated Kali AttackBox against real vulnerable targets → prove you can fix it (Recognise, Explain, Fix, Verify).

## Quick Start (Local Development)

### 1. Backend (FastAPI + SQLite/PostgreSQL)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python -m app.cli create-superadmin --email superadmin@iiuc.ac.bd --password SuperSecure123!
uvicorn app.main:app --reload --port 8000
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

## Full Isolated Lab Stack (Docker Compose)
```bash
cp .env.example .env
docker build -t cyberverse-attackbox-terminal:latest ./labs/attackbox-terminal
docker build -t cyberverse-sqli-box:latest ./labs/sqli-box
docker build -t cyberverse-xss-box:latest ./labs/xss-box
docker build -t cyberverse-dvwa:latest ./labs/dvwa
docker compose up --build
docker compose exec backend python -m app.cli create-superadmin --email superadmin@iiuc.ac.bd --password SuperSecure123!
```

