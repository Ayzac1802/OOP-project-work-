"""
Unit tests for the UCU Library Management System.
Run from the project folder:   python -m unittest discover -v
"""

import unittest
from datetime import date, timedelta

from library_system import (Library, LibraryItem, Book, Magazine, DVD, Student, Staff,
                            Member, ItemStatus, LoanStatus,
                            InvalidDataError, IllegalStateError, LimitExceededError,
                            PaymentError, NotFoundError)

TODAY = date(2026, 5, 4)


def make_book(item_id="B1"):
    return Book(item_id, "Clean Code", 2008, "Robert Martin", "9780132350884", 464)


def make_student(member_id="S1", email="s1@ucu.ac.ug"):
    return Student(member_id, "Achieng Grace", email, "M24/001", "BSCS", 2)


def make_staff(member_id="T1", email="t1@ucu.ac.ug"):
    return Staff(member_id, "Ruth Namutebi", email, "ST-1", "Computing")


# ======================================================================
# MILESTONE 2: Encapsulation & validation
# ======================================================================
class TestEncapsulationAndValidation(unittest.TestCase):

    def test_valid_book_created(self):
        b = make_book()
        self.assertEqual(b.title, "Clean Code")
        self.assertEqual(b.status, ItemStatus.AVAILABLE)

    def test_empty_title_rejected(self):
        with self.assertRaises(InvalidDataError):
            Book("B1", "   ", 2008, "A", "1234567890", 10)

    def test_title_setter_validates(self):
        b = make_book()
        with self.assertRaises(InvalidDataError):
            b.title = ""
        self.assertEqual(b.title, "Clean Code")   # unchanged

    def test_negative_pages_rejected(self):
        with self.assertRaises(InvalidDataError):
            Book("B1", "T", 2008, "A", "1234567890", -1)

    def test_future_year_rejected(self):
        with self.assertRaises(InvalidDataError):
            Book("B1", "T", 3000, "A", "1234567890", 10)

    def test_bad_isbn_rejected(self):
        with self.assertRaises(InvalidDataError):
            Book("B1", "T", 2008, "A", "12345", 10)

    def test_empty_member_name_rejected(self):
        with self.assertRaises(InvalidDataError):
            Student("S1", "", "a@ucu.ac.ug", "R", "BSIT", 1)

    def test_name_with_digits_rejected(self):
        with self.assertRaises(InvalidDataError):
            Student("S1", "J0hn", "a@ucu.ac.ug", "R", "BSIT", 1)

    def test_invalid_email_rejected(self):
        with self.assertRaises(InvalidDataError):
            Student("S1", "John", "not-an-email", "R", "BSIT", 1)

    def test_invalid_program_rejected(self):
        with self.assertRaises(InvalidDataError):
            Student("S1", "John", "j@ucu.ac.ug", "R", "LAW", 1)

    def test_invalid_year_of_study_rejected(self):
        with self.assertRaises(InvalidDataError):
            Student("S1", "John", "j@ucu.ac.ug", "R", "BSIT", 9)

    def test_read_only_properties(self):
        s = make_student()
        with self.assertRaises(AttributeError):
            s.fine_balance = 100
        with self.assertRaises(AttributeError):
            s.member_id = "X"
        b = make_book()
        with self.assertRaises(AttributeError):
            b.status = ItemStatus.ON_LOAN

    def test_loans_list_is_a_copy(self):
        lib = Library("Test")
        lib.add_item(make_book())
        lib.register_member(make_student())
        lib.borrow_item("S1", "B1", TODAY)
        s = lib.get_member("S1")
        s.loans.clear()                       # only clears the copy
        self.assertEqual(len(s.loans), 1)

    def test_cannot_instantiate_abstract_classes(self):
        with self.assertRaises(TypeError):
            LibraryItem("X", "T", 2000)
        with self.assertRaises(TypeError):
            Member("X", "John", "j@ucu.ac.ug")


# ======================================================================
# MILESTONE 3: Inheritance
# ======================================================================
class TestInheritance(unittest.TestCase):

    def test_subclasses_are_library_items(self):
        for item in (make_book(), Magazine("M1", "PC Mag", 2025, 1, "ZD"),
                     DVD("D1", "Film", 2010, 90, "Dir")):
            self.assertIsInstance(item, LibraryItem)

    def test_subclass_reuses_base_validation(self):
        with self.assertRaises(InvalidDataError):
            DVD("D1", "", 2010, 90, "Dir")      # title check is in the BASE class

    def test_student_and_staff_are_members(self):
        self.assertIsInstance(make_student(), Member)
        self.assertIsInstance(make_staff(), Member)

    def test_describe_extends_base(self):
        text = make_book().describe()
        self.assertIn("[Book]", text)            # from base class
        self.assertIn("Robert Martin", text)     # added by subclass


# ======================================================================
# MILESTONE 4: Polymorphism
# ======================================================================
class TestPolymorphism(unittest.TestCase):

    def test_different_loan_periods(self):
        periods = [i.loan_period_days() for i in
                   (make_book(), Magazine("M1", "M", 2025, 1, "P"), DVD("D1", "D", 2010, 90, "X"))]
        self.assertEqual(periods, [14, 7, 3])

    def test_same_method_different_fine(self):
        items = [make_book(), Magazine("M1", "M", 2025, 1, "P"), DVD("D1", "D", 2010, 90, "X")]
        self.assertEqual([i.calculate_fine(2) for i in items], [1000, 600, 2000])

    def test_fine_is_capped(self):
        dvd = DVD("D1", "D", 2010, 90, "X")
        self.assertEqual(dvd.calculate_fine(10_000), 1000 * 3 * 10)

    def test_staff_get_double_loan_period(self):
        lib = Library("Test")
        lib.add_item(make_book("B1"))
        lib.add_item(make_book("B2"))
        lib.register_member(make_student())
        lib.register_member(make_staff())
        s_loan = lib.borrow_item("S1", "B1", TODAY)
        t_loan = lib.borrow_item("T1", "B2", TODAY)
        self.assertEqual(s_loan.due_date, TODAY + timedelta(days=14))
        self.assertEqual(t_loan.due_date, TODAY + timedelta(days=28))

    def test_introduce_is_polymorphic(self):
        self.assertIn("Student", make_student().introduce())
        self.assertIn("Staff", make_staff().introduce())

    def test_new_subclass_works_without_changing_library(self):
        class EBook(LibraryItem):
            def loan_period_days(self): return 21
            def daily_fine_rate(self): return 100
            def item_type(self): return "E-Book"

        lib = Library("Test")
        lib.add_item(EBook("E1", "PDF Book", 2022))
        lib.register_member(make_student())
        loan = lib.borrow_item("S1", "E1", TODAY)
        self.assertEqual(loan.due_date, TODAY + timedelta(days=21))
        fine = lib.return_item(loan.loan_id, loan.due_date + timedelta(days=3))
        self.assertEqual(fine, 300)


# ======================================================================
# MILESTONE 5: Data integrity
# ======================================================================
class TestDataIntegrity(unittest.TestCase):

    def setUp(self):
        self.lib = Library("UCU Library")
        self.lib.add_item(make_book("B1"))
        self.lib.add_item(make_book("B2"))
        self.lib.add_item(make_book("B3"))
        self.lib.add_item(make_book("B4"))
        self.lib.add_item(DVD("D1", "Film", 2010, 90, "Dir"))
        self.lib.register_member(make_student())
        self.lib.register_member(make_staff())

    # --- registration ---
    def test_duplicate_item_rejected(self):
        with self.assertRaises(InvalidDataError):
            self.lib.add_item(make_book("B1"))

    def test_duplicate_member_rejected(self):
        with self.assertRaises(InvalidDataError):
            self.lib.register_member(make_student("S1", "other@ucu.ac.ug"))

    def test_duplicate_email_rejected(self):
        with self.assertRaises(InvalidDataError):
            self.lib.register_member(make_student("S2", "s1@ucu.ac.ug"))

    def test_unknown_ids(self):
        with self.assertRaises(NotFoundError):
            self.lib.borrow_item("NOPE", "B1", TODAY)
        with self.assertRaises(NotFoundError):
            self.lib.borrow_item("S1", "NOPE", TODAY)
        with self.assertRaises(NotFoundError):
            self.lib.return_item("NOPE", TODAY)

    # --- borrowing ---
    def test_borrow_changes_state(self):
        loan = self.lib.borrow_item("S1", "B1", TODAY)
        self.assertEqual(self.lib.get_item("B1").status, ItemStatus.ON_LOAN)
        self.assertEqual(loan.status, LoanStatus.ACTIVE)
        self.assertEqual(len(self.lib.get_member("S1").active_loans), 1)

    def test_cannot_borrow_item_on_loan(self):
        self.lib.borrow_item("S1", "B1", TODAY)
        with self.assertRaises(IllegalStateError):
            self.lib.borrow_item("T1", "B1", TODAY)

    def test_student_limit_enforced(self):
        for item_id in ("B1", "B2", "B3"):
            self.lib.borrow_item("S1", item_id, TODAY)
        with self.assertRaises(LimitExceededError):
            self.lib.borrow_item("S1", "B4", TODAY)

    def test_suspended_member_cannot_borrow(self):
        self.lib.get_member("S1").suspend()
        with self.assertRaises(IllegalStateError):
            self.lib.borrow_item("S1", "B1", TODAY)

    def test_cannot_suspend_twice(self):
        s = self.lib.get_member("S1")
        s.suspend()
        with self.assertRaises(IllegalStateError):
            s.suspend()

    def test_member_with_high_fines_blocked(self):
        loan = self.lib.borrow_item("S1", "D1", TODAY)
        self.lib.return_item(loan.loan_id, loan.due_date + timedelta(days=6))  # 6000
        with self.assertRaises(IllegalStateError):
            self.lib.borrow_item("S1", "B1", TODAY)

    # --- returning ---
    def test_on_time_return_no_fine(self):
        loan = self.lib.borrow_item("S1", "B1", TODAY)
        self.assertEqual(self.lib.return_item(loan.loan_id, loan.due_date), 0)
        self.assertTrue(self.lib.get_item("B1").is_available)

    def test_late_return_fine(self):
        loan = self.lib.borrow_item("S1", "B1", TODAY)
        fine = self.lib.return_item(loan.loan_id, loan.due_date + timedelta(days=3))
        self.assertEqual(fine, 1500)
        self.assertEqual(self.lib.get_member("S1").fine_balance, 1500)

    def test_staff_discount(self):
        loan = self.lib.borrow_item("T1", "B1", TODAY)
        fine = self.lib.return_item(loan.loan_id, loan.due_date + timedelta(days=4))
        self.assertEqual(fine, 1000)   # 2000 * 50%

    def test_cannot_return_twice(self):
        loan = self.lib.borrow_item("S1", "B1", TODAY)
        self.lib.return_item(loan.loan_id, TODAY)
        with self.assertRaises(IllegalStateError):
            self.lib.return_item(loan.loan_id, TODAY)

    def test_return_before_borrow_date_rejected(self):
        loan = self.lib.borrow_item("S1", "B1", TODAY)
        with self.assertRaises(InvalidDataError):
            self.lib.return_item(loan.loan_id, TODAY - timedelta(days=1))
        # nothing changed
        self.assertTrue(loan.is_active)
        self.assertEqual(self.lib.get_item("B1").status, ItemStatus.ON_LOAN)

    def test_lost_item(self):
        loan = self.lib.borrow_item("S1", "D1", TODAY)
        fine = self.lib.report_lost(loan.loan_id, TODAY)
        self.assertEqual(fine, 30000)
        self.assertEqual(self.lib.get_item("D1").status, ItemStatus.LOST)
        self.assertEqual(loan.status, LoanStatus.LOST)

    # --- illegal state transitions ---
    def test_cannot_check_in_available_item(self):
        with self.assertRaises(IllegalStateError):
            self.lib.get_item("B1").check_in()

    def test_cannot_withdraw_item_on_loan(self):
        self.lib.borrow_item("S1", "B1", TODAY)
        with self.assertRaises(IllegalStateError):
            self.lib.get_item("B1").withdraw()

    def test_withdrawn_is_final(self):
        item = self.lib.get_item("B1")
        item.withdraw()
        with self.assertRaises(IllegalStateError):
            self.lib.borrow_item("S1", "B1", TODAY)

    # --- payments ---
    def _give_fine(self, days=4):
        loan = self.lib.borrow_item("S1", "B1", TODAY)
        self.lib.return_item(loan.loan_id, loan.due_date + timedelta(days=days))  # 2000

    def test_partial_and_full_payment(self):
        self._give_fine()
        self.assertEqual(self.lib.pay_fine("S1", 500), 1500)
        self.assertEqual(self.lib.pay_fine("S1", 1500), 0)

    def test_overpayment_rejected(self):
        self._give_fine()
        with self.assertRaises(PaymentError):
            self.lib.pay_fine("S1", 2001)
        self.assertEqual(self.lib.get_member("S1").fine_balance, 2000)

    def test_zero_and_negative_payment_rejected(self):
        self._give_fine()
        for bad in (0, -100):
            with self.assertRaises(PaymentError):
                self.lib.pay_fine("S1", bad)

    def test_non_numeric_payment_rejected(self):
        self._give_fine()
        with self.assertRaises(PaymentError):
            self.lib.pay_fine("S1", "1000")

    def test_payment_with_no_fine_rejected(self):
        with self.assertRaises(PaymentError):
            self.lib.pay_fine("S1", 100)

    def test_balance_never_negative(self):
        self._give_fine()
        self.lib.pay_fine("S1", 2000)
        with self.assertRaises(PaymentError):
            self.lib.pay_fine("S1", 1)
        self.assertEqual(self.lib.get_member("S1").fine_balance, 0)

    # --- reports ---
    def test_overdue_report(self):
        self.lib.borrow_item("S1", "B1", TODAY)
        self.lib.borrow_item("S1", "D1", TODAY)
        overdue = self.lib.overdue_loans(TODAY + timedelta(days=5))
        self.assertEqual([l.item.item_id for l in overdue], ["D1"])


if __name__ == "__main__":
    unittest.main()
