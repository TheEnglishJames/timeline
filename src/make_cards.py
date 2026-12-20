"""Year Drop: build duplex-aligned card PDF (A4, 3x3 cards of 63x88 mm) from songs.csv."""
import argparse, csv, json, os, sys
import qrcode
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.utils import simpleSplit
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

PW, PH = A4
CW, CH = 63 * mm, 88 * mm
COLS = ROWS = 3
X0, Y0 = (PW - COLS * CW) / 2, (PH - ROWS * CH) / 2
QR = 45 * mm
FONT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "web", "fonts")
# Darker "print" shades of the app's decade colours; the bright screen shades fade on white paper.
PRINT = {1950: "#5C7A1E", 1960: "#B35A0E", 1970: "#7E5531", 1980: "#B81F6A",
         1990: "#1F5BC4", 2000: "#0E7C72", 2010: "#6534D9", 2020: "#A86F00"}
INK, CORAL = HexColor("#15131F"), HexColor("#FF6B5B")


def decade_color(year):
    return HexColor(PRINT.get(year // 10 * 10, "#4A4560"))


assert decade_color(2014).hexval() == HexColor("#6534D9").hexval() and decade_color(1931).hexval() == HexColor("#4A4560").hexval()


def back_xy(x, y, page_w, page_h, card_w, card_h, flip="long"):
    if flip == "long":
        return page_w - x - card_w, y
    return x, page_h - y - card_h


def selftest():
    a = (PW, PH, CW, CH)
    assert back_xy(X0, Y0, *a) == (PW - X0 - CW, Y0)  # first col -> last col
    assert abs(back_xy(X0 + 2 * CW, Y0, *a)[0] - X0) < 1e-6
    assert back_xy(X0, Y0, *a, "short") == (X0, PH - Y0 - CH)
    assert abs(back_xy(X0, Y0 + 2 * CH, *a, "short")[1] - Y0) < 1e-6
    print("selftest ok")


def cards():  # (r, c, x, y) of each front card; r=0 is the top row
    return [(r, c, X0 + c * CW, Y0 + (ROWS - 1 - r) * CH) for r in range(ROWS) for c in range(COLS)]


def crop_marks(p, dx=0, dy=0):
    p.setLineWidth(0.25)
    p.setStrokeColorRGB(0, 0, 0)
    x1, y1 = X0 + COLS * CW, Y0 + ROWS * CH
    for k in range(COLS + 1):
        x = X0 + k * CW + dx
        p.line(x, y1 + dy + 1 * mm, x, y1 + dy + 6 * mm)
        p.line(x, Y0 + dy - 1 * mm, x, Y0 + dy - 6 * mm)
    for k in range(ROWS + 1):
        y = Y0 + k * CH + dy
        p.line(X0 + dx - 1 * mm, y, X0 + dx - 6 * mm, y)
        p.line(x1 + dx + 1 * mm, y, x1 + dx + 6 * mm, y)


def draw_front(p, x, y, track_id):
    q = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, border=2)
    q.add_data(f"https://open.spotify.com/track/{track_id}")
    m = q.get_matrix()
    s = QR / len(m)
    ox, oy = x + (CW - QR) / 2, y + (CH - QR) / 2
    p.setFillColorRGB(0, 0, 0)
    for i, row in enumerate(m):
        for j, v in enumerate(row):
            if v:
                p.rect(ox + j * s, oy + (len(m) - 1 - i) * s, s, s, stroke=0, fill=1)
    marker(p, x + CW - 6 * mm, y + 4 * mm, 4 * mm)


def marker(p, tx, ty, w):
    """Year Drop map pin, tip at (tx, ty), w wide."""
    r = w / 2
    cx, cy = tx, ty + w * 1.25 - r
    p.setFillColor(CORAL)
    path = p.beginPath()
    path.moveTo(tx, ty)
    path.lineTo(cx - r * 0.8, cy - r * 0.6)
    path.lineTo(cx + r * 0.8, cy - r * 0.6)
    path.close()
    p.drawPath(path, stroke=0, fill=1)
    p.circle(cx, cy, r, stroke=0, fill=1)
    p.setFillColorRGB(1, 1, 1)
    p.circle(cx, cy, r * 0.35, stroke=0, fill=1)


def fit(text, font, size, maxw, maxh, minsize=7):
    while True:
        lines = simpleSplit(text, font, size, maxw)
        if size <= minsize or len(lines) * size * 1.15 <= maxh:
            return lines, size
        size -= 0.5


def draw_back(p, x, y, s):
    p.setLineWidth(0.25)
    p.setStrokeColorRGB(0.6, 0.6, 0.6)
    p.rect(x, y, CW, CH)
    c = decade_color(s["year"])
    p.setFillColor(c)
    p.rect(x, y + CH - 6 * mm, CW, 6 * mm, stroke=0, fill=1)  # decade bar
    w = CW - 10 * mm
    cx = x + CW / 2
    year, size = str(s["year"]), 86
    while pdfmetrics.stringWidth(year, "BebasNeue", size) > w:
        size -= 2
    p.setFont("BebasNeue", size)
    p.drawCentredString(cx, y + CH * 0.5, year)
    p.setFillColor(INK)
    top = y + CH * 0.5 - 3 * mm
    for text, font, start, maxh in ((s["artist"], "Arial-Bold", 12, 16 * mm), (s["title"], "Arial", 11, 20 * mm)):
        lines, size = fit(text, font, start, w, maxh)
        p.setFont(font, size)
        for ln in lines:
            top -= size * 1.15
            p.drawCentredString(cx, top, ln)
        top -= 3 * mm


def ruler(p):
    p.setLineWidth(0.25)
    p.setFont("Arial", 5)
    for i in range(0, int(COLS * CW / mm) + 1):  # top edge
        x, y = X0 + i * mm, Y0 + ROWS * CH
        p.line(x, y, x, y + (3 if i % 10 == 0 else 1.5 if i % 5 == 0 else 0.8) * mm)
        if i % 10 == 0:
            p.drawString(x + 0.3 * mm, y + 3 * mm, str(i))
    for i in range(0, int(ROWS * CH / mm) + 1):  # left edge
        x, y = X0, Y0 + ROWS * CH - i * mm
        p.line(x, y, x - (3 if i % 10 == 0 else 1.5 if i % 5 == 0 else 0.8) * mm, y)
        if i % 10 == 0:
            p.drawRightString(x - 3.3 * mm, y - 0.5 * mm, str(i))


def crosshair(p, x, y, label):
    p.setLineWidth(0.3)
    cx, cy = x + CW / 2, y + CH / 2
    p.line(cx - 5 * mm, cy, cx + 5 * mm, cy)
    p.line(cx, cy - 5 * mm, cx, cy + 5 * mm)
    p.setFont("Arial", 7)
    p.drawString(cx + 1 * mm, cy + 1 * mm, label)


def read_songs(path):
    songs, flagged, warned = [], [], False
    with open(path, newline="", encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            year = (row.get("final_year") or "").strip()
            if not year:
                year, warned = (row.get("spotify_year") or "").strip(), True
            songs.append({"id": row["track_id"], "year": int(year[:4]), "artist": row["artists"], "title": row["title"]})
            if (row.get("flag") or "").strip() not in ("", "override"):
                flagged.append(row["title"])
    if warned:
        print("warning: final_year missing/empty in some rows, used spotify_year (phase 2 not run yet)")
    if flagged:
        print(f"warning: {len(flagged)} flagged song(s): " + "; ".join(flagged))
    return songs


def main():
    ap = argparse.ArgumentParser(description="Year Drop: generate duplex-aligned card PDF (A4, 3x3, 63x88 mm).")
    ap.add_argument("--csv", default="data/songs.csv", help="input songs CSV")
    ap.add_argument("--out", default="out/cards.pdf", help="output PDF")
    ap.add_argument("--flip", choices=["long", "short"], default="long", help="duplex flip edge")
    ap.add_argument("--back-offset-x", type=float, default=0, help="back page x shift in mm")
    ap.add_argument("--back-offset-y", type=float, default=0, help="back page y shift in mm")
    ap.add_argument("--test", action="store_true", help="write out/alignment_test.pdf instead")
    ap.add_argument("--selftest", action="store_true", help="run back_xy asserts and exit")
    a = ap.parse_args()
    if a.selftest:
        return selftest()
    pdfmetrics.registerFont(TTFont("Arial", "C:/Windows/Fonts/arial.ttf"))
    pdfmetrics.registerFont(TTFont("Arial-Bold", "C:/Windows/Fonts/arialbd.ttf"))
    pdfmetrics.registerFont(TTFont("BebasNeue", os.path.join(FONT_DIR, "BebasNeue-Regular.ttf")))
    os.makedirs("out", exist_ok=True)
    dx, dy = a.back_offset_x * mm, a.back_offset_y * mm

    def back_pos(x, y):
        bx, by = back_xy(x, y, PW, PH, CW, CH, a.flip)
        return bx + dx, by + dy

    if a.test:
        p = canvas.Canvas("out/alignment_test.pdf", pagesize=A4)
        for side in "FB":
            ruler(p)
            for r, c, x, y in cards():
                crosshair(p, *(back_pos(x, y) if side == "B" else (x, y)), f"{side} {r},{c}")
            p.showPage()
        p.save()
        return print("wrote out/alignment_test.pdf")

    songs = read_songs(a.csv)
    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    p = canvas.Canvas(a.out, pagesize=A4)
    p.setTitle("Year Drop cards")
    for n in range(0, len(songs), 9):
        chunk = list(zip(cards(), songs[n:n + 9]))
        crop_marks(p)
        for (r, c, x, y), s in chunk:
            draw_front(p, x, y, s["id"])
        p.showPage()
        crop_marks(p, dx, dy)
        for (r, c, x, y), s in chunk:
            draw_back(p, *back_pos(x, y), s)
        p.showPage()
    p.save()
    with open("out/deck.json", "w", encoding="utf-8") as f:
        json.dump([{**s, **qr_path(s["id"])} for s in songs], f, ensure_ascii=False, indent=1)
    print(f"wrote {a.out} ({len(songs)} cards)")


def qr_path(track_id):
    """SVG path data for web/deck.html (device A draws QRs without a JS encoder)."""
    q = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, border=0)
    q.add_data(f"https://open.spotify.com/track/{track_id}")
    m = q.get_matrix()
    d = "".join(f"M{x} {y}h1v1h-1z" for y, row in enumerate(m) for x, on in enumerate(row) if on)
    return {"qr": d, "qr_size": len(m)}


assert qr_path("4cOdK2wGLETKBW3PvgPWqT")["qr"].startswith("M0 0h1v1h-1z")  # finder pattern corner

if __name__ == "__main__":
    sys.exit(main())
