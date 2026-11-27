"""
member.py
The Member inheritance hierarchy.

        Member  (abstract base class)
        /    \\
    Student  Staff

A Member HAS loans (aggregation) - a member is NOT a kind of loan,
so we use composition/aggregation here instead of inheritance.
"""

from abc import ABC, abstractmethod

from .exceptions import InvalidDataError, PaymentError, IllegalStateError


class Member(ABC):
    """Abstract base class for a registered library user."""

    FINE_BLOCK_LIMIT = 5000   # members owing more than this cannot borrow

    def __init__(self, member_id: str, name: str, email: str):
        self.__member_id = self._validate_text(member_id, "Member ID")
        self.__name = None
        self.__email = None
        self.name = name
        self.email = email
        self.__fine_balance = 0          # private: changed only through methods
        self.__active = True
        self.__loans = []                # aggregation: list of Loan objects

    # ---------------- validation ----------------
    @staticmethod
    def _validate_text(value, field_name):
        if not isinstance(value, str) or not value.strip():
            raise InvalidDataError(f"{field_name} cannot be empty.")
        return value.strip()

    # ---------------- properties ----------------
    @property
    def member_id(self):
        return self.__member_id

    @property
    def name(self):
        return self.__name

    @name.setter
    def name(self, value):
        value = self._validate_text(value, "Name")
        if any(ch.isdigit() for ch in value):
            raise InvalidDataError("Name cannot contain numbers.")
        self.__name = value

    @property
    def email(self):
        return self.__email

    @email.setter
    def email(self, value):
        value = self._validate_text(value, "Email")
        if "@" not in value or "." not in value.split("@")[-1]:
            raise InvalidDataError(f"'{value}' is not a valid email address.")
        self.__email = value.lower()

    @property
    def fine_balance(self):
        return self.__fine_balance       # read-only from outside

    @property
    def is_active(self):
        return self.__active

    @property
    def loans(self):
        """Return a COPY so outside code cannot add/remove loans directly."""
        return list(self.__loans)

    @property
    def active_loans(self):
        return [loan for loan in self.__loans if loan.is_active]

    # ---------------- abstract methods ----------------
    @abstractmethod
    def max_items(self) -> int:
        """Maximum number of items this member may hold at once."""

    @abstractmethod
    def loan_period_multiplier(self) -> int:
        """Multiplier applied to an item's normal loan period."""

    @abstractmethod
    def member_type(self) -> str:
        """e.g. 'Student' or 'Staff'."""

    def fine_discount(self) -> float:
        """Percentage discount on fines (0.0 - 1.0). Default: no discount.
        Subclasses MAY override (hook method)."""
        return 0.0

    # ---------------- business rules ----------------
    def can_borrow(self):
        """Returns (True, '') or (False, reason)."""
        if not self.__active:
            return False, "membership is suspended"
        if self.__fine_balance > self.FINE_BLOCK_LIMIT:
            return False, f"unpaid fines of UGX {self.__fine_balance:,}"
        if len(self.active_loans) >= self.max_items():
            return False, f"limit of {self.max_items()} items reached"
        return True, ""

    def _add_loan(self, loan):
        """Called by the Library only (protected by convention)."""
        self.__loans.append(loan)

    def _add_fine(self, amount):
        """Called by the Library only. Applies the member's discount."""
        if not isinstance(amount, (int, float)) or amount < 0:
            raise InvalidDataError("Fine amount cannot be negative.")
        discounted = round(amount * (1 - self.fine_discount()))
        self.__fine_balance += discounted
        return discounted

    def pay_fine(self, amount):
        """Pay part or all of the fine balance. Prevents zero/negative/overpayment."""
        if not isinstance(amount, (int, float)) or isinstance(amount, bool):
            raise PaymentError("Payment amount must be a number.")
        if amount <= 0:
            raise PaymentError("Payment amount must be greater than zero.")
        if self.__fine_balance == 0:
            raise PaymentError(f"{self.name} has no outstanding fines.")
        if amount > self.__fine_balance:
            raise PaymentError(
                f"Overpayment: balance is UGX {self.__fine_balance:,} but UGX {amount:,} was offered."
            )
        self.__fine_balance -= amount
        return self.__fine_balance

    def suspend(self):
        if not self.__active:
            raise IllegalStateError(f"{self.name} is already suspended.")
        self.__active = False

    def reactivate(self):
        if self.__active:
            raise IllegalStateError(f"{self.name} is already active.")
        self.__active = True

    # ---------------- polymorphic description ----------------
    def introduce(self):
        return (f"{self.member_type()} {self.name} ({self.member_id}) - "
                f"{len(self.active_loans)}/{self.max_items()} items, "
                f"fines UGX {self.fine_balance:,}")

    def __str__(self):
        return self.introduce()


class Student(Member):
    """A UCU student. Can borrow up to 3 items for the normal loan period."""

    VALID_PROGRAMS = {"BSIT", "BSCS", "BSDS", "BSECE"}

    def __init__(self, member_id, name, email, reg_number, program, year_of_study):
        super().__init__(member_id, name, email)
        self.__reg_number = self._validate_text(reg_number, "Registration number")
        program = self._validate_text(program, "Program").upper()
        if program not in self.VALID_PROGRAMS:
            raise InvalidDataError(f"Unknown program '{program}'.")
        self.__program = program
        if not isinstance(year_of_study, int) or not 1 <= year_of_study <= 5:
            raise InvalidDataError("Year of study must be between 1 and 5.")
        self.__year_of_study = year_of_study

    @property
    def reg_number(self):
        return self.__reg_number

    @property
    def program(self):
        return self.__program

    @property
    def year_of_study(self):
        return self.__year_of_study

    def max_items(self):
        return 3

    def loan_period_multiplier(self):
        return 1

    def member_type(self):
        return "Student"

    def introduce(self):
        return super().introduce() + f" [{self.program} Year {self.year_of_study}]"


class Staff(Member):
    """A UCU staff member. Can borrow 10 items, for double the loan period,
    and gets a 50% discount on fines."""

    def __init__(self, member_id, name, email, staff_number, department):
        super().__init__(member_id, name, email)
        self.__staff_number = self._validate_text(staff_number, "Staff number")
        self.__department = self._validate_text(department, "Department")

    @property
    def staff_number(self):
        return self.__staff_number

    @property
    def department(self):
        return self.__department

    def max_items(self):
        return 10

    def loan_period_multiplier(self):
        return 2

    def fine_discount(self):
        return 0.5

    def member_type(self):
        return "Staff"

    def introduce(self):
        return super().introduce() + f" [{self.department}]"
