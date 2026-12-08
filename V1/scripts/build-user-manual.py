"""Build the IETM user manual as a Word document."""

from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

OUT = Path(r"D:\IETM\docs\IETM-User-Manual.docx")
NAVY = RGBColor(0x14, 0x32, 0x4D)
INK = RGBColor(0x1E, 0x29, 0x3B)


def shade(paragraph, color_hex: str) -> None:
    p_pr = paragraph._p.get_or_add_pPr()
    shd = p_pr.makeelement(qn("w:shd"), {qn("w:val"): "clear", qn("w:color"): "auto", qn("w:fill"): color_hex})
    p_pr.append(shd)


def set_run_font(run, name="Calibri", size=11, bold=False, color=INK, italic=False):
    run.font.name = name
    run._element.rPr.rFonts.set(qn("w:eastAsia"), name)
    run.font.size = Pt(size)
    run.bold = bold
    run.italic = italic
    run.font.color.rgb = color


def add_heading_text(doc, text, level):
    p = doc.add_heading(text, level=level)
    for run in p.runs:
        run.font.color.rgb = NAVY
        run.font.name = "Calibri"
    return p


def body(doc, text, *, bold=False, italic=False, space_after=8):
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.space_before = Pt(0)
    run = p.add_run(text)
    set_run_font(run, bold=bold, italic=italic)
    return p


def bullet(doc, text):
    p = doc.add_paragraph(style="List Bullet")
    p.clear()
    p.paragraph_format.space_after = Pt(3)
    run = p.add_run(text)
    set_run_font(run, size=11)
    return p


def step(doc, number, text):
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Cm(0.75)
    p.paragraph_format.first_line_indent = Cm(-0.75)
    p.paragraph_format.space_after = Pt(4)
    label = p.add_run(f"{number}. ")
    set_run_font(label, bold=True, color=NAVY)
    rest = p.add_run(text)
    set_run_font(rest)
    return p


def note(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(10)
    label = p.add_run("Note. ")
    set_run_font(label, bold=True, italic=True, color=NAVY)
    rest = p.add_run(text)
    set_run_font(rest, italic=True)
    return p


def table(doc, headers, rows):
    tbl = doc.add_table(rows=1 + len(rows), cols=len(headers))
    tbl.style = "Table Grid"
    for i, header in enumerate(headers):
        cell = tbl.rows[0].cells[i]
        cell.text = ""
        p = cell.paragraphs[0]
        run = p.add_run(header)
        set_run_font(run, bold=True, size=10, color=RGBColor(0xFF, 0xFF, 0xFF))
        shade(p, "14324D")
    for r, row in enumerate(rows, start=1):
        for c, value in enumerate(row):
            cell = tbl.rows[r].cells[c]
            cell.text = ""
            p = cell.paragraphs[0]
            run = p.add_run(value)
            set_run_font(run, size=10)
            if r % 2 == 0:
                shade(p, "F4F7FB")
    doc.add_paragraph()
    return tbl


def build() -> None:
    doc = Document()
    section = doc.sections[0]
    section.top_margin = Cm(1.8)
    section.bottom_margin = Cm(1.8)
    section.left_margin = Cm(2.0)
    section.right_margin = Cm(2.0)
    section.page_width = Cm(21.0)
    section.page_height = Cm(29.7)

    normal = doc.styles["Normal"]
    normal.font.name = "Calibri"
    normal.font.size = Pt(11)
    normal.font.color.rgb = INK

    banner = doc.add_paragraph()
    banner.alignment = WD_ALIGN_PARAGRAPH.LEFT
    shade(banner, "14324D")
    r = banner.add_run("TECHFLUENT SOLUTIONS PVT LTD")
    set_run_font(r, size=11, bold=True, color=RGBColor(0xFF, 0xFF, 0xFF))

    title = doc.add_paragraph()
    title.paragraph_format.space_before = Pt(16)
    title.paragraph_format.space_after = Pt(2)
    tr = title.add_run("IETM User Manual")
    set_run_font(tr, size=26, bold=True, color=NAVY)

    sub = doc.add_paragraph()
    sub.paragraph_format.space_after = Pt(12)
    sr = sub.add_run("How to use the Interactive Electronic Technical Manual")
    set_run_font(sr, size=13, color=RGBColor(0x33, 0x4E, 0x68))

    table(
        doc,
        ["Item", "Detail"],
        [
            ["Application", "IETM — Interactive Electronic Technical Manual"],
            ["Address", "https://crm.techfluent.in/IETM/"],
            ["Audience", "Administrators, authors, reviewers, and readers"],
            ["Document", "User manual for day-to-day operation"],
        ],
    )

    add_heading_text(doc, "1. What this application is", 1)
    body(
        doc,
        "IETM is the library for technical publications. A publication is one manual, such as an operator handbook or a maintenance manual. Inside it, the content is stored as data modules: descriptions, procedures, fault isolation, illustrated parts, wiring notes, checklists, and section headings.",
    )
    body(
        doc,
        "Readers open a publication and move through the contents, manuals, drawings, and videos. Authors build that content, attach 2D drawings and 3D models, and map parts onto them. Administrators manage users and the look of the product.",
    )

    add_heading_text(doc, "2. Sign in", 1)
    body(doc, "Open https://crm.techfluent.in/IETM/ and sign in with an email address or a username and a password.")
    body(doc, "While demonstration accounts are enabled, the sign-in card lists these accounts. Select a row to fill the form, then choose Sign in.")
    table(
        doc,
        ["Role", "Sign-in", "Password"],
        [
            ["Administrator", "admin@techfluent.in", "admin123"],
            ["Author", "author@ietm.local", "author123"],
            ["Viewer", "viewer@ietm.local", "viewer123"],
        ],
    )
    note(
        doc,
        "An administrator can hide these accounts from the sign-in page under Administration, Customization. Change the passwords before the library is used for real technical data.",
    )

    add_heading_text(doc, "3. The screen", 1)
    bullet(doc, "Left menu: Dashboard, Publications, Search, Parts Catalog, Media Library, Bookmarks, and Administration.")
    bullet(doc, "Header: the current page, a search box, and the signed-in user. Ctrl+K opens the quick-jump list.")
    bullet(doc, "Footer: the organisation name and the product credit.")
    bullet(doc, "On a phone or a narrow window, open the left menu with the menu button. Inside a publication, open the table of contents with Contents.")
    bullet(doc, "The reading area is a light page. The header, footer, and left menu stay navy so the chrome stays distinct from the manual.")

    add_heading_text(doc, "4. Who can do what", 1)
    table(
        doc,
        ["Role", "What that person can do"],
        [
            ["Viewer", "Read publications, search, use bookmarks when they are enabled, and print."],
            ["Reviewer", "Everything a viewer can do, plus edit the text of a data module."],
            ["Author", "Create and revise publications, data modules, media, parts, and glossary terms."],
            ["Administrator", "Everything an author can do, plus users, the audit log, the library list, and customization."],
        ],
    )

    add_heading_text(doc, "5. Publications", 1)
    add_heading_text(doc, "5.1 Create a publication", 2)
    step(doc, 1, "Open Publications.")
    step(doc, 2, "Choose New Publication.")
    step(doc, 3, "Enter a unique publication code, a title, and an issue number. Issue 001 is the usual first issue.")
    step(doc, 4, "Add a description, model or product identifier, applicability, and security classification if they apply.")
    step(doc, 5, "Leave the status as Draft until the issue is ready to release, then choose Create.")
    note(doc, "The publication code cannot be changed after the publication is created. The title, description, issue details, applicability, security, and status can be edited while the issue is still a draft, in review, or approved.")

    add_heading_text(doc, "5.2 Status", 2)
    table(
        doc,
        ["Status", "Meaning"],
        [
            ["Draft", "Work in progress. Authors can change the publication record and its modules."],
            ["In review", "Ready for a reviewer. The publication record can still be edited."],
            ["Approved", "Accepted, but not yet the issued copy. The record can still be edited."],
            ["Published", "The issued copy. Edit is hidden. Use Revise to open the next draft issue."],
            ["Archived", "Kept for record. Use Revise if a new draft issue is required."],
        ],
    )

    add_heading_text(doc, "5.3 Revise a published issue", 2)
    body(doc, "Revise does not change the issued publication. It opens a new draft of the next issue and copies the modules into that draft.")
    step(doc, 1, "Open the published publication.")
    step(doc, 2, "Choose Revise and confirm.")
    step(doc, 3, "Work in the new draft. Issue 001 becomes issue 002. Module codes receive an issue suffix so each code stays unique.")
    note(doc, "Bookmarks and annotations are not copied into the new issue.")

    add_heading_text(doc, "6. Data modules", 1)
    body(doc, "Open a publication, stay on IETM Content, and use the contents list. On a small screen, choose Contents first.")
    add_heading_text(doc, "6.1 Add a module", 2)
    step(doc, 1, "Choose Add data module.")
    step(doc, 2, "Enter a data module code, or choose Generate. The code must be unique in the whole library.")
    step(doc, 3, "Enter a title and choose a type: Descriptive, Procedure, Fault Isolation, Parts Catalog, Wiring, Process, Checklist, or Section.")
    step(doc, 4, "Choose a parent section when the module belongs under an existing heading, then choose Create.")
    body(doc, "A new module can start from a template, such as System description, Procedure, Checklist, Safety notices, Specification table, Wiring notes, Fault introduction, Parts figure introduction, or Section introduction. Empty module starts blank.")

    add_heading_text(doc, "6.2 Edit the text", 2)
    step(doc, 1, "Select the module and choose the pencil, Edit content.")
    step(doc, 2, "Change the title and the blocks. Add headings, paragraphs, notes, cautions, warnings, lists, procedure steps, tables, figures, and links.")
    step(doc, 3, "Choose Save. Cancel discards the unsaved edit. The version number increases when the module is saved.")
    body(doc, "Duplicate module copies the content and any illustrated-parts figures into a new draft module. Delete module removes that module after confirmation.")

    add_heading_text(doc, "6.3 Font, size, and emphasis", 2)
    body(doc, "Select the words in a content field, then use the format bar. The marks are stored with the text and shown as formatting when the module is read. Raw HTML is not stored.")
    table(
        doc,
        ["Button", "Effect"],
        [
            ["B", "Bold"],
            ["I", "Italic"],
            ["U", "Underline"],
            ["S", "Smaller text"],
            ["L", "Larger text"],
            ["Sans", "Sans-serif font for the selected words"],
            ["Serif", "Serif font for the selected words"],
        ],
    )
    body(doc, "The reading font for the whole library, serif or sans, is set by an administrator under Administration, Customization. That setting does not remove the emphasis applied to individual words.")

    add_heading_text(doc, "7. Manuals, drawings, and videos", 1)
    body(doc, "A publication has tabs for IETM Content, Manuals, Drawings, Videos, and Glossary. A file appears on those tabs only when it is linked to a data module in that publication. A file uploaded only into the Media Library does not appear on a publication tab until it is linked.")
    step(doc, 1, "Open the publication and choose Manuals, Drawings, or Videos.")
    step(doc, 2, "Choose Add manual, Add drawing, or Add video.")
    step(doc, 3, "Upload a file or pick one already stored for a module, then select it in the list.")
    body(doc, "Manuals are PDF files. Drawings are images and 3D models (GLB or GLTF). Videos are video files. The file size limit is 100 MB.")
    note(
        doc,
        "A 3D file is recognised from its type. Use a .glb or .gltf file. A file that the browser reports as a generic binary file is stored as Other and will not open as a 3D model.",
    )
    body(doc, "A Drawing / Image block inside the text shows a picture. It does not carry part hotspots. Use one of the two part methods in the next section when a picture or model must identify parts.")

    add_heading_text(doc, "8. Parts on a 2D illustrated-parts figure", 1)
    body(doc, "Use this method when the module type is Parts Catalog (IPC). The figure, the callout numbers, and the parts list stay with that module. The illustration itself is a 2D image.")
    step(doc, 1, "Create or open a Parts Catalog data module and turn on Edit content.")
    step(doc, 2, "Under Illustrated parts, choose Add illustration.")
    step(doc, 3, "Enter a figure number and a title, upload the exploded or assembly image, and add the figure.")
    step(doc, 4, "Choose Add callout. The button changes to Click on drawing.")
    step(doc, 5, "Click the point on the image where the callout belongs. The position is stored as a percentage of the image width and height, so it stays in place when the page is resized.")
    step(doc, 6, "Enter the item number and the quantity.")
    step(doc, 7, "Select an existing catalog part, or create a new part with a part number, name, NSN, and manufacturer.")
    step(doc, 8, "Save the callout. The item number is drawn on the figure and listed beside the part.")
    body(doc, "Readers see the same figure and can select a callout to read the part. Add another figure with the Figure button when one module contains more than one illustration.")
    note(doc, "The item number is the index on the figure. Order and identify the real component by its part number.")

    add_heading_text(doc, "9. Parts on a 2D image or a 3D model", 1)
    body(doc, "Use this method for photographs, diagrams, and 3D models that are not an illustrated-parts figure. Open the file from Drawings and choose Interactive parts for an image, or Open 3D & parts for a model. Authors can also open the same inspector from the Media Library.")
    add_heading_text(doc, "9.1 Place a part on a 2D image", 2)
    step(doc, 1, "Open the drawing and choose Add part location. On a narrow screen the button shows only the pointer icon; the label is Add part location.")
    step(doc, 2, "Click the image. A marker appears at that point, again stored as a percentage of the width and height.")
    step(doc, 3, "Enter the callout label, usually the next number.")
    step(doc, 4, "Choose Catalog part and search by part number or name, or choose Custom and type a title and the description readers should see.")
    step(doc, 5, "Choose Save marker. Select a marker in the part list or on the image to read it. The trash control is available while edit mode is on.")

    add_heading_text(doc, "9.2 Place a part on a 3D model", 2)
    step(doc, 1, "Open the GLB or GLTF model and choose Add part location.")
    step(doc, 2, "Drag to rotate the model and use the scroll wheel to zoom until the face you need is visible.")
    step(doc, 3, "Click the solid surface, not the empty background. The click records a point on the model surface.")
    step(doc, 4, "Enter the callout label and either a catalog part or a custom title and description.")
    step(doc, 5, "Choose Save marker. The label stays on the model as it is rotated.")
    note(doc, "If a click does nothing, the pointer was not on the solid surface. Rotate the model and click the part itself.")

    add_heading_text(doc, "10. Parts catalog", 1)
    body(doc, "Parts Catalog is the master list used by both part methods. Choose Add part to create a record before you place it, or create the part while you add a callout.")
    body(doc, "Each part has a unique part number, a name, a description, an NSN, a CAGE code, a manufacturer, and a unit of measure. The default unit is EA. Open a part to see the figures and models where it is used.")

    add_heading_text(doc, "11. Reading tools", 1)
    bullet(doc, "Search searches the technical text. The header box and the Search page use the same index. Ctrl+K jumps to a page or a module.")
    bullet(doc, "Bookmark saves the current module under Bookmarks. Revise does not copy bookmarks.")
    bullet(doc, "Annotations keeps notes on a module. Open Annotations, type the note, and choose Add annotation.")
    bullet(doc, "Glossary holds terms for the publication. Authors add a term, an optional abbreviation, and a definition.")
    bullet(doc, "Print / Export to PDF prints the module that is open. Use the browser print dialog and choose a printer or Save as PDF.")
    bullet(doc, "Prev and Next move through the modules, or through the manuals, drawings, or videos when one of those tabs is open.")

    add_heading_text(doc, "12. Administration", 1)
    body(doc, "Administration is available to the administrator role.")
    bullet(doc, "Users: add an account, set the role, reset a password, disable access, or remove an account. A password needs at least 6 characters and a username at least 3.")
    bullet(doc, "Audit log: sign-ins and changes made in the library.")
    bullet(doc, "Library: every publication, including drafts and archived issues.")
    bullet(doc, "Customization: organisation name, product name, tagline, footer credit, primary colour, and which areas are available (search, parts, media, bookmarks, annotations, glossary, command palette, print, and demonstration accounts). Authoring options include the data-module prefix, automatic codes, the default security classification, whether module codes are shown, the reading font, and whether a new module starts from a template.")

    add_heading_text(doc, "13. A practical authoring sequence", 1)
    step(doc, 1, "Create the publication as a draft and add the section headings.")
    step(doc, 2, "Add descriptive and procedural modules, then write or paste the approved text and apply emphasis where the procedure needs it.")
    step(doc, 3, "Upload the PDF manuals and link them to the relevant modules so they appear on Manuals.")
    step(doc, 4, "For an exploded drawing with a numbered parts list, use a Parts Catalog module, add the illustration, and place each callout.")
    step(doc, 5, "For a photograph or a 3D model, upload it on Drawings and place part markers with Add part location.")
    step(doc, 6, "Add glossary terms, ask a reviewer to read the draft, then set the publication to Published.")
    step(doc, 7, "When the issued manual must change, choose Revise and edit the new draft. Leave the published issue as the copy that was issued.")

    closing = doc.add_paragraph()
    closing.paragraph_format.space_before = Pt(12)
    cr = closing.add_run("End of the user manual.")
    set_run_font(cr, italic=True, color=RGBColor(0x64, 0x74, 0x8B))

    OUT.parent.mkdir(parents=True, exist_ok=True)
    doc.save(OUT)
    print(OUT)


if __name__ == "__main__":
    build()
