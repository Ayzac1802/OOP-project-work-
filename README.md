# Bank Account Management System – CSC2105 OOP Project

This is a simple object-oriented banking system written in **Java**. It is my project for CSC2105 Object Oriented Programming at Uganda Christian University (Advent 2026).

## Compile and run
```bash
javac -d out src/bank/*.java test/bank/*.java
java -cp out bank.Main        # demonstration
java -cp out bank.BankTest    # 31 tests
```
You need JDK 11 or newer. The project uses no external libraries.

## Contents
| Path | What it is |
|---|---|
| `src/bank/` | Source code: `Account` (abstract) → `SavingsAccount`, `CurrentAccount`; `Customer`, `Transaction`, `Bank`, the enums and the exceptions |
| `src/bank/Main.java` | Demo program |
| `test/bank/BankTest.java` | 31 tests, grouped by milestone |
| `docs/Project_Documentation.docx`, `docs/DOCUMENTATION.md` | Project documentation (Milestones 1–5) |
| `docs/uml_class_diagram.png`, `docs/class_diagram_simple.png` | UML class diagram and overview class diagram |
| `presentation/OOP_Project_Presentation.pptx` / `.pdf` | Presentation slides |
