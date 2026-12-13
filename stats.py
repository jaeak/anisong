import csv
from collections import Counter
from pathlib import Path

USAGE_PATH = Path("data/usage.csv")

if not USAGE_PATH.exists():
    print("no searches logged yet")
    raise SystemExit

with open(USAGE_PATH, encoding="utf-8", newline="") as f:
    uses = list(csv.DictReader(f))

print("total searches:", len(uses))

kinds = Counter(use["kind"] for use in uses)
print("uploads:", kinds["upload"], "| library picks:", kinds["library"])

print("\nsearches per day:")
days = Counter(use["time"][:10] for use in uses)  # "2026-12-12T21:30:00+00:00" -> "2026-12-12"
for day, count in sorted(days.items()):
    print(" ", day, count)

print("\nmost searched openings:")
picked = Counter(use["song"] for use in uses if use["kind"] == "library")
for song, count in picked.most_common(10):
    print(f"  {count}x  {song}")