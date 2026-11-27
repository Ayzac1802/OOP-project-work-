"""
loan.py
A Loan is the ASSOCIATION between one Member and one LibraryItem.
It records when the item was borrowed, when it is due and when it came back.
"""

from datetime import date, timedelta

from .exceptions import InvalidDataError, IllegalStateError


class LoanStatus:
    ACTIVE = "ACTIVE"
    RETURNED = "RETURNED"
    LOST = "LOST"


class Loan:
    def __init__(self, loan_id: str, member, item, borrow_date: date):
        if not isinstance(loan_id, str) or not loan_id.strip():
            raise InvalidDataError("Loan ID cannot be empty.")
        if not isinstance(borrow_date, date):
            raise InvalidDataError("Borrow date must be a date.")
        self.__loan_id = loan_id
        self.__member = member
        self.__item = item
        self.__borrow_date = borrow_date
        # Polymorphism: item decides its period, member decides the multiplier
        days = item.loan_period_days() * member.loan_period_multiplier()
        self.__due_date = borrow_date + timedelta(days=days)
        self.__return_date = None
        self.__fine_charged = 0
        self.__status = LoanStatus.ACTIVE

    # ---------------- read-only properties ----------------
    @property
    def loan_id(self):
        return self.__loan_id

    @property
    def member(self):
        return self.__member

    @property
    def item(self):
        return self.__item

    @property
    def borrow_date(self):
        return self.__borrow_date

    @property
    def due_date(self):
        return self.__due_date

    @property
    def return_date(self):
        return self.__return_date

    @property
    def fine_charged(self):
        return self.__fine_charged

    @property
    def status(self):
        return self.__status

    @property
    def is_active(self):
        return self.__status == LoanStatus.ACTIVE

    # ---------------- behaviour ----------------
    def days_overdue(self, on_date: date) -> int:
        if not isinstance(on_date, date):
            raise InvalidDataError("Date must be a date.")
        return max(0, (on_date - self.__due_date).days)

    def is_overdue(self, on_date: date) -> bool:
        return self.is_active and self.days_overdue(on_date) > 0

    def close(self, return_date: date) -> int:
        """Close the loan and return the (undiscounted) fine owed."""
        if not self.is_active:
            raise IllegalStateError(f"Loan {self.loan_id} is already {self.__status}.")
        if not isinstance(return_date, date):
            raise InvalidDataError("Return date must be a date.")
        if return_date < self.__borrow_date:
            raise InvalidDataError("Return date cannot be before the borrow date.")
        fine = self.__item.calculate_fine(self.days_overdue(return_date))  # polymorphic
        self.__return_date = return_date
        self.__status = LoanStatus.RETURNED
        return fine

    def mark_lost(self, on_date: date) -> int:
        """Item reported lost: loan closed, member is charged the maximum fine."""
        if not self.is_active:
            raise IllegalStateError(f"Loan {self.loan_id} is already {self.__status}.")
        fine = self.__item.calculate_fine(10 ** 6)  # hits the cap = maximum fine
        self.__return_date = on_date
        self.__status = LoanStatus.LOST
        return fine

    def _record_fine(self, amount):
        self.__fine_charged = amount

    def __str__(self):
        return (f"Loan {self.loan_id}: {self.item.title} -> {self.member.name} "
                f"(due {self.due_date}, {self.status})")
