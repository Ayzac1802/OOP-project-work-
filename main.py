"""
main.py - Demonstration script for the UCU Library Management System.
Run:  python main.py

Walks through every milestone so it can be shown live during the presentation.
"""

from datetime import date, timedelta

from library_system import (Library, Book, Magazine, DVD, Student, Staff,
                            LibraryItem, LibraryError)


def heading(text):
    print("\n" + "=" * 70)
    print(text)
    print("=" * 70)


def try_it(description, action):
    """Run an action that SHOULD fail and show that the system blocked it."""
    try:
        action()
        print(f"  [!] {description}: NOT blocked (this is a bug)")
    except LibraryError as error:
        print(f"  [blocked] {description}: {type(error).__name__} -> {error}")


def main():
    ucu = Library("UCU Hamu Mukasa Library")

    # ------------------------------------------------------------------
    heading("1. SETTING UP: items and members")
    ucu.add_item(Book("B001", "Python Crash Course", 2019, "Eric Matthes", "978-1593279288", 544))
    ucu.add_item(Book("B002", "Clean Code", 2008, "Robert C. Martin", "9780132350884", 464))
    ucu.add_item(Magazine("M001", "PC Magazine", 2025, 112, "Ziff Davis"))
    ucu.add_item(DVD("D001", "The Social Network", 2010, 120, "David Fincher"))

    ucu.register_member(Student("S001", "Achieng Grace", "grace@ucu.ac.ug", "M24B23/001", "BSCS", 2))
    ucu.register_member(Student("S002", "Okello Brian", "brian@ucu.ac.ug", "M24B23/002", "BSIT", 2))
    ucu.register_member(Staff("T001", "Dr. Namutebi Ruth", "rnamutebi@ucu.ac.ug", "UCU-ST-88", "Computing"))

    print(ucu.inventory_report())
    print(ucu.member_report())

    # ------------------------------------------------------------------
    heading("2. ENCAPSULATION & VALIDATION: invalid data is rejected")
    try_it("Book with empty title", lambda: Book("B009", "  ", 2020, "X", "1234567890", 10))
    try_it("Book with negative pages", lambda: Book("B009", "T", 2020, "X", "1234567890", -5))
    try_it("Book with bad ISBN", lambda: Book("B009", "T", 2020, "X", "12AB", 10))
    try_it("Student with invalid email", lambda: Student("S9", "Jane", "jane-at-ucu", "R1", "BSIT", 1))
    try_it("Student with unknown program", lambda: Student("S9", "Jane", "j@ucu.ac.ug", "R1", "BBA", 1))
    try_it("Duplicate item ID", lambda: ucu.add_item(DVD("D001", "Copy", 2010, 90, "Someone")))
    grace = ucu.get_member("S001")
    try:
        grace.fine_balance = 0          # property has no setter
    except AttributeError:
        print("  [blocked] Setting fine_balance directly: AttributeError (read-only property)")

    # ------------------------------------------------------------------
    heading("3. INHERITANCE: same base class, different rules")
    for item in ucu.items:
        print(f"  {item.item_type():9} loan={item.loan_period_days():2} days  "
              f"fine={item.daily_fine_rate():5} UGX/day   (inherits from {type(item).__base__.__name__})")

    # ------------------------------------------------------------------
    heading("4. POLYMORPHISM: one call, different behaviour")
    today = date(2026, 5, 4)
    loans = [
        ucu.borrow_item("S001", "B001", today),
        ucu.borrow_item("S001", "D001", today),
        ucu.borrow_item("T001", "B002", today),   # staff -> double loan period
        ucu.borrow_item("S002", "M001", today),
    ]
    for loan in loans:
        print(f"  {loan}")

    print("\n  Fine for being 5 days late, calculated by the SAME method calculate_fine(5):")
    for item in ucu.items:
        print(f"    {item.item_type():9} -> UGX {item.calculate_fine(5):,}")

    print("\n  Members introduce() themselves differently:")
    for member in ucu.members:
        print("    " + member.introduce())

    # ------------------------------------------------------------------
    heading("5. EXTENSIBILITY: add a new item type WITHOUT touching Library")

    class EBook(LibraryItem):
        def loan_period_days(self): return 21
        def daily_fine_rate(self): return 100
        def item_type(self): return "E-Book"

    ucu.add_item(EBook("E001", "Fluent Python (PDF)", 2022))
    loan = ucu.borrow_item("S002", "E001", today)
    print(f"  {loan}")
    print("  The Library class did not need a single change - it only knows LibraryItem.")

    # ------------------------------------------------------------------
    heading("6. DATA INTEGRITY: illegal operations are blocked")
    try_it("Borrow an item already on loan", lambda: ucu.borrow_item("S002", "B001", today))
    try_it("Return with a date before borrowing",
           lambda: ucu.return_item(loans[0].loan_id, today - timedelta(days=1)))

    # Grace returns the DVD 5 days late
    fine = ucu.return_item(loans[1].loan_id, loans[1].due_date + timedelta(days=5))
    print(f"  Grace returned the DVD 5 days late. Fine charged: UGX {fine:,}")
    try_it("Return the same loan twice", lambda: ucu.return_item(loans[1].loan_id, today))

    # Dr. Ruth returns the book 4 days late -> staff gets 50% discount
    fine = ucu.return_item(loans[2].loan_id, loans[2].due_date + timedelta(days=4))
    print(f"  Dr. Ruth returned 'Clean Code' 4 days late. Fine (50% staff discount): UGX {fine:,}")

    print(f"\n  Grace's balance: UGX {grace.fine_balance:,}")
    try_it("Pay a negative amount", lambda: ucu.pay_fine("S001", -1000))
    try_it("Overpay the fine", lambda: ucu.pay_fine("S001", 999_999))
    print(f"  Grace's balance is still: UGX {grace.fine_balance:,} (nothing was changed)")
    remaining = ucu.pay_fine("S001", 2000)
    print(f"  Grace pays UGX 2,000 -> remaining balance UGX {remaining:,}")

    # Borrowing limit
    ucu.add_item(Book("B003", "Algorithms", 2011, "Sedgewick", "9780321573513", 955))
    ucu.add_item(Book("B004", "Design Patterns", 1994, "Gamma et al.", "9780201633610", 395))
    ucu.borrow_item("S001", "B003", today)
    ucu.borrow_item("S001", "B004", today)
    try_it("Student borrowing a 4th item (limit 3)",
           lambda: ucu.borrow_item("S001", "D001", today))

    try_it("Withdraw a book that is on loan", lambda: ucu.get_item("B003").withdraw())

    # ------------------------------------------------------------------
    heading("7. FINAL STATE")
    print(ucu.inventory_report())
    print(ucu.member_report())
    check_date = today + timedelta(days=30)
    print(f"\n  Overdue loans on {check_date}:")
    for loan in ucu.overdue_loans(check_date):
        print(f"    {loan} - {loan.days_overdue(check_date)} days overdue")
    print(f"\n  Total fines outstanding: UGX {ucu.total_fines_outstanding():,}")


if __name__ == "__main__":
    main()
