# UCU Library Management System – CSC2105 OOP Project

This is an object-oriented library management system written in **Java**. It is my project for CSC2105 Object Oriented Programming at Uganda Christian University (Advent 2026).

## Compile and run
```bash
javac -d out src/ucu/library/*.java test/ucu/library/*.java
java -cp out ucu.library.Main          # demonstration (used in the presentation)
java -cp out ucu.library.LibraryTest   # 50 tests
```
You need JDK 11 or newer. The project uses no external libraries.

## Contents
| Path | What it is |
|---|---|
| `src/ucu/library/` | Source code: `LibraryItem` → `Book`/`Magazine`/`DVD`, `Member` → `Student`/`Staff`, `Loan`, `Library`, the enums and the custom exceptions |
| `src/ucu/library/Main.java` | Demo program that walks through every milestone |
| `test/ucu/library/LibraryTest.java` | 50 tests, grouped by milestone |
| `docs/Project_Documentation.docx`, `docs/DOCUMENTATION.md` | Full project documentation covering Milestones 1–5 |
| `docs/uml_class_diagram.png`, `docs/class_diagram_simple.png` | Detailed UML class diagram and overview class diagram (the `.mmd` files are the Mermaid sources) |
| `presentation/OOP_Project_Presentation.pptx` / `.pdf` | Presentation slides |

## Milestones at a glance
1. **Design and UML.** The design has 9 main classes and 2 enums. It uses inheritance, aggregation, composition and association, all with multiplicities.
2. **Encapsulation and abstraction.** All fields are private. Some fields have no setter, and the setters that exist validate their input. Package-private methods can only be called by the `Library`. `LibraryItem` and `Member` are abstract classes.
3. **Inheritance.** There are two hierarchies. The shared logic is written once in the base classes. The documentation discusses the fragile-base-class risk and how the design avoids it.
4. **Polymorphism.** Each class overrides `calculateFine()`, `getLoanPeriodDays()`, `describe()` and `introduce()` in its own way. A new `EBook` class can be added without changing the `Library` class.
5. **Integrity and testing.** The system blocks overpayment, negative or zero payments, illegal status transitions, double returns, return dates before the borrow date, going over the borrowing limit and duplicate records. All 50 tests pass.
