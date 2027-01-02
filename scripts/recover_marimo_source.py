#!/usr/bin/env python3
"""Recover an explicitly approved source from a retained package, without export.

The receipt is delivery evidence, NOT approval: callers must supply the separately
reviewed logical inventory digest. Only exact direct/rewrite paths are accepted.
"""
from __future__ import annotations
import argparse
import json
from pathlib import Path
import shutil
import tempfile
from package_marimo_pages import PackagingError, digest, inventory, manifest_digest, relative, delivered_path


def recover(package: Path, receipt: dict, mount: str, approved: str, output: Path):
    relative(mount, empty=True)
    if output.exists() or output.is_symlink():
        raise PackagingError("Recovery output must not exist")
    physical, paths = inventory(package)
    if physical != receipt["package_manifest"] or manifest_digest(physical) != receipt["package_manifest_sha256"]:
        raise PackagingError("Retained physical package differs from receipt")
    prefix = mount + "/" if mount else ""
    logical = {k[len(prefix):]: v for k, v in receipt["logical_manifest"].items()
               if k.startswith(prefix) and (mount or "/" not in k or k.startswith("assets/"))}
    if "index.html" not in logical or manifest_digest(logical) != approved:
        raise PackagingError("Approved logical source digest mismatch")
    mapping = {}
    for rel, sha in logical.items():
        relative(rel)
        target = delivered_path(prefix + rel, receipt["rewrites"])
        relative(target)
        if physical.get(target) != sha:
            raise PackagingError(f"Unresolved exact delivery path: {rel}")
        mapping[rel] = paths[target]
    resolved = output.resolve()
    if resolved == package.resolve() or package.resolve() in resolved.parents or resolved in package.resolve().parents:
        raise PackagingError("Recovery output and package must be disjoint")
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".marimo-recover-", dir=output.parent) as tmp:
        staged = Path(tmp) / "source"
        staged.mkdir()
        for rel, src in mapping.items():
            dst = staged / rel
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(src, dst)
        if inventory(staged)[0] != logical:
            raise PackagingError("Recovered source changed while copying")
        # mkdir is an atomic no-replace reservation, unlike POSIX rename which
        # can overwrite an empty destination created after an exists() check.
        try:
            output.mkdir()
        except FileExistsError as ex:
            raise PackagingError("Recovery output appeared while copying") from ex
        try:
            for child in staged.iterdir():
                child.rename(output / child.name)
        except BaseException:
            shutil.rmtree(output)
            raise
    return {"mount": mount, "files": len(logical), "sha256": manifest_digest(logical),
            "index_sha256": logical["index.html"]}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--package", type=Path, required=True)
    p.add_argument("--receipt", type=Path, required=True)
    p.add_argument("--mount", required=True)
    p.add_argument("--approved", required=True)
    p.add_argument("--output", type=Path, required=True)
    a = p.parse_args()
    try:
        print(json.dumps(recover(a.package, json.loads(a.receipt.read_text()), a.mount, a.approved, a.output)))
        return 0
    except (OSError, ValueError, KeyError, TypeError) as ex:
        p.exit(2, f"Recovery refused: {ex}\n")


if __name__ == "__main__":
    raise SystemExit(main())
