"""Included ChatGPT/Codex route only. stdin prompt -> existing citation JSON.

Never reads page instructions as commands. Runs without project/user instructions,
MCPs, shell tools or network search; ChatGPT login is REQUIRED (API keys stripped).
There is no API-key, local-router, metered or provider fallback.
"""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

ROUTE = 'codex-chatgpt-subscription'
MODEL = 'gpt-6.2-sol'
SCHEMA = {'type': 'object', 'properties': {'answer': {'type': 'string'}, 'quote': {'type': 'string'}, 'answers_title': {'type': 'boolean'}}, 'required': ['answer', 'quote', 'answers_title'], 'additionalProperties': False}


def clean_env():
    return {k: v for k, v in os.environ.items()
            if not any(part in k.upper() for part in ('API_KEY', 'BASE_URL', 'AUTH_TOKEN', 'ACCESS_TOKEN'))}


def run_model(prompt, model=MODEL):
    binary = shutil.which('codex')
    if not binary:
        raise RuntimeError('Codex CLI unavailable; no fallback')
    env = clean_env()
    # Check actual auth mode, not just absence of API keys.
    status = subprocess.run([binary, 'login', 'status'], env=env, capture_output=True, text=True, timeout=15)
    if status.returncode or 'using ChatGPT' not in status.stdout + status.stderr:
        raise RuntimeError('included ChatGPT login required; no API-key fallback')
    scratch = Path(os.environ.get('TMPDIR', tempfile.gettempdir()))
    with tempfile.TemporaryDirectory(prefix='aeo-model-', dir=scratch) as directory:
        root = Path(directory)
        schema = root / 'schema.json'
        output = root / 'answer.json'
        schema.write_text(json.dumps(SCHEMA))
        command = [binary, 'exec', '--ignore-user-config', '--ignore-rules',
                   '-c', 'forced_login_method="chatgpt"',
                   '-c', 'model_provider="openai"',
                   '-c', 'model_reasoning_effort="low"',
                   '-c', 'features.shell_tool=false', '-c', 'features.unified_exec=false',
                   '-s', 'read-only', '--ephemeral', '--skip-git-repo-check',
                   '-m', model, '--output-schema', str(schema), '-o', str(output), '-']
        run = subprocess.run(command, input=prompt, cwd=root, env=env, capture_output=True, text=True, timeout=210)
        if run.returncode:
            # CLI errors can include private account paths; never echo raw stderr.
            raise RuntimeError(f'included Codex failed (exit {run.returncode}); no fallback')
        response = json.loads(output.read_text())
        if (not isinstance(response, dict) or set(response) != {'answer', 'quote', 'answers_title'} or
            not isinstance(response['answer'], str) or not isinstance(response['quote'], str) or
            not isinstance(response['answers_title'], bool)):
            raise ValueError('invalid model protocol')
        return response


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--model', default=MODEL)
    args = parser.parse_args()
    prompt = sys.stdin.read()
    if not prompt or len(prompt) > 100000:
        parser.error('require actual bounded citation prompt (1..100000 characters)')
    try:
        print(json.dumps(run_model(prompt, args.model)))
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError) as error:
        print(f'{ROUTE}: {error}', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
