---
title: "UCU Library Management System"
subtitle: "CSC2105 Object Oriented Programming – Project Documentation (Advent 2026)"
author: "Name: ____________________   Reg. No: ____________________   Program: ________"
---

# 1. Introduction

## 1.1 Chosen Topic
For this project I chose a **Library Management System** for the Uganda Christian University (UCU) library. A library is a good real-world information system to model with OOP. It has clear *things* (books, magazines, DVDs, students, staff, loans) that each have their own data and behaviour. It also has strict rules: you cannot borrow a book that is already out, and you cannot pay more than you owe.

## 1.2 Problem Statement
Many small libraries still track borrowing in a book or a spreadsheet. This leads to lost items, wrong fines and students borrowing more than they are allowed. The system lets the librarian:

* Register library items (books, magazines, DVDs) and members (students, staff).
* Lend items to members and receive them back.
* Automatically calculate the due date and late-return fines.
* Record fine payments and report lost items.
* Produce inventory, member and overdue reports.

## 1.3 Assumptions
1. The librarian uses the system at the desk. There is no login screen or GUI; it is a console application.
2. Currency is Uganda Shillings (UGX). Fines are whole numbers stored as `long`.
3. Each physical copy has its own item ID, so two copies of a book are two items.
4. Loan periods and fines:
   * **Book:** 14 days, UGX 500 per day late.
   * **Magazine:** 7 days, UGX 300 per day late.
   * **DVD:** 3 days, UGX 1,000 per day late.
5. A fine is capped at 10 × (daily rate × loan period) so it cannot grow forever. A lost item is charged this maximum fine.
6. **Students** may hold at most 3 items. **Staff** may hold 10 items, get double the loan period and get a 50% discount on fines.
7. A member who owes more than UGX 5,000, or who is suspended, cannot borrow.
8. Students must belong to one of the programs BSIT, BSCS, BSDS or BSECE, and be in year 1–5.
9. Data is kept in memory (no database). Saving data permanently is outside the scope of this OOP project.

## 1.4 Tools
* Language: **Java** (JDK 11 or newer; tested on JDK 21)
* Libraries: only the Java standard library (`java.time`, `java.util`)
* UML: Mermaid class diagrams

## 1.5 Project Structure
```
OOP-project-work-/
├── src/ucu/library/
│   ├── LibraryItem.java      # abstract base class
│   ├── Book.java, Magazine.java, DVD.java
│   ├── Member.java           # abstract base class
│   ├── Student.java, Staff.java
│   ├── Loan.java             # association class
│   ├── Library.java          # main controller
│   ├── ItemStatus.java, LoanStatus.java   # enums
│   ├── Validator.java        # shared validation helper
│   ├── LibraryException.java + 5 subclasses
│   └── Main.java             # demo used in the presentation
├── test/ucu/library/LibraryTest.java      # 50 tests
├── docs/                     # this documentation + UML diagrams
└── presentation/             # presentation slides
```

**How to compile and run**
```
javac -d out src/ucu/library/*.java test/ucu/library/*.java
java -cp out ucu.library.Main          # runs the demonstration
java -cp out ucu.library.LibraryTest   # runs all the tests
```

# 2. Milestone One – Object-Oriented Design & UML Modelling

## 2.1 Identified Classes

| Class | Type | Responsibility |
|---|---|---|
| `Library` | Concrete | Central controller. Keeps items, members and loans; performs borrowing, returning, payments and reports. |
| `LibraryItem` | **Abstract** | Common data and behaviour of everything the library lends (ID, title, year, status, fine calculation, state changes). |
| `Book` | extends LibraryItem | Adds author, ISBN, pages. 14-day loan, UGX 500/day. |
| `Magazine` | extends LibraryItem | Adds issue number, publisher. 7-day loan, UGX 300/day. |
| `DVD` | extends LibraryItem | Adds duration, director. 3-day loan, UGX 1,000/day. |
| `Member` | **Abstract** | Common data and behaviour of a library user (ID, name, email, fine balance, loans, payment). |
| `Student` | extends Member | Adds reg. number, program, year of study. Max 3 items. |
| `Staff` | extends Member | Adds staff number, department. Max 10 items, 2× loan period, 50% fine discount. |
| `Loan` | Association class | Links ONE member to ONE item; stores borrow date, due date, return date, fine and status. |
| `ItemStatus`, `LoanStatus` | Enums | Possible states. `ItemStatus.canChangeTo()` holds the legal transitions. |
| `LibraryException` (+ 5 subclasses) | Exceptions | Explain exactly why an operation failed. |

## 2.2 Attributes and Methods (summary)

**LibraryItem**
* Attributes: `itemId`, `title`, `year`, `status`.
* Methods:
  * `checkOut()`, `checkIn()`, `markLost()`, `withdraw()` and the private helper `changeStatus()`.
  * `calculateFine(daysLate)` and `describe()`.
  * Abstract: `getLoanPeriodDays()`, `getDailyFineRate()`, `getItemType()`.

**Member**
* Attributes: `memberId`, `name`, `email`, `fineBalance`, `active`, `loans`.
* Methods:
  * `canBorrow()`, `payFine(amount)`, `suspend()`, `reactivate()`, `introduce()`, `getFineDiscount()`.
  * Package-private: `addFine()`, `addLoan()`.
  * Abstract: `getMaxItems()`, `getLoanPeriodMultiplier()`, `getMemberType()`.

**Loan**
* Attributes: `loanId`, `member`, `item`, `borrowDate`, `dueDate`, `returnDate`, `fineCharged`, `status`.
* Methods: `daysOverdue(date)`, `isOverdue(date)`, `close(returnDate)`, `markLost(date)`.

**Library**
* Attributes: `name`, `items`, `members`, `loans`, `loanCounter`.
* Methods:
  * Registration: `addItem()`, `registerMember()`.
  * Look-ups: `getItem()`, `getMember()`, `getLoan()`, `search()`.
  * Operations: `borrowItem()`, `returnItem()`, `reportLost()`, `payFine()`.
  * Reports: `getOverdueLoans()`, `inventoryReport()`, `memberReport()`, `getTotalFinesOutstanding()`.

## 2.3 Class Diagram (overview)
This simple diagram shows only the classes and how they are related.

![Class diagram – overview](class_diagram_simple.png){width=100%}

## 2.4 UML Class Diagram (detailed)
Notation:
* `-` private, `+` public, `~` package-private.
* *Italic* means an abstract method.
* `<<abstract>>` marks an abstract class and `<<enumeration>>` marks an enum.

![UML class diagram](uml_class_diagram.png){width=75%}

## 2.5 Relationship Types Used

| Relationship | Where | UML symbol | Multiplicity | Explanation |
|---|---|---|---|---|
| **Inheritance / Generalisation** ("is-a") | Book, Magazine, DVD → LibraryItem; Student, Staff → Member | hollow triangle | – | A Book *is a* LibraryItem (`extends`). Subclasses reuse the parent's fields and methods and add their own. |
| **Aggregation** ("has-a", weak) | Library ◇— LibraryItem, Library ◇— Member | hollow diamond | 1 to 0..* | The library holds items and members, but they can exist on their own (a `Book` object is created before it is added to the library). |
| **Composition** ("owns", strong) | Library ◆— Loan | filled diamond | 1 to 0..* | A Loan can only be created by the Library: the `Loan` constructor is package-private and is called inside `borrowItem()`. The loan only makes sense inside that library. |
| **Association** ("uses") | Member → Loan, Loan → LibraryItem | plain arrow | Member 1 — 0..* Loan; Loan 0..* — 1 Item | A member can have many loans over time; each loan is for exactly one item. `Loan` is effectively an association class between Member and LibraryItem. |
| **Dependency** | LibraryItem ..> ItemStatus | dashed arrow | – | LibraryItem uses the enum to check legal transitions. |

# 3. Milestone Two – Encapsulation and Abstraction

## 3.1 Encapsulation
* All fields are **`private`**, e.g. `private long fineBalance;`.
* Access is through **getters and setters**:
  * Some fields have **no setter**: `itemId`, `status`, `memberId`, `fineBalance` and all the `Loan` fields. Many are also `final`.
  * Some setters **validate** before saving: `setTitle()`, `setYear()`, `setName()`, `setEmail()`.
* The fine balance can only change through `addFine()` (package-private, used only by the Library) and `payFine()` (which validates).
* The item status can only change through the **private** method `changeStatus()`, which asks `ItemStatus.canChangeTo()` whether the move is legal.
* `getLoans()` returns `Collections.unmodifiableList(loans)`, so outside code cannot secretly add or delete loans.
* **Package-private** access (no modifier) is used for methods that only the `Library` may call, such as `Member.addFine()`, `Member.addLoan()`, `Loan.close()` and the `Loan` constructor.

```java
public abstract class Member {
    private final String memberId;
    private String name;
    private String email;
    private long fineBalance;           // private: no setter

    public long getFineBalance() {      // read-only
        return fineBalance;
    }

    public void setEmail(String email) {
        String value = Validator.requireText(email, "Email");
        if (!value.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+")) {
            throw new InvalidDataException("'" + value + "' is not a valid email address.");
        }
        this.email = value.toLowerCase();
    }
    ...
}
```
Because `fineBalance` has no setter, code like `grace.setFineBalance(0)` **does not even compile**.

## 3.2 Validation Rules Implemented

| Data | Rule | Exception |
|---|---|---|
| Any ID, title, name, author, publisher … | Cannot be null, empty or only spaces | `InvalidDataException` |
| Year | Positive, not in the future | `InvalidDataException` |
| Pages, issue number, duration | Positive whole number | `InvalidDataException` |
| ISBN | 10 or 13 digits (dashes allowed) | `InvalidDataException` |
| Member name | Not empty, no digits | `InvalidDataException` |
| Email | Must look like `x@y.z`; unique in the library | `InvalidDataException` |
| Program / year of study | One of BSIT, BSCS, BSDS, BSECE / 1–5 | `InvalidDataException` |
| Item / member IDs | Unique in the library | `InvalidDataException` |
| Fine payment | > 0, ≤ balance, balance must be > 0 | `PaymentException` |
| Dates | Return date cannot be before borrow date | `InvalidDataException` |

All the exceptions extend `LibraryException`, which extends `RuntimeException`.

## 3.3 Abstraction
* `LibraryItem` and `Member` are **`abstract` classes** with **`abstract` methods**. They cannot be instantiated with `new`. They only describe *what* every item or member must be able to do.
* The `Library` gives the user a **clean public interface**: `borrowItem(memberId, itemId)`, `returnItem(loanId)`, `payFine(memberId, amount)`. The user does not need to know how any of the following work, because those details are hidden inside the classes:
  * how due dates are calculated;
  * how the status is changed;
  * how discounts are applied;
  * how loan IDs are generated.

```java
Loan loan = library.borrowItem("S001", "B001");   // that's all the user needs
long fine = library.returnItem(loan.getLoanId());
```

# 4. Milestone Three – Inheritance and Code Reusability

## 4.1 Hierarchies
```
            LibraryItem (abstract)                 Member (abstract)
           /        |          \                    /          \
        Book     Magazine      DVD              Student        Staff
```
Both hierarchies are natural to the domain. A book, a magazine and a DVD all *are* library items. A student and a staff member both *are* library members.

## 4.2 How Inheritance Promotes Reuse
The following code is written **once** in a base class and reused by every subclass:

| Written once in … | Reused by | What is reused |
|---|---|---|
| `LibraryItem` constructor | Book, Magazine, DVD | ID/title/year validation and initial status |
| `changeStatus`, `checkOut`, `checkIn`, `markLost`, `withdraw` | all items | the full state-machine logic |
| `LibraryItem.calculateFine` | all items | fine formula and the cap |
| `LibraryItem.describe` | all items (extended with `super.describe()`) | common description text |
| `Member` constructor, `setName`/`setEmail` | Student, Staff | validation of name and email |
| `Member.payFine`, `canBorrow`, `suspend`, `reactivate` | Student, Staff | all payment and borrowing rules |

Each subclass is short, because it only contains what is *different* about it. For example, this is the whole `DVD` class:

```java
public class DVD extends LibraryItem {
    private final int durationMinutes;
    private final String director;

    public DVD(String itemId, String title, int year, int durationMinutes, String director) {
        super(itemId, title, year);                    // reuse parent constructor
        this.durationMinutes = Validator.requirePositive(durationMinutes, "Duration");
        this.director = Validator.requireText(director, "Director");
    }

    @Override public int getLoanPeriodDays() { return 3; }
    @Override public int getDailyFineRate()  { return 1000; }
    @Override public String getItemType()    { return "DVD"; }
}
```
Without inheritance, the validation, status and fine logic would have to be copied into every item class. A bug fix would then have to be made in three places.

## 4.3 Design Risk of Inheritance and How I Avoided It

**Risk: the "fragile base class" problem and misuse of inheritance.**
Three things can go wrong:
* If subclasses can freely change inherited data, a change in the base class can silently break them.
* Subclasses can break the base-class rules. For example, a subclass could set `status = ON_LOAN` twice.
* Inheritance can be used where the relationship is not really "is-a", for example a subclass that cannot do what the parent promises. This breaks the Liskov Substitution Principle.

**How I avoided it:**

1. **Private fields in the base class.** `status`, `fineBalance` and the other fields are `private`, not `protected`. Subclasses *cannot* change them directly. They must go through `checkOut()` or `payFine()`, which always enforce the rules. `changeStatus()` itself is `private`.
2. **Abstract methods as the only extension points.** Subclasses override small, well-defined methods such as `getLoanPeriodDays()` and `getMaxItems()`. The important algorithms (`calculateFine`, `canBorrow`) stay in the base class (the Template Method idea), so subclasses cannot break them. They could also be declared `final` if needed.
3. **Shallow hierarchies.** Each hierarchy is only one level deep. Deep chains are hard to understand and change.
4. **Composition instead of inheritance for "has-a".** A Member *has* Loans, and the Library *has* Items and Members, so I used fields (aggregation/composition), not `extends`. `Loan` does not extend Member or LibraryItem.
5. **Liskov substitution.** Every subclass can be used wherever its parent is expected. I did *not* create a "ReferenceBook extends Book" that throws an error when borrowed, because that would break code that expects every item to be borrowable.
6. **`@Override` annotations.** The compiler checks that every overriding method really overrides a parent method.
7. **Tests.** The tests check that subclasses still obey the base-class rules.

# 5. Milestone Four – Polymorphism and Flexible Behaviour

## 5.1 Where Polymorphism is Used

| Common method | Implemented differently by | Used by |
|---|---|---|
| `getLoanPeriodDays()` | Book (14), Magazine (7), DVD (3) | `Loan` constructor to compute the due date |
| `getDailyFineRate()` | Book (500), Magazine (300), DVD (1000) | `calculateFine()` |
| `calculateFine(days)` | same code, different result per subclass | `Loan.close()` |
| `describe()` / `toString()` | each item adds its own details | `Library.inventoryReport()` |
| `getMaxItems()`, `getLoanPeriodMultiplier()`, `getFineDiscount()` | Student vs Staff | `canBorrow()`, `Loan`, `addFine()` |
| `introduce()` | Student shows program/year, Staff shows department | `Library.memberReport()` |

This is **runtime polymorphism (method overriding)**. The JVM picks the right method based on the real object type at run time. The project also uses **compile-time polymorphism (method overloading)**: `borrowItem(memberId, itemId)` and `borrowItem(memberId, itemId, date)`.

## 5.2 Sample Code
The `Library` treats all items the same way. There is **no** `if (item instanceof Book) … else if (item instanceof DVD) …` anywhere:

```java
for (LibraryItem item : library.getItems()) {
    System.out.println(item.describe() + " -> fine for 5 days late: " + item.calculateFine(5));
}
```
Output:
```
[Book] B001: 'Java: How to Program' (2017) - AVAILABLE by Paul Deitel -> 2500
[Magazine] M001: 'PC Magazine' (2025) - AVAILABLE, issue #112 -> 1500
[DVD] D001: 'The Social Network' (2010) - AVAILABLE, 120 min -> 5000
```

The due date is calculated from **two** polymorphic calls, one on the item and one on the member:
```java
int days = item.getLoanPeriodDays() * member.getLoanPeriodMultiplier();
```
So a Student borrowing a Book gets 14 days, while Staff get 28 days, from the same line of code.

## 5.3 How Polymorphism Makes the System Easy to Extend
To add a completely new item type such as an E-Book, I only write one new class. **Nothing** in `Library`, `Loan` or `Member` changes:

```java
class EBook extends LibraryItem {
    EBook(String id, String title, int year) { super(id, title, year); }
    @Override public int getLoanPeriodDays() { return 21; }
    @Override public int getDailyFineRate()  { return 100; }
    @Override public String getItemType()    { return "E-Book"; }
}

library.addItem(new EBook("E001", "Head First Java (PDF)", 2022));
Loan loan = library.borrowItem("S002", "E001");      // works immediately
```
This is shown in two places:
* section 5 of `Main.java`;
* the test "new EBook subclass works without changing Library".

The same applies to members: for example, a `Visitor` class whose `getMaxItems()` returns 1. This follows the **Open/Closed Principle**: open for extension, closed for modification.

# 6. Milestone Five – Testing and Data Integrity

## 6.1 Data Integrity Rules

| Rule | Where enforced |
|---|---|
| No negative fine balance; no overpayment; no zero/negative payment | `Member.payFine()` |
| Fines never negative and capped | `LibraryItem.calculateFine()`, `Member.addFine()` |
| Item cannot be borrowed if not AVAILABLE | `Library.borrowItem()` + `changeStatus()` |
| Illegal status transitions blocked (e.g. AVAILABLE → AVAILABLE, ON_LOAN → WITHDRAWN, WITHDRAWN → anything) | `ItemStatus.canChangeTo()` / `LibraryItem.changeStatus()` |
| Loan cannot be returned / reported lost twice | `Loan.close()`, `Loan.markLost()` |
| Return date cannot be before the borrow date | `Loan.close()` |
| Borrowing limit per member type; suspended members and members owing > UGX 5,000 blocked | `Member.reasonCannotBorrow()` |
| No duplicate item IDs, member IDs or emails | `Library.addItem()`, `Library.registerMember()` |
| Validation happens **before** any change, so a failed operation leaves the objects unchanged | all methods |

**Legal item status transitions:**

| From | To | Method |
|---|---|---|
| AVAILABLE | ON_LOAN | `checkOut()` |
| AVAILABLE | WITHDRAWN | `withdraw()` |
| ON_LOAN | AVAILABLE | `checkIn()` |
| ON_LOAN | LOST | `markLost()` |
| LOST | AVAILABLE | `checkIn()` (item found) |
| WITHDRAWN | – | final state |

Any other transition throws `InvalidStateException`.

## 6.2 Testing
I wrote **50 automated tests** in `test/ucu/library/LibraryTest.java`. They use a small home-made test helper (`test()`, `assertEquals()`, `assertThrows()`) so they run with plain Java and need no external JAR. They are grouped by milestone:

| Test group | No. of tests | What it checks |
|---|---|---|
| Milestone 2 – Encapsulation and Validation | 14 | invalid data rejected, setters keep old value on error, loans list cannot be modified, classes are abstract |
| Milestone 3 – Inheritance | 4 | subclasses are instances of the base class, reuse of base validation, `super.describe()` |
| Milestone 4 – Polymorphism | 6 | different loan periods and fines from the same method, staff get double the period, a new EBook class works with no changes |
| Milestone 5 – Data Integrity | 26 | duplicates, unknown IDs, borrow/return states, limits, suspension, fines, discount, lost items, illegal transitions, all payment rules, overdue report |

Run with:
```
javac -d out src/ucu/library/*.java test/ucu/library/*.java
java -cp out ucu.library.LibraryTest
```
Result:
```
Ran 50 tests: 50 passed, 0 failed
OK
```

## 6.3 Sample Test Cases

| # | Test | Input | Expected | Result |
|---|---|---|---|---|
| 1 | Empty title | `new Book("B1", "  ", ...)` | `InvalidDataException` | Pass |
| 2 | Invalid email | `new Student(..., "not-an-email", ...)` | `InvalidDataException` | Pass |
| 3 | Modify loans list | `s.getLoans().clear()` | `UnsupportedOperationException` | Pass |
| 4 | Borrow item on loan | borrow B1 twice | `InvalidStateException` | Pass |
| 5 | 4th item for student | borrow B1,B2,B3 then B4 | `LimitExceededException` | Pass |
| 6 | Late book (3 days) | return 3 days after due | fine = 1,500 | Pass |
| 7 | Staff discount | staff 4 days late | fine = 1,000 (50% of 2,000) | Pass |
| 8 | Return twice | return same loan again | `InvalidStateException` | Pass |
| 9 | Return before borrow date | date − 1 day | `InvalidDataException`, nothing changed | Pass |
| 10 | Overpayment | owe 2,000, pay 2,001 | `PaymentException`, balance still 2,000 | Pass |
| 11 | Negative / zero payment | pay −100 or 0 | `PaymentException` | Pass |
| 12 | Withdraw item on loan | `withdraw()` while ON_LOAN | `InvalidStateException` | Pass |
| 13 | Lost DVD | report lost | fine = 30,000 (cap), item LOST | Pass |
| 14 | New EBook subclass | borrow & return 3 days late | due in 21 days, fine 300 | Pass |

## 6.4 Demonstration Output (extract from `java -cp out ucu.library.Main`)
```
[blocked] Book with empty title: InvalidDataException -> Title cannot be empty.
[blocked] Student with invalid email: InvalidDataException -> 'jane-at-ucu' is not a valid email address.
[blocked] Borrow an item already on loan: InvalidStateException -> 'Java: How to Program' is not available (ON_LOAN).
Grace returned the DVD 5 days late. Fine charged: UGX 5,000
[blocked] Return the same loan twice: InvalidStateException -> Loan L0002 is already RETURNED.
Dr. Ruth returned 'Clean Code' 4 days late. Fine (50% staff discount): UGX 1,000
[blocked] Overpay the fine: PaymentException -> Overpayment: balance is UGX 5,000 but UGX 999,999 was offered.
[blocked] Student borrowing a 4th item (limit 3): LimitExceededException -> Achieng Grace cannot borrow: limit of 3 items reached.
[blocked] Withdraw a book that is on loan: InvalidStateException -> 'Algorithms' cannot go from ON_LOAN to WITHDRAWN.
```

# 7. Conclusion
The UCU Library Management System shows the four pillars of OOP applied to a real problem:

* **Encapsulation:** private fields, getters/setters with validation and package-private access keep every object in a valid state.
* **Abstraction:** abstract classes and a simple `Library` interface hide the details.
* **Inheritance:** two natural hierarchies (`LibraryItem`, `Member`) remove duplicated code.
* **Polymorphism:** the library works with any item or member type through common methods, so new types can be added without changing existing code.

**Limitations and future work:**
* Data is only kept in memory. A database (MySQL/SQLite via JDBC) or a file could be added.
* There is no graphical user interface yet (JavaFX/Swing could be used).
* Reservations (holds) are not yet supported.

# 8. References
1. Oracle. *The Java Tutorials – Object-Oriented Programming Concepts*. https://docs.oracle.com/javase/tutorial/java/concepts/
2. Oracle. *Java SE API Documentation* (`java.time`, `java.util`). https://docs.oracle.com/en/java/javase/
3. Deitel, P. & Deitel, H. *Java: How to Program*, Pearson.
4. Lecture notes, CSC2105 Object Oriented Programming, Uganda Christian University.
