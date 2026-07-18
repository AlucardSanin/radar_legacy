"""Build a single local restore file: VPS schema + MariaDB-compatible data."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent
schema = (ROOT / "schema_from_vps.sql").read_text(encoding="utf-8")
data = (ROOT / "backups" / "backup-1784041060435-mariadb.sql").read_text(encoding="utf-8")

out = ROOT / "backups" / "restore-local-full.sql"
out.write_text(
    "-- RADAR local restore: schema (VPS) + data\n\n"
    + schema
    + "\n\n-- DATA BACKUP\n\n"
    + data,
    encoding="utf-8",
)
print(f"Wrote {out} ({out.stat().st_size / 1024:.1f} KB)")
