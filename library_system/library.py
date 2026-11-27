"""
library.py
The Library class is the central "controller" of the system.
It AGGREGATES items and members (they can exist without the library)
and COMPOSES loans (a loan only exists inside the library that created it).

Notice that the Library never checks "if isinstance(item, Book) ... elif DVD ...".
It talks to every item through the LibraryItem interface and every member
through the Member interface -> this is POLYMORPHISM.
"""

from datetime import date

from .exceptions import (InvalidDataError, IllegalStateError,
                         LimitExceededError, NotFoundError)
from .library_item import LibraryItem
from .member import Member
from .loan import Loan


class Library:
    def __init__(self, name: str):
        if not isinstance(name, str) or not name.strip():
            raise InvalidDataError("Library name cannot be empty.")
        self.__name = name.strip()
        self.__items = {}       # item_id -> LibraryItem
        self.__members = {}     # member_id -> Member
        self.__loans = {}       # loan_id -> Loan
        self.__loan_counter = 0

    @property
    def name(self):
        return self.__name

    # ---------------- registration ----------------
    def add_item(self, item: LibraryItem):
        if not isinstance(item, LibraryItem):
            raise InvalidDataError("Only LibraryItem objects can be added.")
        if item.item_id in self.__items:
            raise InvalidDataError(f"Item ID {item.item_id} already exists.")
        self.__items[item.item_id] = item
        return item

    def register_member(self, member: Member):
        if not isinstance(member, Member):
            raise InvalidDataError("Only Member objects can be registered.")
        if member.member_id in self.__members:
            raise InvalidDataError(f"Member ID {member.member_id} already exists.")
        if any(m.email == member.email for m in self.__members.values()):
            raise InvalidDataError(f"Email {member.email} is already registered.")
        self.__members[member.member_id] = member
        return member

    # ---------------- look-ups ----------------
    def get_item(self, item_id):
        try:
            return self.__items[item_id]
        except KeyError:
            raise NotFoundError(f"No item with ID {item_id}.") from None

    def get_member(self, member_id):
        try:
            return self.__members[member_id]
        except KeyError:
            raise NotFoundError(f"No member with ID {member_id}.") from None

    def get_loan(self, loan_id):
        try:
            return self.__loans[loan_id]
        except KeyError:
            raise NotFoundError(f"No loan with ID {loan_id}.") from None

    @property
    def items(self):
        return list(self.__items.values())

    @property
    def members(self):
        return list(self.__members.values())

    @property
    def loans(self):
        return list(self.__loans.values())

    def search(self, keyword: str):
        keyword = (keyword or "").strip().lower()
        if not keyword:
            raise InvalidDataError("Search keyword cannot be empty.")
        return [i for i in self.__items.values() if keyword in i.title.lower()]

    # ---------------- core operations ----------------
    def borrow_item(self, member_id, item_id, borrow_date: date = None) -> Loan:
        borrow_date = borrow_date or date.today()
        member = self.get_member(member_id)
        item = self.get_item(item_id)

        allowed, reason = member.can_borrow()
        if not allowed:
            if "limit" in reason:
                raise LimitExceededError(f"{member.name} cannot borrow: {reason}.")
            raise IllegalStateError(f"{member.name} cannot borrow: {reason}.")
        if not item.is_available:
            raise IllegalStateError(f"'{item.title}' is not available ({item.status}).")

        self.__loan_counter += 1
        loan = Loan(f"L{self.__loan_counter:04d}", member, item, borrow_date)
        item.check_out()                 # state transition AVAILABLE -> ON_LOAN
        member._add_loan(loan)
        self.__loans[loan.loan_id] = loan
        return loan

    def return_item(self, loan_id, return_date: date = None) -> int:
        """Returns the fine (after the member's discount) that was charged."""
        return_date = return_date or date.today()
        loan = self.get_loan(loan_id)
        raw_fine = loan.close(return_date)       # validates state + dates
        loan.item.check_in()                     # ON_LOAN -> AVAILABLE
        charged = loan.member._add_fine(raw_fine)
        loan._record_fine(charged)
        return charged

    def report_lost(self, loan_id, on_date: date = None) -> int:
        on_date = on_date or date.today()
        loan = self.get_loan(loan_id)
        raw_fine = loan.mark_lost(on_date)
        loan.item.mark_lost()
        charged = loan.member._add_fine(raw_fine)
        loan._record_fine(charged)
        return charged

    def pay_fine(self, member_id, amount) -> int:
        return self.get_member(member_id).pay_fine(amount)

    # ---------------- reports (polymorphism in action) ----------------
    def overdue_loans(self, on_date: date = None):
        on_date = on_date or date.today()
        return [loan for loan in self.__loans.values() if loan.is_overdue(on_date)]

    def inventory_report(self):
        lines = [f"=== {self.name}: Inventory ({len(self.__items)} items) ==="]
        for item in self.__items.values():
            lines.append("  " + item.describe())           # each class describes itself
        return "\n".join(lines)

    def member_report(self):
        lines = [f"=== {self.name}: Members ({len(self.__members)}) ==="]
        for member in self.__members.values():
            lines.append("  " + member.introduce())         # each class introduces itself
        return "\n".join(lines)

    def total_fines_outstanding(self):
        return sum(m.fine_balance for m in self.__members.values())
