"""Generates presentation/OOP_Project_Presentation.pptx (python -m pip install python-pptx)."""
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR

NAVY = RGBColor(0x1F, 0x2A, 0x44)
GOLD = RGBColor(0xC9, 0x9A, 0x2E)
GREY = RGBColor(0x33, 0x33, 0x33)
CODE_BG = RGBColor(0xF3, 0xF4, 0xF6)

prs = Presentation()
prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)
BLANK = prs.slide_layouts[6]


def header(slide, title, number):
    bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, prs.slide_width, Inches(1.1))
    bar.fill.solid(); bar.fill.fore_color.rgb = NAVY; bar.line.fill.background()
    tb = slide.shapes.add_textbox(Inches(0.5), Inches(0.2), Inches(12), Inches(0.8))
    p = tb.text_frame.paragraphs[0]; p.text = title
    p.font.size = Pt(32); p.font.bold = True; p.font.color.rgb = RGBColor(255, 255, 255)
    line = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, Inches(1.1), prs.slide_width, Inches(0.07))
    line.fill.solid(); line.fill.fore_color.rgb = GOLD; line.line.fill.background()
    ft = slide.shapes.add_textbox(Inches(0.5), Inches(7.0), Inches(12.3), Inches(0.4))
    fp = ft.text_frame.paragraphs[0]
    fp.text = f"CSC2105 OOP Project  |  UCU Library Management System  |  {number}"
    fp.font.size = Pt(11); fp.font.color.rgb = RGBColor(0x88, 0x88, 0x88)


def bullets(slide, items, left=0.6, top=1.5, width=12.1, height=5.3, size=22):
    tb = slide.shapes.add_textbox(Inches(left), Inches(top), Inches(width), Inches(height))
    tf = tb.text_frame; tf.word_wrap = True
    for i, item in enumerate(items):
        level = 1 if item.startswith("  ") else 0
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.text = ("•  " if level == 0 else "–  ") + item.strip()
        p.level = level
        p.font.size = Pt(size - 4 * level); p.font.color.rgb = GREY
        p.space_after = Pt(8)
    return tb


def code(slide, text, left, top, width, height, size=14):
    box = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(left), Inches(top), Inches(width), Inches(height))
    box.fill.solid(); box.fill.fore_color.rgb = CODE_BG; box.line.color.rgb = RGBColor(0xCC, 0xCC, 0xCC)
    tf = box.text_frame; tf.word_wrap = True
    tf.vertical_anchor = MSO_ANCHOR.TOP
    tf.margin_left = tf.margin_top = Inches(0.15)
    for i, line in enumerate(text.strip("\n").split("\n")):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.text = line; p.alignment = PP_ALIGN.LEFT; p.font.name = "Consolas"; p.font.size = Pt(size)
        p.font.color.rgb = RGBColor(0x11, 0x11, 0x11)


def slide(title, n):
    s = prs.slides.add_slide(BLANK); header(s, title, n); return s


# 1. Title
s = prs.slides.add_slide(BLANK)
bg = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, prs.slide_width, prs.slide_height)
bg.fill.solid(); bg.fill.fore_color.rgb = NAVY; bg.line.fill.background()
tb = s.shapes.add_textbox(Inches(0.8), Inches(2.0), Inches(11.7), Inches(4))
tf = tb.text_frame; tf.word_wrap = True
for i, (txt, size, color, bold) in enumerate([
        ("UCU Library Management System", 44, RGBColor(255, 255, 255), True),
        ("An Object-Oriented Solution in Python", 26, GOLD, False),
        ("", 14, GOLD, False),
        ("CSC2105 Object Oriented Programming – Project Presentation", 20, RGBColor(220, 220, 220), False),
        ("Name: ______________________    Reg. No: ______________    Program: ______", 18, RGBColor(220, 220, 220), False),
        ("Uganda Christian University – Advent 2026", 18, RGBColor(220, 220, 220), False)]):
    p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
    p.text = txt; p.font.size = Pt(size); p.font.color.rgb = color; p.font.bold = bold

# 2. Agenda
s = slide("Agenda", 2)
bullets(s, ["Problem & assumptions",
            "Milestone 1 – OO design & UML class diagram",
            "Milestone 2 – Encapsulation & abstraction",
            "Milestone 3 – Inheritance & code reuse (and its risks)",
            "Milestone 4 – Polymorphism & extensibility",
            "Milestone 5 – Data integrity & testing",
            "Live demo  →  Conclusion  →  Questions"])

# 3. Problem
s = slide("The Problem & Assumptions", 3)
bullets(s, ["Library borrowing tracked on paper → lost items, wrong fines, over-borrowing",
            "System lets the librarian: register items & members, lend, return, charge & collect fines, report",
            "Assumptions:",
            "  Book 14 days / UGX 500 per day · Magazine 7 days / UGX 300 · DVD 3 days / UGX 1,000",
            "  Student: max 3 items · Staff: max 10 items, 2× loan period, 50% fine discount",
            "  Members owing > UGX 5,000 or suspended cannot borrow",
            "  Fines capped; lost item = maximum fine; data kept in memory, console app",
            "Python 3, standard library only (abc, datetime, unittest)"], size=20)

# 4. Classes
s = slide("Milestone 1: Identified Classes", 4)
rows = [("Class", "Kind", "Responsibility"),
        ("Library", "Controller", "Holds items, members, loans; borrow / return / pay / reports"),
        ("LibraryItem", "Abstract", "ID, title, year, status, fine calculation, state changes"),
        ("Book / Magazine / DVD", "Subclasses", "Own attributes + own loan period & fine rate"),
        ("Member", "Abstract", "ID, name, email, fine balance, loans, payment rules"),
        ("Student / Staff", "Subclasses", "Own limits, loan multiplier, discount"),
        ("Loan", "Association class", "Links 1 Member ↔ 1 Item: dates, fine, status"),
        ("LibraryError + 5", "Exceptions", "Explain why an operation was refused")]
tbl = s.shapes.add_table(len(rows), 3, Inches(0.6), Inches(1.5), Inches(12.1), Inches(4.8)).table
tbl.columns[0].width, tbl.columns[1].width, tbl.columns[2].width = Inches(3.2), Inches(2.4), Inches(6.5)
for r, row in enumerate(rows):
    for c, val in enumerate(row):
        cell = tbl.cell(r, c); cell.text = val
        para = cell.text_frame.paragraphs[0]; para.font.size = Pt(17); para.font.bold = (r == 0)
        if r == 0:
            cell.fill.solid(); cell.fill.fore_color.rgb = NAVY
            para.font.color.rgb = RGBColor(255, 255, 255)

# 5. Class diagram overview
s = slide("Milestone 1: Class Diagram (overview)", 5)
s.shapes.add_picture("docs/class_diagram_simple.png", Inches(0.9), Inches(1.5), width=Inches(11.5))

# 6. UML detailed
s = slide("Milestone 1: UML Class Diagram (detailed)", 6)
s.shapes.add_picture("docs/uml_class_diagram_wide.png", Inches(2.0), Inches(1.3), height=Inches(5.15))
bullets(s, ["-  private    #  protected    +  public    <<abstract>> class    italic = abstract method"],
        left=0.5, top=6.45, width=12, height=0.5, size=15)

# 7. Relationships
s = slide("Milestone 1: Relationship Types Used", 7)
rows = [("Relationship", "Where", "Multiplicity", "Why"),
        ("Inheritance (is-a) ▷", "Book/Magazine/DVD → LibraryItem\nStudent/Staff → Member", "–", "Subclass IS A kind of parent; reuses its code"),
        ("Aggregation ◇", "Library – LibraryItem\nLibrary – Member", "1 – 0..*", "Library holds them, but they can exist on their own"),
        ("Composition ◆", "Library – Loan", "1 – 0..*", "Loan created by & lives inside the Library"),
        ("Association →", "Member → Loan\nLoan → LibraryItem", "1 – 0..*\n0..* – 1", "Member has many loans; each loan is for one item")]
tbl = s.shapes.add_table(len(rows), 4, Inches(0.5), Inches(1.5), Inches(12.3), Inches(5)).table
for i, w in enumerate((2.6, 4.0, 1.7, 4.0)):
    tbl.columns[i].width = Inches(w)
for r, row in enumerate(rows):
    for c, val in enumerate(row):
        cell = tbl.cell(r, c); cell.text = val
        for para in cell.text_frame.paragraphs:
            para.font.size = Pt(16); para.font.bold = (r == 0)
            if r == 0:
                para.font.color.rgb = RGBColor(255, 255, 255)
        if r == 0:
            cell.fill.solid(); cell.fill.fore_color.rgb = NAVY

# 8. Encapsulation
s = slide("Milestone 2: Encapsulation", 8)
bullets(s, ["All attributes private:  self.__fine_balance",
            "Read-only properties: item_id, status, fine_balance",
            "Validating setters: title, year, name, email",
            "Status changes ONLY via _change_status()",
            "member.loans returns a COPY of the list"], width=5.6, size=19)
code(s, '''@property
def fine_balance(self):        # no setter!
    return self.__fine_balance

@property
def email(self):
    return self.__email

@email.setter
def email(self, value):
    value = self._validate_text(value, "Email")
    if "@" not in value:
        raise InvalidDataError("bad email")
    self.__email = value.lower()

>>> grace.fine_balance = 0
AttributeError''', 6.4, 1.5, 6.4, 5.2, size=14)

# 9. Validation & abstraction
s = slide("Milestone 2: Validation & Abstraction", 9)
bullets(s, ["Validation (InvalidDataError / PaymentError):",
            "  Empty IDs, titles, names → rejected",
            "  Negative pages / year in the future / bad ISBN → rejected",
            "  Invalid email, unknown program, duplicate IDs & emails → rejected",
            "  Payment ≤ 0, non-numeric or > balance → rejected",
            "Abstraction:",
            "  LibraryItem & Member are ABCs – cannot be instantiated",
            "  Simple public interface hides due-date maths, discounts, state machine:",
            "  library.borrow_item('S001', 'B001')   ·   library.return_item(loan_id)"], size=20)

# 10. Inheritance
s = slide("Milestone 3: Inheritance & Code Reuse", 10)
bullets(s, ["Written ONCE in LibraryItem, reused by all items:",
            "  constructor validation, status state-machine,",
            "  calculate_fine(), describe()",
            "Written ONCE in Member, reused by Student & Staff:",
            "  name/email validation, pay_fine(), can_borrow(), suspend()",
            "Subclass only adds what is different →"], width=6.0, size=19)
code(s, '''class DVD(LibraryItem):
    def __init__(self, item_id, title, year,
                 duration_minutes, director):
        super().__init__(item_id, title, year)
        self.__duration_minutes = ...
        self.__director = ...

    def loan_period_days(self): return 3
    def daily_fine_rate(self):  return 1000
    def item_type(self):        return "DVD"''', 6.6, 1.5, 6.3, 4.2, size=14)

# 11. Risk
s = slide("Milestone 3: Design Risk of Inheritance", 11)
bullets(s, ["Risk: FRAGILE BASE CLASS / misuse of inheritance",
            "  Subclasses changing inherited state can break the base-class rules",
            "  Using inheritance for 'has-a' or for a child that can't do what the parent promises (breaks Liskov)",
            "How I avoided it:",
            "  Base-class state is private → subclasses must use the rule-enforcing methods",
            "  Subclasses only override small abstract 'hook' methods; key algorithms stay in the base (Template Method)",
            "  Shallow hierarchies (1 level)",
            "  Composition for 'has-a': Member HAS Loans, Library HAS Items (no inheritance)",
            "  No 'ReferenceBook' that refuses borrowing → every subclass is substitutable",
            "  Unit tests confirm subclasses obey base rules"], size=19)

# 12. Polymorphism
s = slide("Milestone 4: Polymorphism", 12)
code(s, '''for item in library.items:
    print(item.item_type(), item.calculate_fine(5))

Book      2500
Magazine  1500
DVD       5000

# due date: two polymorphic calls
days = item.loan_period_days() * member.loan_period_multiplier()
#   Student + Book = 14 days     Staff + Book = 28 days

for m in library.members:
    print(m.introduce())      # Student shows program, Staff dept.''', 0.6, 1.5, 12.1, 4.4, size=16)
bullets(s, ["No if/elif on type anywhere in Library – it only knows LibraryItem & Member"],
        top=6.1, height=0.8, size=19)

# 13. Extensibility
s = slide("Milestone 4: Easy to Extend", 13)
code(s, '''class EBook(LibraryItem):
    def loan_period_days(self): return 21
    def daily_fine_rate(self):  return 100
    def item_type(self):        return "E-Book"

library.add_item(EBook("E001", "Fluent Python (PDF)", 2022))
library.borrow_item("S002", "E001")     # works immediately!''', 0.6, 1.5, 12.1, 3.1, size=17)
bullets(s, ["New type = ONE new class. Library, Loan, Member: zero changes",
            "Open/Closed Principle – open for extension, closed for modification",
            "Same for members: a Visitor class with max_items() = 1",
            "Proven by test: test_new_subclass_works_without_changing_library"], top=4.8, height=2.2, size=19)

# 14. Data integrity
s = slide("Milestone 5: Data Integrity", 14)
bullets(s, ["No negative balance · no overpayment · no zero/negative payment",
            "Can't borrow an item that is not AVAILABLE",
            "Illegal transitions blocked by a transition table",
            "Can't return a loan twice / before borrow date",
            "Borrow limits, suspended & high-fine members blocked",
            "No duplicate IDs or emails",
            "Validate BEFORE change → failed operation changes nothing"], width=6.6, size=18)
code(s, '''Legal status transitions:

AVAILABLE -> ON_LOAN     (check_out)
AVAILABLE -> WITHDRAWN   (withdraw)
ON_LOAN   -> AVAILABLE   (check_in)
ON_LOAN   -> LOST        (mark_lost)
LOST      -> AVAILABLE   (found)
WITHDRAWN -> (none, final)

Anything else -> IllegalStateError''', 7.3, 1.6, 5.6, 4.0, size=15)

# 15. Testing
s = slide("Milestone 5: Testing", 15)
rows = [("Test class", "Tests", "Checks"),
        ("TestEncapsulationAndValidation", "14", "invalid data, read-only properties, abstract classes"),
        ("TestInheritance", "4", "is-a, reuse of base validation, super()"),
        ("TestPolymorphism", "6", "different periods/fines, staff 2×, new EBook class"),
        ("TestDataIntegrity", "26", "states, limits, fines, discounts, lost items, payments"),
        ("TOTAL", "50", "python -m unittest discover -v  →  OK")]
tbl = s.shapes.add_table(len(rows), 3, Inches(0.6), Inches(1.5), Inches(12.1), Inches(3.6)).table
for i, w in enumerate((4.2, 1.2, 6.7)):
    tbl.columns[i].width = Inches(w)
for r, row in enumerate(rows):
    for c, val in enumerate(row):
        cell = tbl.cell(r, c); cell.text = val
        para = cell.text_frame.paragraphs[0]; para.font.size = Pt(17)
        para.font.bold = r in (0, len(rows) - 1)
        if r == 0:
            cell.fill.solid(); cell.fill.fore_color.rgb = NAVY
            para.font.color.rgb = RGBColor(255, 255, 255)
code(s, "Ran 50 tests in 0.002s\n\nOK", 0.6, 5.4, 4.5, 1.3, size=16)

# 16. Demo
s = slide("Live Demo  (python main.py)", 16)
code(s, '''[blocked] Book with empty title: InvalidDataError -> Title cannot be empty.
[blocked] Borrow an item already on loan: IllegalStateError -> not available (ON_LOAN)
Grace returned the DVD 5 days late. Fine charged: UGX 5,000
[blocked] Return the same loan twice: IllegalStateError -> Loan L0002 is already RETURNED.
Dr. Ruth returned 'Clean Code' 4 days late. Fine (50% staff discount): UGX 1,000
[blocked] Overpay the fine: PaymentError -> balance is UGX 5,000 but 999,999 offered
[blocked] Student borrowing a 4th item: LimitExceededError -> limit of 3 items reached
[blocked] Withdraw a book on loan: IllegalStateError -> cannot go ON_LOAN to WITHDRAWN''',
     0.5, 1.5, 12.3, 4.2, size=15)
bullets(s, ["Demo sections: setup → validation → inheritance → polymorphism → extension → integrity → reports"],
        top=6.0, height=0.8, size=18)

# 17. Conclusion
s = slide("Conclusion", 17)
bullets(s, ["Encapsulation – private data + properties keep every object valid",
            "Abstraction – ABCs and a simple Library interface hide the details",
            "Inheritance – 2 natural hierarchies remove duplicate code",
            "Polymorphism – new item/member types added without changing existing code",
            "Data integrity – 50 passing tests",
            "Future work: database storage (SQLite), GUI, reservations"])

# 18. Questions
s = prs.slides.add_slide(BLANK)
bg = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, prs.slide_width, prs.slide_height)
bg.fill.solid(); bg.fill.fore_color.rgb = NAVY; bg.line.fill.background()
tb = s.shapes.add_textbox(Inches(0), Inches(2.8), prs.slide_width, Inches(2))
tf = tb.text_frame
p = tf.paragraphs[0]; p.text = "Thank you!  Questions?"
p.font.size = Pt(48); p.font.bold = True; p.font.color.rgb = RGBColor(255, 255, 255)
from pptx.enum.text import PP_ALIGN
p.alignment = PP_ALIGN.CENTER

prs.save("presentation/OOP_Project_Presentation.pptx")
print("saved", len(prs.slides), "slides")
