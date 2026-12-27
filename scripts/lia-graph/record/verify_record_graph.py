"""Check both rendered Field Sheets against the pinned record and LIA §§3, 8."""
import argparse
from collections import Counter
import copy
import hashlib
import json
import re
import struct
import sys
from pathlib import Path
from xml.etree import ElementTree as ET

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE.parent))
import plate

SVG = "{http://www.w3.org/2000/svg}"
FIGURES = ("R1", "R1-mobile")
TYPES = {"example", "counterfactual", "submission", "rediscovery", "practice"}
FORBIDDEN = re.compile(r"Murray|David|Originated|" + plate.FORBIDDEN.pattern, re.I)


class Invalid(ValueError):
    """A discrepancy in the input or rendered artifacts."""


def require(ok, message):
    if not ok:
        raise Invalid(message)


def vocabulary():
    canon = (HERE.parents[2] / "content/lia/LIA.md").read_text()
    section = canon.split("## 3. ", 1)[1].split("## 4. ", 1)[0]
    classes = re.findall(r"^\| \*\*(\w+)\*\*", section, re.M)
    section = canon.split("## 8. ", 1)[1].split("## 9. ", 1)[0]
    statuses = re.findall(r"`(\w+)`", section.split("Suggested statuses are ", 1)[1].split(".", 1)[0])
    require(len(classes) == 5 and len(statuses) == 6, "cannot read the §3 / §8 vocabulary")
    return {c.lower(): c for c in classes}, set(statuses)


def check_pin(path, data):
    folder = HERE.parents[2] / 'public/lia/data'
    raw = (folder / 'entries.json').read_bytes()
    digest = hashlib.sha256(raw).hexdigest()
    provenance = json.loads((folder / 'provenance.json').read_text())
    require(digest == provenance['sha256']['entries.json'], 'pinned entries checksum mismatch')
    data['live_entries'] = json.loads(raw)
    data['pending_entries'] = []
    return digest


def latency(row):
    value = row["latency_class"]
    return value.split(', ') if isinstance(value, str) else value


def partition(data):
    live_ids = {r["id"] for r in data["live_entries"]}
    board_ids = [r["id"] for r in data["pending_entries"]]
    require(len(set(board_ids)) == len(board_ids), "duplicate ID in pending_entries")
    pending = [r for r in data["pending_entries"] if r.get("kind") != "lineage" and r["id"] not in live_ids]
    entries = data["live_entries"] + pending
    lineage = data["lineage"] + [r for r in data["pending_entries"] if r.get("kind") == "lineage"]
    return entries, {r["id"] for r in pending}, lineage


def group(root, name):
    found = root.findall(f".//{SVG}g[@id='{name}']")
    require(len(found) == 1, f"expected one {name} group")
    return found[0]


def nodes(root, name, expected):
    elements = group(root, name).findall(f"{SVG}g[@data-id]")
    ids = [e.get("data-id") for e in elements]
    require(Counter(ids) == Counter(expected), f"{name} node IDs differ: {ids}")
    return dict(zip(ids, elements))


def labels(element):
    return [e.text for e in element.iter(SVG + "text")]


def edge_mark(element):
    if element.tag == SVG + "path":
        return bool(element.get("d"))
    return element.tag == SVG + "line" and all(k in element.attrib for k in ("x1", "y1", "x2", "y2"))


def verify_svg(path, data, classes, statuses, alt):
    source = path.read_text()
    require(not FORBIDDEN.search(source), f"{path.name}: forbidden term")
    root = ET.fromstring(source)
    require(root.findtext(SVG + "desc") == alt and bool(alt.strip()), "alt text differs from SVG desc")
    entries, pending, lineage = partition(data)
    experiments = data["experiments"]
    entry_nodes = nodes(root, "entries", [r["id"] for r in entries])
    class_nodes = nodes(root, "classes", list(classes))
    lineage_nodes = nodes(root, "lineage", [r["id"] for r in lineage])
    exp_nodes = nodes(root, "experiments", [r["id"] for r in experiments])
    all_ids = [r["id"] for r in entries + lineage + experiments]
    require(len(set(all_ids)) == len(all_ids), "duplicate node ID in input")
    require("lovecraft-1928" in lineage_nodes and "lovecraft-1928" not in entry_nodes
            and "Lovecraft" not in " ".join(labels(group(root, "entries"))), "Lovecraft lineage placement")

    for row in entries:
        node = entry_nodes[row["id"]]
        if row["type"] == "practice":
            # Practice examples make no §8 finding: no status in data or drawing.
            require(row["status"] == "" and all("data-status" not in e.attrib for e in node.iter())
                    and not any(t.text in statuses for t in node.iter(SVG + "text")),
                    f"{row['id']}: practice example shows a status")
            require("practice example" in labels(node), f"{row['id']}: missing practice label")
        else:
            require(row["status"] in statuses and node.get("data-status") == row["status"],
                    f"{row['id']}: invalid or mismatched status")
        require(row["type"] in TYPES and node.get("data-type") == row["type"], f"{row['id']}: type differs")
        require(row["id"] in labels(node), f"{row['id']}: missing SVG text label")
        pending_labels = [t for t in node.iter(SVG + "text") if t.text == "pending"]
        require(len(pending_labels) == int(row["id"] in pending)
                and all(t.get("class") == plate.CLASS["mono"] for t in pending_labels),
                f"{row['id']}: incorrect pending label")
    for el in root.iter():
        if "data-status" in el.attrib:
            require(el.get("data-status") in statuses, "noncanonical rendered status")
    expected = Counter((r["id"], c) for r in entries for c in latency(r))
    actual = Counter()
    for edge in group(root, "edges"):
        require(edge_mark(edge), "unrecognized record edge")
        actual[(edge.get("data-entry"), edge.get("data-class"))] += 1
    require(actual == expected, f"record-class edges differ: missing={list((expected-actual).elements())}, "
                                 f"extra={list((actual-expected).elements())}")
    for row in entries + lineage:
        require(latency(row) and set(latency(row)) <= classes.keys()
                and len(set(latency(row))) == len(latency(row)), f"{row['id']}: invalid latency_class")
    counts = Counter(c for r in entries for c in latency(r))
    for key, el in class_nodes.items():
        label = f"{counts[key]} " + ("entry" if counts[key] == 1 else "entries")
        require(classes[key] in labels(el) and label in labels(el), f"{key}: class label/count differs")
        has_accent = any(v in {plate.ACCENT, plate.ACCENT_DEEP} for e in el.iter() for v in e.attrib.values())
        require(has_accent == bool(counts[key]), f"{key}: incorrect accent")
    colours = {plate.ACCENT, plate.ACCENT_DEEP}
    class_elements = set(e for el in class_nodes.values() for e in el.iter())
    require(not any(v in colours for el in root.iter() if el not in class_elements for v in el.attrib.values()),
            "accent used outside class nodes")
    for row in lineage:
        el = lineage_nodes[row["id"]]
        require("status" not in row and all("data-status" not in e.attrib for e in el.iter()),
                f"{row['id']}: lineage has a status")
        require(row["author"] in " ".join(labels(el)), f"{row['id']}: missing author")
    for row in lineage:
        drawn = [e for e in lineage_nodes[row["id"]].iter() if e.get("data-lineage") is not None]
        require(all(edge_mark(e) and e.get("stroke-dasharray") and e.get("data-lineage") == row["id"]
                    for e in drawn) and Counter(e.get("data-class") for e in drawn) == Counter(latency(row)),
                f"{row['id']}: dashed lineage edges differ")
    expected_links = Counter((r["id"], r["entry_id"]) for r in experiments)
    actual_links = Counter((e.get("data-experiment"), e.get("data-entry"))
                           for e in group(root, "experiments").iter() if edge_mark(e) and e.get("data-experiment"))
    require(expected_links == actual_links and all(r["entry_id"] in entry_nodes for r in experiments),
            "experiment links differ")
    for eid, node in exp_nodes.items():
        require(eid in labels(node), f"{eid}: missing experiment ID")
    if path.stem == "R1-mobile":
        require(root.get("width") == "375" and root.get("viewBox").split()[2] == "375",
                "mobile SVG must be 375 CSS pixels wide")
        require(all(float(t.get("font-size")) >= 11 for t in root.iter(SVG + "text")), "mobile type below 11px")
    return root, len(entries), len(expected)


def verify(path, output):
    data = json.loads(path.read_bytes())
    digest = check_pin(path, data)
    classes, statuses = vocabulary()
    for row in data["live_entries"] + data["pending_entries"]:
        if row.get("kind") == "lineage":
            continue
        if row.get("type") == "practice":
            require(row.get("status") == "", f"{row['id']}: practice example has a status")
        else:
            require(row.get("status") in statuses, f"{row['id']}: noncanonical input status")
    alt_raw = (output / "alt.json").read_text()
    require(not FORBIDDEN.search(alt_raw), "alt.json: forbidden term")
    alt = json.loads(alt_raw)
    require(set(alt) == set(FIGURES), "expected alt text for both figures")
    for name in FIGURES:
        svg = output / f"{name}.svg"
        root, entries, edges = verify_svg(svg, data, classes, statuses, alt[name])
        with svg.with_suffix(".png").open("rb") as fp:
            header = fp.read(24)
        require(header.startswith(b"\x89PNG\r\n\x1a\n") and header[12:16] == b"IHDR", "invalid PNG")
        dims = tuple(2 * int(root.get(k)) for k in ("width", "height"))
        require(struct.unpack(">II", header[16:24]) == dims, "PNG is not a 2x render")
        print(f"{name}: {entries} entry IDs, {len(classes)} classes, {edges} record-class edges, "
              f"{dims[0]} × {dims[1]} PNG; lineage, experiment, labels and statuses OK")
    print(f"Live snapshot SHA-256: {digest}")
    print("Forbidden-term scan: 0 hits (both SVGs and alt.json)")

    # Keep the rendered graph fixed. Run the identical semantic verifier with one
    # membership deleted. Only an edge mismatch can satisfy the negative control.
    mutated = copy.deepcopy(data)
    entries, _, _ = partition(mutated)
    row = next((r for r in entries if len(latency(r)) > 1), entries[0])
    original = latency(row)
    row["latency_class"] = original[:-1]
    for name in FIGURES:
        try:
            verify_svg(output / f"{name}.svg", mutated, classes, statuses, alt[name])
        except Invalid as exc:
            require(str(exc).startswith("record-class edges differ:"), f"mutation failed for wrong reason: {exc}")
        else:
            raise Invalid(f"{name}: missing-class mutation escaped detection")
    print(f"Mutation control: removed {row['id']} → {original[-1]}; both SVGs failed the edge check as expected")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=HERE / "record-graph-input.json")
    parser.add_argument("--output-dir", type=Path, default=HERE)
    args = parser.parse_args()
    try:
        verify(args.input, args.output_dir)
    except (ValueError, KeyError, TypeError, OSError, ET.ParseError, struct.error) as exc:
        sys.exit(f"FAIL: {exc}")
