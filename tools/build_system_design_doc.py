from pathlib import Path
import re
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.enum.section import WD_SECTION
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "docs" / "design" / "SYSTEM_DESIGN_SPECIFICATION.md"
OUT = ROOT / "docs" / "design" / "SYSTEM_DESIGN_SPECIFICATION.docx"

FONT = "Source Han Serif CN"
DISPLAY = "Smiley Sans"
BLUE = "1F4E79"
LIGHT_BLUE = "EAF2F8"
BORDER = "D9D9D9"

def set_cell_shading(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)

def set_cell_border(cell, color=BORDER, size="6"):
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    borders = tc_pr.first_child_found_in("w:tcBorders")
    if borders is None:
        borders = OxmlElement("w:tcBorders")
        tc_pr.append(borders)
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        tag = "w:" + edge
        element = borders.find(qn(tag))
        if element is None:
            element = OxmlElement(tag)
            borders.append(element)
        element.set(qn("w:val"), "single")
        element.set(qn("w:sz"), size)
        element.set(qn("w:space"), "0")
        element.set(qn("w:color"), color)

def set_cell_margins(cell, top=100, start=120, bottom=100, end=120):
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    tc_mar = tc_pr.first_child_found_in("w:tcMar")
    if tc_mar is None:
        tc_mar = OxmlElement("w:tcMar")
        tc_pr.append(tc_mar)
    for m, v in (("top", top), ("start", start), ("bottom", bottom), ("end", end)):
        node = tc_mar.find(qn("w:" + m))
        if node is None:
            node = OxmlElement("w:" + m)
            tc_mar.append(node)
        node.set(qn("w:w"), str(v))
        node.set(qn("w:type"), "dxa")

def set_run_font(run, name=FONT, size=None, bold=None, color=None):
    run.font.name = name
    run._element.get_or_add_rPr().rFonts.set(qn("w:ascii"), name)
    run._element.get_or_add_rPr().rFonts.set(qn("w:hAnsi"), name)
    run._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), name)
    if size is not None:
        run.font.size = Pt(size)
    if bold is not None:
        run.bold = bold
    if color is not None:
        run.font.color.rgb = RGBColor.from_string(color)

def style_paragraph(p, size=10.5, space_after=5, line=1.18):
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = line
    for run in p.runs:
        set_run_font(run, size=size)

def add_markdown_runs(p, text, size=10.5):
    # Keep markdown emphasis readable while avoiding raw syntax in the document.
    parts = re.split(r"(`[^`]+`|\*\*[^*]+\*\*)", text)
    for part in parts:
        if not part:
            continue
        if part.startswith("`") and part.endswith("`"):
            r = p.add_run(part[1:-1])
            set_run_font(r, name="Cascadia Mono", size=size-0.3, color="404040")
        elif part.startswith("**") and part.endswith("**"):
            r = p.add_run(part[2:-2])
            set_run_font(r, size=size, bold=True)
        else:
            r = p.add_run(part)
            set_run_font(r, size=size)

def parse_table(lines, start):
    rows = []
    i = start
    while i < len(lines) and lines[i].strip().startswith("|"):
        row = [c.strip() for c in lines[i].strip().strip("|").split("|")]
        rows.append(row)
        i += 1
    if len(rows) >= 2 and all(re.fullmatch(r":?-{3,}:?", c.replace(" ", "")) for c in rows[1]):
        rows.pop(1)
    return rows, i

def add_table(doc, rows):
    if not rows:
        return
    cols = max(len(r) for r in rows)
    table = doc.add_table(rows=len(rows), cols=cols)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = True
    # Repeat the header row when a long table flows onto the next page.
    tr_pr = table.rows[0]._tr.get_or_add_trPr()
    tbl_header = OxmlElement("w:tblHeader")
    tbl_header.set(qn("w:val"), "true")
    tr_pr.append(tbl_header)
    for ri, row in enumerate(rows):
        # Keep a semantic record together; never split a row across pages.
        tr_pr = table.rows[ri]._tr.get_or_add_trPr()
        tr_pr.append(OxmlElement("w:cantSplit"))
        for ci in range(cols):
            cell = table.cell(ri, ci)
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            set_cell_border(cell)
            set_cell_margins(cell)
            text = row[ci] if ci < len(row) else ""
            p = cell.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.LEFT
            p.paragraph_format.space_after = Pt(2)
            p.paragraph_format.line_spacing = 1.08
            add_markdown_runs(p, text, size=9.1)
            if ri == 0:
                set_cell_shading(cell, BLUE)
                for run in p.runs:
                    run.font.color.rgb = RGBColor(255, 255, 255)
                    run.bold = True
            elif ri % 2 == 0:
                set_cell_shading(cell, LIGHT_BLUE)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)

def build():
    lines = SRC.read_text(encoding="utf-8").splitlines()
    doc = Document()
    sec = doc.sections[0]
    sec.top_margin = Inches(0.7)
    sec.bottom_margin = Inches(0.65)
    sec.left_margin = Inches(0.78)
    sec.right_margin = Inches(0.78)

    styles = doc.styles
    styles["Normal"].font.name = FONT
    styles["Normal"]._element.rPr.rFonts.set(qn("w:eastAsia"), FONT)
    styles["Normal"].font.size = Pt(10.5)
    for name, size, color in (("Title", 24, "000000"), ("Heading 1", 16, "000000"), ("Heading 2", 13, "000000"), ("Heading 3", 11.5, "000000")):
        st = styles[name]
        st.font.name = DISPLAY if name == "Title" else FONT
        st._element.rPr.rFonts.set(qn("w:eastAsia"), st.font.name)
        st.font.size = Pt(size)
        st.font.bold = True
        st.font.color.rgb = RGBColor.from_string(color)

    # Header/footer keep navigation subtle and non-decorative.
    header = sec.header.paragraphs[0]
    header.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r = header.add_run("《隆中对》系统设计说明书")
    set_run_font(r, size=8.5, color="666666")
    footer = sec.footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = footer.add_run("系统设计基线 v1.0  ·  2026-09-07")
    set_run_font(r, size=8.5, color="666666")

    # First-page title block.
    title = doc.add_paragraph(style="Title")
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    title.add_run("《隆中对》系统设计说明书")
    for run in title.runs:
        set_run_font(run, name=DISPLAY, size=24, bold=True)
    sub = doc.add_paragraph()
    sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    rr = sub.add_run("连续叙事互动系统 · 六幕 Web 可玩版本")
    set_run_font(rr, size=12, color="4B5563")
    sub.paragraph_format.space_after = Pt(18)

    intro = doc.add_paragraph()
    intro.alignment = WD_ALIGN_PARAGRAPH.LEFT
    add_markdown_runs(intro, "本说明书将产品真值、领域规则、AI 协作、存档、UI、小游戏、运维和质量门禁统一为可实施的系统设计基线。当前实现基于 WorldState / Save v8、AI 仲裁 v3 与 AI 世界演化 v14。", size=11)
    intro.paragraph_format.space_after = Pt(12)

    info = doc.add_table(rows=5, cols=2)
    info.alignment = WD_TABLE_ALIGNMENT.CENTER
    info_header = info.rows[0]._tr.get_or_add_trPr()
    info_header.append(OxmlElement("w:tblHeader"))
    info_data = [("项目", "内容"), ("适用范围", "六幕 Web 可玩版本、AI 网关、领域规则、章节内容、存档与未来平台适配"), ("核心原则", "领域规则唯一真值；AI 只提交结构化提案；失败保留最后有效状态"), ("读者", "产品、架构、客户端、服务端、内容、QA、运维与发行团队"), ("编写日期", "2026-09-07")]
    for i, (a, b) in enumerate(info_data):
        for j, txt in enumerate((a, b)):
            c = info.cell(i, j)
            set_cell_border(c)
            set_cell_margins(c)
            p = c.paragraphs[0]
            add_markdown_runs(p, txt, size=9.5)
            if i == 0:
                set_cell_shading(c, BLUE)
                for run in p.runs:
                    run.font.color.rgb = RGBColor(255, 255, 255)
                    run.bold = True
            elif j == 0:
                set_cell_shading(c, LIGHT_BLUE)
                for run in p.runs:
                    run.bold = True
    doc.add_page_break()

    # Static contents page.
    h = doc.add_paragraph(style="Heading 1")
    h.add_run("目录")
    for line in lines:
        m = re.match(r"^(##) (.+)$", line)
        if m:
            p = doc.add_paragraph(style="Normal")
            p.paragraph_format.left_indent = Inches(0.18)
            add_markdown_runs(p, m.group(2), size=10.5)
    doc.add_page_break()

    i = 0
    while i < len(lines):
        line = lines[i]
        if not line.strip():
            i += 1
            continue
        if line.startswith("# "):
            # Skip source title because the styled title is already on page one.
            i += 1
            continue
        m = re.match(r"^(#{2,3}) (.+)$", line)
        if m:
            level = len(m.group(1)) - 1
            p = doc.add_paragraph(style=f"Heading {level}")
            p.add_run(m.group(2))
            i += 1
            continue
        if line.startswith("| "):
            rows, i = parse_table(lines, i)
            add_table(doc, rows)
            continue
        if line.startswith("```"):
            code = []
            i += 1
            while i < len(lines) and not lines[i].startswith("```"):
                code.append(lines[i])
                i += 1
            i += 1
            p = doc.add_paragraph()
            p.paragraph_format.left_indent = Inches(0.2)
            p.paragraph_format.right_indent = Inches(0.2)
            p.paragraph_format.space_after = Pt(8)
            p.paragraph_format.line_spacing = 1.0
            r = p.add_run("\n".join(code))
            set_run_font(r, name="Cascadia Mono", size=8.6, color="404040")
            continue
        if re.match(r"^\d+\. ", line) or line.startswith("- "):
            p = doc.add_paragraph(style="Normal")
            p.paragraph_format.left_indent = Inches(0.22)
            p.paragraph_format.first_line_indent = Inches(-0.16)
            add_markdown_runs(p, line, size=10.2)
            style_paragraph(p, size=10.2, space_after=3, line=1.12)
            i += 1
            continue
        p = doc.add_paragraph(style="Normal")
        add_markdown_runs(p, line, size=10.5)
        style_paragraph(p)
        i += 1

    doc.core_properties.title = "《隆中对》系统设计说明书"
    doc.core_properties.subject = "连续叙事互动系统设计基线"
    doc.core_properties.author = "项目设计团队"
    doc.save(OUT)
    print(OUT)

if __name__ == "__main__":
    build()
