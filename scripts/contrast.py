"""WCAG contrast of every text/background pair in the design tokens. Exit 1 if any fails.

The hex values here are the source of truth for the tokens in app/globals.css.
"""
import sys

FOREST = dict(bg="#071812", fg="#ffffff", surface="#0d2b1e", surface2="#123d29", border="#25463a",
              field="#6f8f7f", muted="#b7cdc1", brand="#4ade80", brand_strong="#86efac",
              on_brand="#06180e", accent="#22c55e", ink="#ffffff", danger="#fca5a5", warn="#fcd34d",
              forest="#0d2b1e", white="#ffffff",
              graduate_tint="#16462d")  # brand at 15% over surface

# (foreground, background, minimum ratio, what it is)
PAIRS = [
    ("fg", "bg", 4.5, "body text"), ("fg", "surface", 4.5, "text on card"),
    ("muted", "bg", 4.5, "secondary text"), ("muted", "surface", 4.5, "secondary on card"),
    ("muted", "surface2", 4.5, "secondary on inset"),
    ("brand", "bg", 4.5, "link / brand text"), ("brand", "surface", 4.5, "brand on card"),
    ("on_brand", "brand", 4.5, "primary button label"), ("on_brand", "brand_strong", 4.5, "button hover"),
    ("accent", "bg", 4.5, "accent text"), ("accent", "surface", 4.5, "accent on card"),
    ("ink", "bg", 4.5, "ink text"), ("ink", "surface", 4.5, "ink on card"),
    ("danger", "bg", 4.5, "error text"), ("danger", "surface", 4.5, "error on card"),
    ("warn", "bg", 4.5, "warning text"), ("warn", "surface", 4.5, "warning on card"),
    ("on_brand", "accent", 4.5, "label on solid green"), ("forest", "white", 4.5, "primary button"),
    ("fg", "surface2", 4.5, "text on inset"), ("brand", "surface2", 4.5, "brand on inset"),
    ("brand_strong", "surface", 4.5, "badge text"),
    ("brand_strong", "graduate_tint", 4.5, "graduate badge"),
    ("field", "bg", 3.0, "field outline"), ("field", "surface", 3.0, "field outline on card"),
]


def lum(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    c = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


def ratio(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def check():
    bad = 0
    for name, pal in (("forest", FOREST),):
        for f, b, need, what in PAIRS:
            r = ratio(pal[f], pal[b])
            ok = r >= need
            bad += not ok
            print(f"{'ok  ' if ok else 'FAIL'} {name:5} {what:24} {pal[f]} on {pal[b]}  {r:5.2f} (need {need})")
    return bad


if __name__ == "__main__":
    assert abs(ratio("#000000", "#ffffff") - 21) < 0.01  # self-check of the formula
    sys.exit(1 if check() else 0)
