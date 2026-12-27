"""Run the read-only report using only canonical root .env credentials, if present."""
import os
from pathlib import Path
import runpy
import sys

# Deliberately no profile files, recursive discovery, or credential logging.
canonical = Path('/Users/djm/claude-projects/.env')
required = {'POSTHOG_PERSONAL_API_KEY', 'POSTHOG_HOST', 'POSTHOG_PROJECT_ID'}
for key in required:
    os.environ.pop(key, None)
if canonical.is_file():
    for line in canonical.read_text().splitlines():
        name, separator, value = line.removeprefix('export ').partition('=')
        if separator and name.strip() in required:
            os.environ[name.strip()] = value.strip().strip('"').strip("'")
report = runpy.run_path(str(Path(__file__).resolve().parents[2] / 'scripts' / 'landing_message_report.py'))
sys.exit(report['main']())
