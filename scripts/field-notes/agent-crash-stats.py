#!/usr/bin/env python3
"""Count run outcomes for a reproducible, half-open seven-day start cohort."""
import argparse
import datetime as dt
import json
import sqlite3
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('--db', type=Path, default=Path.home() / '.hermes/kanban/boards/edgeless/kanban.db')
parser.add_argument('--end', type=int, help='exclusive window end as Unix seconds; defaults to now')
args = parser.parse_args()
end = args.end if args.end is not None else int(dt.datetime.now(dt.timezone.utc).timestamp())
start = end - 7 * 86400
uri = args.db.resolve().as_uri() + '?mode=ro'
with sqlite3.connect(uri, uri=True) as db:
    row = db.execute("""SELECT COUNT(*),
        COALESCE(SUM(outcome = 'crashed'), 0),
        COALESCE(SUM(outcome = 'completed'), 0),
        COALESCE(SUM(outcome = 'crashed' AND lower(coalesce(error,'')) LIKE '%execution unknown%'), 0)
        FROM task_runs WHERE started_at >= ? AND started_at < ?""", (start, end)).fetchone()
def iso(t):
    return dt.datetime.fromtimestamp(t, dt.timezone.utc).isoformat().replace('+00:00', 'Z')
print(json.dumps({'window_start_utc': iso(start), 'window_end_utc': iso(end),
                  'window_start_epoch': start, 'window_end_epoch': end,
                  'window_days': 7, 'cohort': 'task_runs started_at >= start and < end',
                  'total_runs': row[0], 'crashed': row[1], 'completed': row[2],
                  'execution_unknown': row[3],
                  'execution_unknown_definition': "subset of crashed runs whose error contains 'execution unknown' (case-insensitive)",
                  'note': 'Runs, not distinct tasks; outcomes may change after this snapshot.'}, indent=2))
