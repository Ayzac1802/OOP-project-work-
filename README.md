# UCU Library Management System – CSC2105 OOP Project

This is an object-oriented library management system written in Python 3. It is my project for CSC2105 Object Oriented Programming at Uganda Christian University (Advent 2026).

## Run it
```bash
python main.py                     # demonstration (used in the presentation)
python -m unittest discover -v     # 50 unit tests
```
You only need Python 3.8 or newer. The project uses no external libraries.

## Contents
| Path | What it is |
|---|---|
| `library_system/` | The source code: `LibraryItem` → `Book`/`Magazine`/`DVD`, `Member` → `Student`/`Staff`, `Loan`, `Library` and the custom exceptions |
| `tests/test_library.py` | 50 unit tests, grouped by milestone |
| `main.py` | Demo script that walks through every milestone |
| `docs/DOCUMENTATION.md`, `docs/Project_Documentation.docx` | Full project documentation covering Milestones 1–5 |
| `docs/uml_class_diagram.png`, `docs/class_diagram_simple.png` | Detailed UML class diagram and overview class diagram (sources are in `.mmd` Mermaid files) |
| `presentation/OOP_Project_Presentation.pptx` / `.pdf` | 18 presentation slides |
| `presentation/make_slides.py` | Script that regenerates the slides (needs `python-pptx`) |

## Milestones at a glance
1. **Design and UML.** 9 classes with inheritance (is-a), aggregation (Library◇Item, Library◇Member), composition (Library◆Loan) and association (Member→Loan→Item), all with multiplicities.
2. **Encapsulation and abstraction.** All attributes are private and accessed through properties. Some properties are read-only and some setters validate their input. `LibraryItem` and `Member` are abstract base classes.
3. **Inheritance.** There are two hierarchies. The shared validation, state machine and fine logic are written once in the base classes. The documentation discusses the fragile-base-class risk and how the design avoids it.
4. **Polymorphism.** Each class implements `calculate_fine()`, `loan_period_days()`, `describe()` and `introduce()` in its own way. A new `EBook` class can be added without changing the `Library` class.
5. **Integrity and testing.** The system blocks overpayment, negative or zero payments, illegal status transitions, double returns, return dates before the borrow date, going over the borrowing limit and duplicate records. 50 tests pass.
