---
title: "UCU Library Management System"
subtitle: "CSC2105 Object Oriented Programming – Project Documentation (Advent 2026)"
author: "Name: ____________________   Reg. No: ____________________   Program: ________"
---

# 1. Introduction

## 1.1 Chosen Topic
For this project I chose a **Library Management System** for the Uganda Christian University (UCU) library. A library is a good real-world information system to model with OOP because it has clear *things* (books, magazines, DVDs, students, staff, loans) that have their own data and behaviour, and it has strict rules (you cannot borrow a book that is already out, you cannot pay more than you owe, etc.).

## 1.2 Problem Statement
Many small libraries still track borrowing in a book or a spreadsheet. This leads to lost items, wrong fines and students borrowing more than they are allowed. The system lets the librarian:

* Register library items (books, magazines, DVDs) and members (students, staff).
* Lend items to members and receive them back.
* Automatically calculate the due date and late-return fines.
* Record fine payments and report lost items.
* Produce inventory, member and overdue reports.

## 1.3 Assumptions
1. The system is used by the librarian at the desk; there is no login/GUI (console application).
2. Currency is Uganda Shillings (UGX); fines are whole numbers.
3. Each physical copy has its own item ID (two copies of a book = two items).
4. Loan periods and fines: **Book** 14 days / UGX 500 per day, **Magazine** 7 days / UGX 300 per day, **DVD** 3 days / UGX 1,000 per day.
5. A fine is capped at 10 × (daily rate × loan period) so it cannot grow forever. A lost item is charged the maximum (capped) fine.
6. **Students** may hold at most 3 items. **Staff** may hold 10 items, get double the loan period and a 50% discount on fines.
7. A member who owes more than UGX 5,000, or who is suspended, cannot borrow.
8. Students must belong to one of the programs BSIT, BSCS, BSDS or BSECE, and be in year 1–5.
9. Data is kept in memory (no database) – persistence is outside the scope of this OOP project.

## 1.4 Tools
* Language: **Python 3** (tested on Python 3.13)
* Libraries: only the standard library (`abc`, `datetime`, `unittest`)
* UML: Mermaid class diagrams

## 1.5 Project Structure
```
OOP-project-work-/
├── library_system/
│   ├── __init__.py
│   ├── exceptions.py      # custom exception classes
│   ├── library_item.py    # LibraryItem (abstract), Book, Magazine, DVD
│   ├── member.py          # Member (abstract), Student, Staff
│   ├── loan.py            # Loan (association class)
│   └── library.py         # Library (main controller)
├── tests/test_library.py  # 50 unit tests
├── main.py                # demo script used in the presentation
├── docs/                  # this documentation + UML diagrams
└── presentation/          # presentation slides
```

**How to run**
```
python main.py                       # runs the demonstration
python -m unittest discover -v       # runs all the tests
```

# 2. Milestone One – Object-Oriented Design & UML Modelling

## 2.1 Identified Classes

| Class | Type | Responsibility |
|---|---|---|
| `Library` | Concrete | Central controller. Keeps items, members and loans; performs borrowing, returning, payments and reports. |
| `LibraryItem` | **Abstract** | Common data and behaviour of everything the library lends (ID, title, year, status, fine calculation, state changes). |
| `Book` | Subclass of LibraryItem | Adds author, ISBN, pages. 14-day loan, UGX 500/day. |
| `Magazine` | Subclass of LibraryItem | Adds issue number, publisher. 7-day loan, UGX 300/day. |
| `DVD` | Subclass of LibraryItem | Adds duration, director. 3-day loan, UGX 1,000/day. |
| `Member` | **Abstract** | Common data and behaviour of a library user (ID, name, email, fine balance, loans, payment). |
| `Student` | Subclass of Member | Adds reg. number, program, year of study. Max 3 items. |
| `Staff` | Subclass of Member | Adds staff number, department. Max 10 items, 2× loan period, 50% fine discount. |
| `Loan` | Association class | Links ONE member to ONE item; stores borrow date, due date, return date, fine and status. |
| `LibraryError` (+ 5 subclasses) | Exceptions | Explain exactly why an operation failed. |

## 2.2 Attributes and Methods (summary)

**LibraryItem** – attributes: `__item_id`, `__title`, `__year`, `__status`.
Methods: `check_out()`, `check_in()`, `mark_lost()`, `withdraw()`, `_change_status()`, `calculate_fine(days_late)`, `describe()`, and abstract `loan_period_days()`, `daily_fine_rate()`, `item_type()`.

**Member** – attributes: `__member_id`, `__name`, `__email`, `__fine_balance`, `__active`, `__loans`.
Methods: `can_borrow()`, `pay_fine(amount)`, `suspend()`, `reactivate()`, `introduce()`, `fine_discount()`, `_add_fine()`, `_add_loan()`, and abstract `max_items()`, `loan_period_multiplier()`, `member_type()`.

**Loan** – attributes: `__loan_id`, `__member`, `__item`, `__borrow_date`, `__due_date`, `__return_date`, `__fine_charged`, `__status`.
Methods: `days_overdue(date)`, `is_overdue(date)`, `close(return_date)`, `mark_lost(date)`.

**Library** – attributes: `__name`, `__items`, `__members`, `__loans`, `__loan_counter`.
Methods: `add_item()`, `register_member()`, `get_item()`, `get_member()`, `get_loan()`, `search()`, `borrow_item()`, `return_item()`, `report_lost()`, `pay_fine()`, `overdue_loans()`, `inventory_report()`, `member_report()`, `total_fines_outstanding()`.

## 2.3 Class Diagram (overview)
This simple diagram shows only the classes and how they are related.

![Class diagram – overview](class_diagram_simple.png){width=100%}

## 2.4 UML Class Diagram (detailed)
Notation: `-` private, `#` protected, `+` public, *italic* = abstract method, `<<abstract>>` = abstract class.

![UML class diagram](uml_class_diagram.png){width=75%}

## 2.5 Relationship Types Used

| Relationship | Where | UML symbol | Multiplicity | Explanation |
|---|---|---|---|---|
| **Inheritance / Generalisation** ("is-a") | Book, Magazine, DVD → LibraryItem; Student, Staff → Member | hollow triangle | – | A Book *is a* LibraryItem. Subclasses reuse the parent's attributes and methods and add their own. |
| **Aggregation** ("has-a", weak) | Library ◇— LibraryItem, Library ◇— Member | hollow diamond | 1 to 0..* | The library holds items and members, but they can exist on their own (a Book object can be created before it is added to the library). |
| **Composition** ("owns", strong) | Library ◆— Loan | filled diamond | 1 to 0..* | A Loan is created *by* the Library inside `borrow_item()` and only makes sense inside that library. If the library is removed, its loan records go too. |
| **Association** ("uses") | Member → Loan, Loan → LibraryItem | plain arrow | Member 1 — 0..* Loan; Loan 0..* — 1 Item | A member can have many loans over time; each loan is for exactly one item. `Loan` is effectively an association class between Member and LibraryItem. |

# 3. Milestone Two – Encapsulation and Abstraction

## 3.1 Encapsulation
* All attributes are **private** (double underscore, e.g. `self.__fine_balance`). Python name-mangles them, so `member.__fine_balance` from outside does not work.
* Access is through **properties**. Some are **read-only** (no setter): `item_id`, `status`, `member_id`, `fine_balance`, all `Loan` fields. Some have **validating setters**: `title`, `year`, `name`, `email`.
* The fine balance can only change through `_add_fine()` (used by the Library) and `pay_fine()` (which validates).
* The item status can only change through `_change_status()`, which checks a table of legal transitions.
* `member.loans` returns a **copy** of the list, so outside code cannot secretly add or delete loans.
* "Protected" helpers start with one underscore (`_validate_text`, `_add_loan`) – meant for the class, its subclasses and the Library only.

```python
class Member(ABC):
    def __init__(self, member_id, name, email):
        self.__member_id = self._validate_text(member_id, "Member ID")
        self.name = name            # goes through the validating setter
        self.email = email
        self.__fine_balance = 0     # private
        ...

    @property
    def fine_balance(self):          # read-only: no setter
        return self.__fine_balance

    @property
    def email(self):
        return self.__email

    @email.setter
    def email(self, value):
        value = self._validate_text(value, "Email")
        if "@" not in value or "." not in value.split("@")[-1]:
            raise InvalidDataError(f"'{value}' is not a valid email address.")
        self.__email = value.lower()
```

## 3.2 Validation Rules Implemented

| Data | Rule | Exception |
|---|---|---|
| Any ID, title, name, author, publisher … | Cannot be empty or only spaces | `InvalidDataError` |
| Year | Positive whole number, not in the future | `InvalidDataError` |
| Pages, issue number, duration | Positive whole number | `InvalidDataError` |
| ISBN | 10 or 13 digits (dashes allowed) | `InvalidDataError` |
| Member name | Not empty, no digits | `InvalidDataError` |
| Email | Must contain `@` and a domain with `.`; unique in library | `InvalidDataError` |
| Program / year of study | One of BSIT, BSCS, BSDS, BSECE / 1–5 | `InvalidDataError` |
| Item / member IDs | Unique in the library | `InvalidDataError` |
| Fine payment | Number, > 0, ≤ balance, balance must be > 0 | `PaymentError` |
| Dates | Return date cannot be before borrow date | `InvalidDataError` |

## 3.3 Abstraction
* `LibraryItem` and `Member` are **abstract base classes** (`ABC` + `@abstractmethod`). They cannot be instantiated – they only describe *what* every item/member must be able to do.
* The `Library` gives the user a **clean public interface**: `borrow_item(member_id, item_id)`, `return_item(loan_id)`, `pay_fine(member_id, amount)`. The user does not need to know how due dates are calculated, how the status is changed, how discounts are applied or how loan IDs are generated – those details are hidden inside the classes.

```python
loan = library.borrow_item("S001", "B001")   # that's all the user needs
fine = library.return_item(loan.loan_id)
```

# 4. Milestone Three – Inheritance and Code Reusability

## 4.1 Hierarchies
```
            LibraryItem (abstract)                 Member (abstract)
           /        |          \                    /          \
        Book     Magazine      DVD              Student        Staff
```
Both hierarchies are natural to the domain: a book, a magazine and a DVD all *are* library items; a student and a staff member both *are* library members.

## 4.2 How Inheritance Promotes Reuse
Code written **once** in the base class and reused by every subclass:

| Written once in … | Reused by | What is reused |
|---|---|---|
| `LibraryItem.__init__` | Book, Magazine, DVD | ID/title/year validation and initial status |
| `LibraryItem._change_status`, `check_out`, `check_in`, `mark_lost`, `withdraw` | all items | the full state-machine logic |
| `LibraryItem.calculate_fine` | all items | fine formula and the cap |
| `LibraryItem.describe` | all items (extended with `super()`) | common description text |
| `Member.__init__`, `name`/`email` setters | Student, Staff | validation of name and email |
| `Member.pay_fine`, `can_borrow`, `suspend`, `reactivate` | Student, Staff | all payment and borrowing rules |

Each subclass is short – it only contains what is *different* about it. For example, the whole `DVD` class is mainly:

```python
class DVD(LibraryItem):
    def __init__(self, item_id, title, year, duration_minutes, director):
        super().__init__(item_id, title, year)          # reuse parent constructor
        self.__duration_minutes = self._validate_positive_int(duration_minutes, "Duration")
        self.__director = self._validate_text(director, "Director")

    def loan_period_days(self): return 3
    def daily_fine_rate(self):  return 1000
    def item_type(self):        return "DVD"
```
Without inheritance, the 60+ lines of validation, status and fine logic would have to be copied into every item class, and a bug fix would have to be made in three places.

## 4.3 Design Risk of Inheritance and How I Avoided It

**Risk: the "fragile base class" / misuse of inheritance.**
If subclasses are allowed to freely change inherited internal data, or if inheritance is used where the relationship is not really "is-a", a change in the base class can silently break subclasses, and subclasses can break the rules of the base class (e.g. a subclass setting `status = "ON_LOAN"` twice, or a subclass that cannot do what the parent promises – breaking the Liskov Substitution Principle).

**How I avoided it:**

1. **Private state in the base class.** `__status`, `__fine_balance` etc. are private, so subclasses *cannot* change them directly – they must go through `_change_status()` / `pay_fine()`, which always enforce the rules.
2. **Abstract methods as the only "extension points".** Subclasses override small, well-defined methods (`loan_period_days`, `daily_fine_rate`, `max_items`, …). The important algorithms (`calculate_fine`, `can_borrow`) stay in the base class (Template Method idea) so subclasses cannot break them.
3. **Shallow hierarchies (only one level deep).** Deep chains are hard to understand and change.
4. **Composition instead of inheritance where it is "has-a".** A Member *has* Loans, and the Library *has* Items and Members – so I used aggregation/composition, not inheritance. `Loan` does not inherit from Member or LibraryItem.
5. **Every subclass can be used wherever its parent is expected** (Liskov). For example, I did *not* create a "ReferenceBook" subclass of Book that throws an error when borrowed, because that would break code that expects every item to be borrowable.
6. **Unit tests** check that subclasses still obey the base-class rules.

# 5. Milestone Four – Polymorphism and Flexible Behaviour

## 5.1 Where Polymorphism is Used

| Common method | Implemented differently by | Used by |
|---|---|---|
| `loan_period_days()` | Book (14), Magazine (7), DVD (3) | `Loan.__init__` to compute the due date |
| `daily_fine_rate()` | Book (500), Magazine (300), DVD (1000) | `calculate_fine()` |
| `calculate_fine(days)` | same code, different result per subclass | `Loan.close()`, `Loan.mark_lost()` |
| `describe()` / `__str__` | each item adds its own details | `Library.inventory_report()` |
| `max_items()`, `loan_period_multiplier()`, `fine_discount()` | Student vs Staff | `can_borrow()`, `Loan`, `_add_fine()` |
| `introduce()` | Student shows program/year, Staff shows department | `Library.member_report()` |

## 5.2 Sample Code
The `Library` treats all items the same way – there is **no** `if type == "Book" … elif type == "DVD"` anywhere:

```python
for item in library.items:
    print(item.describe(), "-> fine for 5 days late:", item.calculate_fine(5))
```
Output:
```
[Book] B001: 'Python Crash Course' (2019) - AVAILABLE by Eric Matthes -> 2500
[Magazine] M001: 'PC Magazine' (2025) - AVAILABLE, issue #112 -> 1500
[DVD] D001: 'The Social Network' (2010) - AVAILABLE, 120 min -> 5000
```

The due date is calculated from **two** polymorphic calls (item + member):
```python
days = item.loan_period_days() * member.loan_period_multiplier()
```
So a Student borrowing a Book gets 14 days, but Staff get 28 days – with the same line of code.

## 5.3 How Polymorphism Makes the System Easy to Extend
To add a completely new item type (e.g. an E-Book), I only write one new class. **Nothing** in `Library`, `Loan` or `Member` changes:

```python
class EBook(LibraryItem):
    def loan_period_days(self): return 21
    def daily_fine_rate(self):  return 100
    def item_type(self):        return "E-Book"

library.add_item(EBook("E001", "Fluent Python (PDF)", 2022))
loan = library.borrow_item("S002", "E001")      # works immediately
```
This is demonstrated in `main.py` (section 5) and tested in `test_new_subclass_works_without_changing_library`. The same applies to members, e.g. adding a `Visitor` class with `max_items()` returning 1. This follows the **Open/Closed Principle**: open for extension, closed for modification.

# 6. Milestone Five – Testing and Data Integrity

## 6.1 Data Integrity Rules

| Rule | Where enforced |
|---|---|
| No negative fine balance; no overpayment; no zero/negative/non-numeric payment | `Member.pay_fine()` |
| Fines never negative and capped | `LibraryItem.calculate_fine()`, `Member._add_fine()` |
| Item cannot be borrowed if not AVAILABLE | `Library.borrow_item()` + `_change_status()` |
| Illegal status transitions blocked (e.g. AVAILABLE → AVAILABLE, ON_LOAN → WITHDRAWN, WITHDRAWN → anything) | `LibraryItem._change_status()` with transition table |
| Loan cannot be returned / reported lost twice | `Loan.close()`, `Loan.mark_lost()` |
| Return date cannot be before the borrow date | `Loan.close()` |
| Borrowing limit per member type; suspended members and members owing > UGX 5,000 blocked | `Member.can_borrow()` |
| No duplicate item IDs, member IDs or emails | `Library.add_item()`, `Library.register_member()` |
| Validation happens **before** any change, so a failed operation leaves the objects unchanged | all methods |

**Item state diagram:**
```
   AVAILABLE ──check_out──► ON_LOAN ──mark_lost──► LOST
      ▲  │                     │                   │
      │  └──withdraw──► WITHDRAWN (final)          │
      └────────check_in────────┘◄──── found ───────┘
```

## 6.2 Testing
Testing was done with Python's built-in `unittest` framework. There are **50 automated tests** in `tests/test_library.py`, grouped by milestone:

| Test class | No. of tests | What it checks |
|---|---|---|
| `TestEncapsulationAndValidation` | 14 | invalid data rejected, read-only properties, abstract classes cannot be created, loans list is a copy |
| `TestInheritance` | 4 | subclasses are instances of base class, reuse of base validation, `super().describe()` |
| `TestPolymorphism` | 6 | different loan periods/fines from the same method, staff double period, new EBook subclass works with no changes |
| `TestDataIntegrity` | 26 | duplicates, unknown IDs, borrow/return states, limits, suspension, fines, discount, lost items, illegal transitions, all payment rules, overdue report |

Run with:
```
python -m unittest discover -v
```
Result:
```
Ran 50 tests in 0.002s

OK
```

## 6.3 Sample Test Cases

| # | Test | Input | Expected | Result |
|---|---|---|---|---|
| 1 | Empty title | `Book("B1", "  ", ...)` | `InvalidDataError` | Pass |
| 2 | Invalid email | `Student(..., "not-an-email", ...)` | `InvalidDataError` | Pass |
| 3 | Set balance directly | `s.fine_balance = 100` | `AttributeError` | Pass |
| 4 | Borrow item on loan | borrow B1 twice | `IllegalStateError` | Pass |
| 5 | 4th item for student | borrow B1,B2,B3 then B4 | `LimitExceededError` | Pass |
| 6 | Late book (3 days) | return 3 days after due | fine = 1,500 | Pass |
| 7 | Staff discount | staff 4 days late | fine = 1,000 (50% of 2,000) | Pass |
| 8 | Return twice | return same loan again | `IllegalStateError` | Pass |
| 9 | Return before borrow date | date − 1 day | `InvalidDataError`, nothing changed | Pass |
| 10 | Overpayment | owe 2,000, pay 2,001 | `PaymentError`, balance still 2,000 | Pass |
| 11 | Negative / zero payment | pay −100 or 0 | `PaymentError` | Pass |
| 12 | Withdraw item on loan | `withdraw()` while ON_LOAN | `IllegalStateError` | Pass |
| 13 | Lost DVD | report lost | fine = 30,000 (cap), item LOST | Pass |
| 14 | New EBook subclass | borrow & return 3 days late | due in 21 days, fine 300 | Pass |

## 6.4 Demonstration Output (extract from `python main.py`)
```
[blocked] Book with empty title: InvalidDataError -> Title cannot be empty.
[blocked] Student with invalid email: InvalidDataError -> 'jane-at-ucu' is not a valid email address.
[blocked] Borrow an item already on loan: IllegalStateError -> 'Python Crash Course' is not available (ON_LOAN).
Grace returned the DVD 5 days late. Fine charged: UGX 5,000
[blocked] Return the same loan twice: IllegalStateError -> Loan L0002 is already RETURNED.
Dr. Ruth returned 'Clean Code' 4 days late. Fine (50% staff discount): UGX 1,000
[blocked] Overpay the fine: PaymentError -> Overpayment: balance is UGX 5,000 but UGX 999,999 was offered.
[blocked] Student borrowing a 4th item (limit 3): LimitExceededError -> Achieng Grace cannot borrow: limit of 3 items reached.
[blocked] Withdraw a book that is on loan: IllegalStateError -> 'Algorithms' cannot go from ON_LOAN to WITHDRAWN.
```

# 7. Conclusion
The UCU Library Management System shows the four pillars of OOP applied to a real problem:

* **Encapsulation** – private attributes, properties and validation keep every object in a valid state.
* **Abstraction** – abstract base classes and a simple `Library` interface hide the details.
* **Inheritance** – two natural hierarchies (`LibraryItem`, `Member`) remove duplicated code.
* **Polymorphism** – the library works with any item or member type through common methods, so new types can be added without changing existing code.

**Limitations and future work:** data is only kept in memory (could add a SQLite database or JSON file), there is no graphical user interface, and reservations/holds are not yet supported.

# 8. References
1. Python Software Foundation. *abc — Abstract Base Classes*. https://docs.python.org/3/library/abc.html
2. Python Software Foundation. *unittest — Unit testing framework*. https://docs.python.org/3/library/unittest.html
3. Lecture notes, CSC2105 Object Oriented Programming, Uganda Christian University.
