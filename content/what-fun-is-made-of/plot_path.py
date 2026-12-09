"""Seven-step path figure for the 'What fun is made of' post. Field Sheet palette.
Run: python3 content/what-fun-is-made-of/plot_path.py  -> public/blog-images/what-fun-is-made-of-path.png
"""
from pathlib import Path
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch

PAPER, INK, MUTED, MALACHITE, AMBER = "#f3eddd", "#0c0a08", "#5b544a", "#1f6f54", "#b9741c"
STEPS = [
    ("1", "Experience", "what should it\nfeel like?", "thrill + mischief:\nget away\nwith it"),
    ("2", "Verbs", "what can the\nplayer do?", "v1: move, blend in\n(best play:\ndo nothing)"),
    ("3", "Loop", "verbs in a\nrepeating order", "leave cover\n→ grab → return"),
    ("4", "Tension", "why each pass\nis a choice", "3 crumbs off trail\n+ a deadline"),
    ("5", "Systems", "feedback the\nplayer can read", "suspicion meter,\n1 s telegraphed\naim"),
    ("6", "Progression", "only after it's\nfun without it", "none shipped,\non purpose"),
    ("7", "Playtest", "what they felt vs.\nwhat you intended", "casual bot\n37% → 52%\n(band 45–65%)"),
]
BROKE = {"2"}  # the step where v1 failed

fig, ax = plt.subplots(figsize=(16, 6.2), dpi=150)
fig.patch.set_facecolor(PAPER); ax.set_facecolor(PAPER)
ax.set_xlim(0, 16); ax.set_ylim(0, 6.2); ax.axis("off")
plt.rcParams["font.family"] = "DejaVu Sans"

ax.text(0.4, 5.75, "What fun is made of: seven steps, from feeling to playtest", fontsize=19, color=INK, weight="bold", family="serif")
ax.text(0.4, 5.32, "Path after Liz Howard's Game Jam Week atlas (The Multiverse School). Bottom row: Move Like a Bug at each step.",
        fontsize=11, color=MUTED, family="serif")

w, gap, x0 = 1.95, 0.27, 0.4
for i, (n, name, q, mlab) in enumerate(STEPS):
    x = x0 + i * (w + gap)
    edge = AMBER if n in BROKE else INK
    ax.add_patch(FancyBboxPatch((x, 2.75), w, 2.1, boxstyle="round,pad=0.02,rounding_size=0.08",
                                fc=PAPER, ec=edge, lw=2.2 if n in BROKE else 1.4))
    ax.text(x + 0.15, 4.5, n, fontsize=20, color=MALACHITE, weight="bold", family="monospace", va="center")
    ax.text(x + 0.15, 3.98, name, fontsize=12.5, color=INK, weight="bold", va="center", family="serif")
    ax.text(x + 0.15, 3.25, q, fontsize=9.6, color=MUTED, ha="left", va="center", family="serif", linespacing=1.3)
    ax.add_patch(FancyBboxPatch((x, 0.75), w, 1.45, boxstyle="round,pad=0.02,rounding_size=0.08",
                                fc="#e8e0cb", ec=AMBER if n in BROKE else "#cfc4ab", lw=1.6 if n in BROKE else 1.0))
    ax.text(x + w / 2, 1.475, mlab, fontsize=8.8, color=INK, ha="center", va="center", family="monospace", linespacing=1.25)
    ax.plot([x + w / 2, x + w / 2], [2.25, 2.72], color="#cfc4ab", lw=1)
    if i < len(STEPS) - 1:
        ax.annotate("", xy=(x + w + gap - 0.02, 3.8), xytext=(x + w + 0.02, 3.8),
                    arrowprops=dict(arrowstyle="-|>", color=INK, lw=1.3))

ax.text(x0 + 1 * (w + gap) + w / 2, 0.42, "v1 broke here", fontsize=9.5, color=AMBER, ha="center", weight="bold", family="monospace")
ax.text(0.4, 0.1, "Bot win rates: 300 seeded courses per bot (seeds 1000–1299). Sources: edgelesslab.com/play/move-like-a-bug/ and its test suite.",
        fontsize=8.5, color=MUTED, family="serif")

out = Path(__file__).resolve().parents[2] / "public/blog-images/what-fun-is-made-of-path.png"
fig.savefig(out, facecolor=PAPER, bbox_inches="tight", pad_inches=0.25)
print(out)
