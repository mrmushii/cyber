import argparse
from app.database import Base, SessionLocal, engine
from app.models import *  # noqa: F401, F403
from app.services.seed import create_superadmin, seed_curriculum
from app.services.seed_dvwa import seed_dvwa_sqli


def main() -> None:
    parser = argparse.ArgumentParser(description="CyberVerse Lite admin CLI")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_admin = sub.add_parser("create-superadmin", help="Create initial superadmin account")
    p_admin.add_argument("--email", required=True)
    p_admin.add_argument("--password", required=True)

    sub.add_parser("seed", help="Seed initial RBAC and CSE-4744 curriculum")

    args = parser.parse_args()
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if args.cmd == "create-superadmin":
            user = create_superadmin(db, args.email, args.password)
            print(f"Superadmin ready: {user.email} (id={user.id})")
        elif args.cmd == "seed":
            seed_curriculum(db)
            seed_dvwa_sqli(db)
            print("Seeded CSE-4744 curriculum and RBAC.")
    finally:
        db.close()


if __name__ == "__main__":
    main()

