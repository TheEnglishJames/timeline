"""Year Drop party rules sheet -> out/rules.pdf (A4, 2 pages)."""
import argparse
from pathlib import Path
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.colors import HexColor
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (BaseDocTemplate, Frame, PageTemplate, Paragraph, Spacer,
                                Table, TableStyle, FrameBreak, KeepTogether)

argparse.ArgumentParser(description=__doc__).parse_args()
ROOT = str(Path(__file__).resolve().parents[1])
pdfmetrics.registerFont(TTFont("Bebas", ROOT + "/web/fonts/BebasNeue-Regular.ttf"))
NIGHT, CORAL, CHALK, SURF = (HexColor(c) for c in ("#15131F", "#FF6B5B", "#F4F1FA", "#262236"))
GREEN, GOLD = HexColor("#0E7C72"), HexColor("#A86F00")
DECADES = ["#5C7A1E", "#B35A0E", "#7E5531", "#B81F6A", "#1F5BC4", "#0E7C72", "#6534D9", "#A86F00"]
W, H = A4
M = 14 * mm

h = ParagraphStyle("h", fontName="Bebas", fontSize=22, leading=24, textColor=CORAL, spaceBefore=6, spaceAfter=3)
body = ParagraphStyle("b", fontName="Helvetica", fontSize=9.6, leading=12.6, textColor=NIGHT, spaceAfter=4)
step = ParagraphStyle("s", parent=body, leftIndent=0, spaceAfter=3)
quote = ParagraphStyle("q", fontName="Helvetica-BoldOblique", fontSize=10.5, leading=13.5, textColor=HexColor("#FFFFFF"))
small = ParagraphStyle("sm", parent=body, fontSize=8.4, leading=10.8, textColor=SURF)


def page_bg(c, doc):
    c.saveState()
    c.setFillColor(CHALK); c.rect(0, 0, W, H, fill=1, stroke=0)
    # decade stripe like the card backs
    sw = W / len(DECADES)
    for i, col in enumerate(DECADES):
        c.setFillColor(HexColor(col)); c.rect(i * sw, H - 6 * mm, sw, 6 * mm, fill=1, stroke=0)
        c.rect(i * sw, 0, sw, 3 * mm, fill=1, stroke=0)
    if doc.page == 1:
        c.setFillColor(NIGHT); c.rect(0, H - 52 * mm, W, 46 * mm, fill=1, stroke=0)
        c.setFillColor(CORAL); c.setFont("Bebas", 64); c.drawString(M, H - 34 * mm, "YEAR DROP")
        c.setFillColor(CHALK); c.setFont("Helvetica-Bold", 11)
        c.drawString(M, H - 43 * mm, "The official house rules. Hosted by Johnny Decade.")
        c.setFont("Helvetica", 9.5)
        c.drawString(M, H - 48.5 * mm, "Hear the song. Guess the year. Blame your teammates.")
        # "ON AIR" sign
        x, y = W - M - 38 * mm, H - 33 * mm
        c.setStrokeColor(CORAL); c.setLineWidth(2); c.roundRect(x, y, 38 * mm, 13 * mm, 3 * mm, stroke=1, fill=0)
        c.setFillColor(CORAL); c.setFont("Bebas", 26); c.drawCentredString(x + 19 * mm, y + 3.6 * mm, "ON AIR")
    else:
        c.setFillColor(CORAL); c.setFont("Bebas", 30); c.drawString(M, H - 18 * mm, "MORE CHAOS, MORE GLORY")
    c.setFillColor(SURF); c.setFont("Helvetica", 7.5)
    c.drawCentredString(W / 2, 6 * mm, f"Year Drop - private party game - page {doc.page} of 2")
    c.restoreState()


def bubble(text):
    t = Table([[Paragraph(text, quote)]], colWidths=[None])
    t.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), SURF), ("LEFTPADDING", (0, 0), (-1, -1), 8),
                           ("RIGHTPADDING", (0, 0), (-1, -1), 8), ("TOPPADDING", (0, 0), (-1, -1), 6),
                           ("BOTTOMPADDING", (0, 0), (-1, -1), 7), ("ROUNDEDCORNERS", [6, 6, 6, 6])]))
    return KeepTogether([Spacer(1, 4), t, Spacer(1, 6)])


def steps(rows, nw=9):
    data = [[Paragraph(f'<font name="Bebas" size="20" color="#FF6B5B">{n}</font>', body), Paragraph(t, step)]
            for n, t in rows]
    t = Table(data, colWidths=[nw * mm, None])
    t.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 0),
                           ("TOPPADDING", (0, 0), (-1, -1), 1), ("BOTTOMPADDING", (0, 0), (-1, -1), 2)]))
    return t


def B(s): return f"<b>{s}</b>"


colw = (W - 2 * M - 8 * mm) / 2
p1_top = H - 56 * mm
p2_top = H - 24 * mm
frames1 = [Frame(M, 9 * mm, colw, p1_top - 9 * mm, id="a", showBoundary=0, leftPadding=0, rightPadding=0),
           Frame(M + colw + 8 * mm, 9 * mm, colw, p1_top - 9 * mm, id="b", leftPadding=0, rightPadding=0)]
frames2 = [Frame(M, 9 * mm, colw, p2_top - 9 * mm, id="c", leftPadding=0, rightPadding=0),
           Frame(M + colw + 8 * mm, 9 * mm, colw, p2_top - 9 * mm, id="d", leftPadding=0, rightPadding=0)]

story = [
    Paragraph("THE IDEA", h),
    Paragraph("A song plays. Nobody sees the title. Your team decides <b>when it came out</b> and drops it "
              "into your timeline: before, between or after the songs you already own. Right spot? Keep it. "
              "Wrong spot? Johnny laughs and the card falls off the stage.", body),
    Paragraph(f"{B('First team with 10 cards wins.')} Your first card is free and already revealed.", body),
    Paragraph("WHAT YOU NEED", h),
    Paragraph("One phone with Spotify Premium (the host logs in), a speaker that goes loud, "
              "2 to 8 teams, snacks, and the willingness to argue about 1987.", body),
    Paragraph("A TURN, STEP BY STEP", h),
    steps([("1", f"{B('Next up.')} The phone goes to the team whose turn it is. Tap {B('Spin the record')}."),
           ("2", f"{B('Listen and argue.')} The vinyl spins. Discuss loudly. Hum along. Doubt each other."),
           ("3", f"{B('Drop it.')} Drag the card into your timeline (or tap a gap)."),
           ("4", f"{B('Objection!')} Any other team may object, for 1 token. See next column."),
           ("5", f"{B('The reveal.')} Drumroll... the card flips. Confetti or sad trombone."),
           ("6", f"{B('Name that tune.')} Did you say title {B('and')} artist before the reveal? "
                 "The other teams vote thumbs up or down. Thumbs up = +1 token.")]),
    Paragraph("Same year as a neighbour? Counts as correct on either side. Johnny is generous like that.", small),
    bubble("\"Oof. That song is older than your excuses.\" - Johnny Decade"),
    FrameBreak(),
    Paragraph("TOKENS", h),
    Paragraph(f"Every team starts with {B('1 token')} and can hold {B('5')} at most.", body),
    Paragraph(f"{B('Earn one:')} name that tune (title AND artist), guess the exact year (if the bonus is on), "
              "or win a Gift on the Wheel of Chaos.", body),
    Paragraph(f"{B('Spend one:')} skip a song you hate, or shout Objection!", body),
    Paragraph("OBJECTION!", h),
    Paragraph("Think the other team got it wrong? Before the reveal, the first team to tap its symbol "
              "pays 1 token and drops its own marker on a different spot in their timeline.", body),
    steps([("+", f"{B('They were right:')} they keep the card. Your token is gone. Shame."),
           ("!", f"{B('They were wrong, you were right:')} you {B('steal the card')} into your own timeline."),
           ("x", f"{B('Both wrong:')} the card is discarded. Token spent anyway.")]),
    Paragraph("One objection per turn. Tap fast, think later.", small),
    Paragraph("HOW WRONG WERE YOU?", h),
    Paragraph("Johnny keeps score of your shame. Missing by 1 or 2 years earns sympathy. "
              "Missing by 20+ years earns a speech.", body),
    bubble("\"That's not a guess. That's a cry for help.\""),
    Paragraph("HOUSE RULES", h),
    Paragraph(f"{B('No Shazam, no Googling.')} Caught? The other teams pick your next spot.", body),
    Paragraph(f"{B('The phone holder never peeks.')} The title stays hidden until the reveal.", body),
    Paragraph(f"{B('Hand the phone over')} at every turn. The next team taps Spin themselves.", body),
    Paragraph(f"{B('Decide like adults')} (about a minute). Or don't, and let Johnny judge you.", body),
    FrameBreak(),
    # page 2
    Paragraph("THREE SWITCHES FOR BRAVE GROUPS", h),
    Paragraph("All off by default. Flip them on the setup screen.", small),
    Paragraph(f'<font name="Bebas" size="15" color="#A86F00">EXACT-YEAR BONUS</font><br/>'
              "After placing, guess the exact year (or pick No guess). Spot on = +1 token.", body),
    Paragraph(f'<font name="Bebas" size="15" color="#A86F00">WHEEL OF CHAOS</font><br/>'
              "Every 5th turn Johnny spins the wheel instead of a normal turn:", body),
    steps([("2x", f"{B('Double or nothing.')} Place two songs, then both are revealed. Both right: keep both. "
                  "One wrong: lose both."),
           ("10s", f"{B('Snippet.')} You only hear 10 seconds from the middle of the song. Good luck."),
           ("+1", f"{B('Gift.')} Every team gets a token. Johnny is feeling generous."),
           ("ALL", f"{B('Everybody plays.')} The phone travels from team to team, everyone secretly picks a year. "
                   "Closest guess wins the card. A tie? Nobody gets it.")], nw=13),
    Paragraph(f'<font name="Bebas" size="15" color="#A86F00">PARTY FORFEITS</font><br/>'
              "Wrong answer? About 1 in 3 times Johnny draws a forfeit card: sing the chorus, "
              "10 seconds of air guitar, speak only in song titles until your next turn... "
              "Harmless, silly, mandatory.", body),
    Paragraph("PRO TIPS", h),
    steps([("1", "Build a decade map in your head: the 80s are full of synths and huge drums, "
                 "the 90s of grunge guitar and dance beats."),
           ("2", "Remastered or re-released? The card shows the year the song first came out."),
           ("3", "Save a token for Objection! late in the game. Stealing card number 10 is the "
                 "sweetest win there is."),
           ("4", "Big crowd? Play with 4+ teams of two or three. More teams, more objections, more drama.")]),
    FrameBreak(),
    Paragraph("THE AWARDS CEREMONY", h),
    Paragraph("When someone hits 10 cards, the fireworks go off and Johnny hands out the trophies. "
              "Nobody goes home empty-handed.", body),
]
awards = [("Time Traveller", "most exact years"), ("Way Off", "the single worst miss of the night"),
          ("Lost in the 80s", "most misses in one decade (any decade)"), ("Hot Streak", "longest run of correct cards"),
          ("Objection Sustained", "most stolen cards"), ("Karaoke King", "most songs named"),
          ("Bench Warmers", "lowest hit rate"), ("Participation Trophy", "for everyone else. You tried.")]
at = Table([[Paragraph(f'<font name="Bebas" size="14" color="#FF6B5B">{a}</font>', body), Paragraph(d, step)]
            for a, d in awards], colWidths=[34 * mm, None])
at.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "MIDDLE"), ("LINEBELOW", (0, 0), (-1, -2), 0.4, HexColor("#D8D2E6")),
                        ("LEFTPADDING", (0, 0), (-1, -1), 0), ("TOPPADDING", (0, 0), (-1, -1), 3),
                        ("BOTTOMPADDING", (0, 0), (-1, -1), 3)]))
story += [at,
          Paragraph("STORY OF THE NIGHT", h),
          Paragraph("At the end the app shows every song you played, who placed it and how it went, "
                    "with a link to Spotify. Perfect for the after-party playlist.", body),
          Paragraph("TEAM NAMES", h),
          Paragraph("Out of ideas? Tap the dice in setup. You might become The Bee Geezers, the Spice Ghouls "
                    "or the Rolling Scones. No refunds.", body),
          bubble("\"Ladies and gentlemen, it's showtime. Turn it up!\" - Johnny Decade"),
          Spacer(1, 4),
          Paragraph("Open the app: theenglishjames.github.io/timeline/web/", small)]

doc = BaseDocTemplate(ROOT + "/out/rules.pdf", pagesize=A4, title="Year Drop - House Rules", author="Year Drop")
doc.addPageTemplates([PageTemplate(id="p1", frames=frames1, onPage=page_bg, autoNextPageTemplate="p2"),
                      PageTemplate(id="p2", frames=frames2, onPage=page_bg)])
doc.build(story)
print("pages:", doc.page)
