"""Import provisioned team members from CSV columns staff_id,display_name,role."""

import argparse
import csv
import sys
from pathlib import Path

from triage.config import get_settings
from triage.db import make_engine, make_session_factory
from triage.models import StaffMember

ROLES = ("dispatcher", "reviewer", "researcher", "clinician")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv_file", type=Path)
    args = parser.parse_args()
    engine = make_engine(get_settings().database_url)
    factory = make_session_factory(engine)
    imported = 0
    try:
        with args.csv_file.open(newline="", encoding="utf-8-sig") as source, factory() as db:
            reader = csv.DictReader(source)
            if reader.fieldnames is None or not {"staff_id", "display_name", "role"}.issubset(
                reader.fieldnames
            ):
                raise ValueError("CSV must have staff_id, display_name, and role columns")
            seen: set[str] = set()
            for line, row in enumerate(reader, start=2):
                staff_id = (row.get("staff_id") or "").strip().casefold()
                display_name = (row.get("display_name") or "").strip()
                role = (row.get("role") or "").strip()
                if not staff_id or len(staff_id) > 80 or not display_name or len(display_name) > 80:
                    raise ValueError(
                        f"Line {line}: staff_id and display_name are required (max 80 chars)"
                    )
                if role not in ROLES:
                    raise ValueError(f"Line {line}: role must be one of {', '.join(ROLES)}")
                if staff_id in seen:
                    raise ValueError(f"Line {line}: duplicate staff_id {staff_id!r}")
                seen.add(staff_id)
                member = db.get(StaffMember, staff_id)
                if member is None:
                    db.add(
                        StaffMember(
                            id=staff_id,
                            display_name=display_name,
                            role=role,
                            status="offline",
                            presence_revision=1,
                        )
                    )
                else:
                    member.display_name = display_name
                    member.role = role
                imported += 1
            db.commit()
    except (OSError, ValueError, csv.Error) as error:
        print(str(error), file=sys.stderr)
        return 2
    finally:
        engine.dispose()
    print(f"Imported {imported} staff members")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
