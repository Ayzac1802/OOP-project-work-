# Bank Account Management System – CSC2105 OOP Project

This is a simple object-oriented banking system written in **Java**. It is my project for CSC2105 Object Oriented Programming at Uganda Christian University (Advent 2026).

## Compile and run
```bash
javac -d out src/*.java test/*.java
java -cp out Main        # demonstration
java -cp out BankTest    # 23 tests
```
You need JDK 11 or newer. The project uses no external libraries.

## Classes
| File | Purpose |
|---|---|
| `src/Account.java` | Parent class: account number, owner, balance; deposit, withdraw, close |
| `src/SavingsAccount.java` | Child class: minimum balance UGX 10,000, 1% monthly interest |
| `src/CurrentAccount.java` | Child class: no minimum, UGX 2,000 monthly fee |
| `src/Customer.java` | A bank customer with validated name and phone |
| `src/Bank.java` | Holds the accounts; transfer, month-end, report |
| `src/Main.java` | Demonstration program |
| `test/BankTest.java` | Tests |
| `docs/` | UML class diagrams |
