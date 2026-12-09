"""Verification for the 'What fun is made of' draft.
1. examples.csv: >=3 examples per section; every game also linked in the post.
2. Post: >=3 linked game examples under each family/step heading.
3. Credit line present (Liz + The Multiverse School + link).
4. No naming of the requester; Liz's on-card example games not reused.
5. Every external link returns HTTP 200 (curl -L).
Exit 1 on any failure.
"""
import csv, re, subprocess, sys
from collections import Counter
from pathlib import Path

root = Path(__file__).resolve().parents[2]
post = (root / "content/blog/what-fun-is-made-of.md").read_text()
rows = list(csv.DictReader(open(Path(__file__).with_name("examples.csv"))))
fail = []

counts = Counter(r["section"] for r in rows)
print("CSV examples per section:", dict(counts))
fail += [f"csv {s}={n}<3" for s, n in counts.items() if n < 3]
for r in rows:
    if r["source_url"] not in post:
        fail.append(f"csv game not linked in post: {r['game']}")

# Count linked examples per section of the post. Families are bold paragraphs under Step 1.
body = post.split("## Worked example")[0]
sections = re.split(r"\n(?=## Step |\*\*[A-Z][a-z]+(?: and [a-z]+)?: )", body)
post_counts = {}
for s in sections[1:]:
    head = s.splitlines()[0][:60]
    if head.startswith("## Step 1"):
        continue  # families counted separately
    n = len(re.findall(r"^- .*\]\(http", s, re.M))
    post_counts[head] = n
print("Post linked examples per section:")
for h, n in post_counts.items():
    print(f"  {n}  {h}")
    if n < 3:
        fail.append(f"post section <3: {h}")
if len(post_counts) != 4 + 6:
    fail.append(f"expected 10 sections (4 families + steps 2-7), got {len(post_counts)}")

credit = ("Liz Howard" in post and "The Multiverse School" in post and "themultiverse.school/classes/301" in post
          and "instagram.com/lizthedeveloper" in post)
print("credit line present:", credit)
if not credit:
    fail.append("credit")
for bad in ["David", "Murray", "reel", "Journey", "Beat Saber", "Untitled Goose", "Teardown", "Hollow Knight",
            "Hitman", "Factorio", "Hades", "The Witness", "Agricola", "Dominion", "Tetris", "Spider-Man"]:
    if re.search(rf"\b{re.escape(bad)}\b", post):
        fail.append(f"forbidden term in post: {bad}")

links = sorted(set(re.findall(r"\]\((https?://[^)\s]+)\)", post)))
for u in links:
    code = "000"
    for _ in range(3):
        code = subprocess.run(["curl", "-s", "-o", "/dev/null", "-L", "--max-time", "25", "-A",
                               "Mozilla/5.0 EdgelessLinkCheck/1.0", "-w", "%{http_code}", u],
                              capture_output=True, text=True).stdout
        if code == "200":
            break
    print(code, u)
    if code != "200":
        fail.append(f"link {code} {u}")
print(f"{len(links)} links checked")
print("FAIL:" if fail else "PASS", *fail, sep="\n  ")
sys.exit(1 if fail else 0)
