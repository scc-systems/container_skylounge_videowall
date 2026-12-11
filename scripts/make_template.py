"""Build public/videowall-8x3-template.pptx.

An 8:3 PowerPoint template (40.64 x 15.24 cm) for the 3 x 2 video wall.
It has PowerPoint drawing guides on the bezels (they do not show in the
slideshow or PDF) and a first slide that explains the layout.

Run:  python3 -m venv .venv && .venv/bin/pip install python-pptx
      .venv/bin/python scripts/make_template.py
"""

from pathlib import Path

from lxml import etree
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.dml import MSO_LINE_DASH_STYLE
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import PP_ALIGN
from pptx.util import Cm, Emu, Pt

OUT = Path(__file__).resolve().parent.parent / "public" / "videowall-8x3-template.pptx"

W = Cm(40.64)
H = Cm(15.24)
COL = W // 3
ROW = H // 2

P15 = "http://schemas.microsoft.com/office/powerpoint/2012/main"
P = "http://schemas.openxmlformats.org/presentationml/2006/main"
GUIDE_EXT_URI = "{EFAFB233-063F-42B5-8137-9DF3F51BA10A}"


def add_guides(prs: Presentation) -> None:
    """Add slide guides on the bezels. Guide positions are in 1/8 pt (EMU / 1587.5)."""

    def pos(emu: int) -> str:
        return str(round(emu / 1587.5))

    root = prs.part._element  # <p:presentation>
    ext_lst = root.find(f"{{{P}}}extLst")
    if ext_lst is None:
        ext_lst = etree.SubElement(root, f"{{{P}}}extLst")
    ext = etree.SubElement(ext_lst, f"{{{P}}}ext", uri=GUIDE_EXT_URI)
    lst = etree.SubElement(ext, f"{{{P15}}}sldGuideLst", nsmap={"p15": P15})
    guides = [("vert", COL), ("vert", 2 * COL), ("horz", ROW)]
    for i, (orient, at) in enumerate(guides, start=1):
        g = etree.SubElement(lst, f"{{{P15}}}guide", id=str(i), orient=orient, pos=pos(at))
        clr = etree.SubElement(g, f"{{{P15}}}clr")
        etree.SubElement(clr, "{http://schemas.openxmlformats.org/drawingml/2006/main}srgbClr", val="FF0000")


def fit_layouts(prs: Presentation, old_w: int, old_h: int) -> None:
    """Stretch master and layout placeholders from the default 4:3 size to 8:3."""
    fx = W / old_w
    fy = H / old_h
    for master in prs.slide_masters:
        for shapes in [master.shapes] + [layout.shapes for layout in master.slide_layouts]:
            for shape in shapes:
                if shape.left is None:
                    continue  # inherits position from the master
                shape.left = int(shape.left * fx)
                shape.width = int(shape.width * fx)
                shape.top = int(shape.top * fy)
                shape.height = int(shape.height * fy)


def text(slide, x, y, w, h, value, size, bold=False, color=RGBColor(0xFF, 0xFF, 0xFF), align=PP_ALIGN.LEFT):
    box = slide.shapes.add_textbox(x, y, w, h)
    tf = box.text_frame
    tf.word_wrap = True
    lines = value.split("\n")
    for i, line in enumerate(lines):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        r = p.add_run()
        r.text = line
        r.font.size = Pt(size)
        r.font.bold = bold
        r.font.color.rgb = color
    return box


def bezel_lines(slide):
    """Visible dashed bezel lines for the guide slide only."""
    red = RGBColor(0xFF, 0x40, 0x40)
    for x1, y1, x2, y2 in [(COL, 0, COL, H), (2 * COL, 0, 2 * COL, H), (0, ROW, W, ROW)]:
        ln = slide.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Emu(x1), Emu(y1), Emu(x2), Emu(y2))
        ln.line.color.rgb = red
        ln.line.width = Pt(2)
        ln.line.dash_style = MSO_LINE_DASH_STYLE.DASH


def set_bg(slide, rgb):
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = rgb


def main() -> None:
    prs = Presentation()
    old_w, old_h = prs.slide_width, prs.slide_height
    prs.slide_width = W
    prs.slide_height = H
    prs.part._element.find(f"{{{P}}}sldSz").attrib.pop("type", None)  # custom size, not "4:3"
    fit_layouts(prs, old_w, old_h)
    blank = prs.slide_layouts[6]
    title_only = prs.slide_layouts[5]

    # Slide 1: the guide. Delete it before presenting.
    s = prs.slides.add_slide(blank)
    set_bg(s, RGBColor(0x10, 0x12, 0x16))
    bezel_lines(s)
    # Keep-out band around the middle bezel.
    band = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, ROW - Cm(0.9), W, Cm(1.8))
    band.fill.solid()
    band.fill.fore_color.rgb = RGBColor(0x5A, 0x14, 0x14)
    band.line.fill.background()
    band.shadow.inherit = False
    # Bring the bezel lines above the band.
    tree = s.shapes._spTree
    tree.remove(band._element)
    tree.insert(2, band._element)

    text(s, Cm(1), Cm(0.8), COL * 2 - Cm(2), Cm(2), "Video wall template (8:3)", 40, bold=True)
    text(
        s,
        Cm(1),
        Cm(2.6),
        COL * 2 - Cm(2),
        Cm(4),
        "The wall is 3 × 2 screens. The red lines show the bezels (the gaps between screens).\n"
        "The red guides are also set in PowerPoint (View → Guides), and do not show in the slideshow.\n"
        "Keep text out of the dark red band: the middle bezel would cut it in half.",
        18,
        color=RGBColor(0xDD, 0xDD, 0xDD),
    )
    # Lower half: one column per bottom screen, so no text crosses a bezel.
    columns = [
        (
            "Showing it",
            "Open this .pptx on the video wall page:\n"
            "skylounge-videowall.scc.lancs.ac.uk\n"
            "Your speaker notes show on your laptop.\n"
            "Animations and slide transitions don't play: each slide appears complete.\n"
            "Videos inside slides won't play. Open the video file on the page instead.",
        ),
        (
            "Fonts",
            "The page uses substitute fonts, so Calibri, Arial, Cambria and Times New Roman look right.\n"
            "For other fonts (such as Aptos), embed them:\n"
            "Mac: PowerPoint → Settings → Save\n"
            "Windows: File → Options → Save\n"
            "Then tick “Embed fonts in the file”.",
        ),
        (
            "Before you present",
            "If a slide looks wrong, export to PDF and open the PDF and the .pptx together.\n"
            "Keep images to 2880 × 1080 px or less.\n"
            "Delete this slide.",
        ),
    ]
    for c, (heading, body) in enumerate(columns):
        x = c * COL + Cm(1)
        text(s, x, ROW + Cm(0.9), COL - Cm(2), Cm(0.9), heading, 15, bold=True)
        text(s, x, ROW + Cm(1.8), COL - Cm(2), Cm(4.4), body, 13, color=RGBColor(0xDD, 0xDD, 0xDD))
    n = 1
    for r in range(2):
        for c in range(3):
            text(
                s,
                c * COL,
                r * ROW + ROW - Cm(1.6),
                COL - Cm(0.4),
                Cm(1),
                f"Screen {n}",
                14,
                color=RGBColor(0x88, 0x88, 0x88),
                align=PP_ALIGN.RIGHT,
            )
            n += 1

    # Slide 2: a starter title slide, text clear of the middle bezel.
    s = prs.slides.add_slide(title_only)
    title = s.shapes.title
    title.left, title.top, title.width, title.height = Cm(2), Cm(1.5), W - Cm(4), ROW - Cm(3)
    title.text = "Your title here"
    for p in title.text_frame.paragraphs:
        for r in p.runs:
            r.font.size = Pt(66)
    text(s, Cm(2), ROW + Cm(1.5), W - Cm(4), Cm(3), "Subtitle on the lower row of screens", 32, align=PP_ALIGN.CENTER)
    for shape in s.shapes:
        if shape.has_text_frame:
            for p in shape.text_frame.paragraphs:
                for r in p.runs:
                    r.font.color.rgb = RGBColor(0x11, 0x11, 0x11)

    add_guides(prs)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    prs.save(OUT)
    print(f"wrote {OUT}")


if __name__ == "__main__":
    main()
