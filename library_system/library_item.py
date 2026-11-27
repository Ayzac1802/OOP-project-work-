"""
library_item.py
The LibraryItem inheritance hierarchy.

        LibraryItem  (abstract base class)
        /     |     \\
     Book  Magazine  DVD

Shared data and behaviour (ID, title, year, status, fine calculation,
status transitions) live in the base class and are REUSED by all
subclasses. Each subclass only supplies what is different about it
(loan period, daily fine rate, extra attributes).
"""

from abc import ABC, abstractmethod
from datetime import date

from .exceptions import InvalidDataError, IllegalStateError


class ItemStatus:
    """Possible states of a library item (simple constants)."""
    AVAILABLE = "AVAILABLE"
    ON_LOAN = "ON_LOAN"
    LOST = "LOST"
    WITHDRAWN = "WITHDRAWN"


# Legal state transitions. Anything not listed here is ILLEGAL.
_ALLOWED_TRANSITIONS = {
    ItemStatus.AVAILABLE: {ItemStatus.ON_LOAN, ItemStatus.WITHDRAWN},
    ItemStatus.ON_LOAN: {ItemStatus.AVAILABLE, ItemStatus.LOST},
    ItemStatus.LOST: {ItemStatus.AVAILABLE},      # item was found again
    ItemStatus.WITHDRAWN: set(),                  # final state
}


class LibraryItem(ABC):
    """Abstract base class for anything that can be kept in the library."""

    MAX_FINE_MULTIPLIER = 10  # fine is capped at 10 x the item's loan period fine

    def __init__(self, item_id: str, title: str, year: int):
        # Double underscore = "private" (name mangling). Access only via properties.
        self.__item_id = self._validate_text(item_id, "Item ID")
        self.__title = None
        self.__year = None
        self.title = title          # goes through the setter -> validated
        self.year = year            # goes through the setter -> validated
        self.__status = ItemStatus.AVAILABLE

    # ---------------- validation helpers (protected) ----------------
    @staticmethod
    def _validate_text(value, field_name):
        if not isinstance(value, str) or not value.strip():
            raise InvalidDataError(f"{field_name} cannot be empty.")
        return value.strip()

    @staticmethod
    def _validate_positive_int(value, field_name):
        if not isinstance(value, int) or isinstance(value, bool) or value <= 0:
            raise InvalidDataError(f"{field_name} must be a positive whole number.")
        return value

    # ---------------- properties (controlled access) ----------------
    @property
    def item_id(self):
        return self.__item_id           # read-only: no setter

    @property
    def title(self):
        return self.__title

    @title.setter
    def title(self, value):
        self.__title = self._validate_text(value, "Title")

    @property
    def year(self):
        return self.__year

    @year.setter
    def year(self, value):
        value = self._validate_positive_int(value, "Year")
        if value > date.today().year:
            raise InvalidDataError("Year cannot be in the future.")
        self.__year = value

    @property
    def status(self):
        return self.__status            # read-only from outside

    @property
    def is_available(self):
        return self.__status == ItemStatus.AVAILABLE

    # ---------------- state transitions ----------------
    def _change_status(self, new_status):
        """The ONLY place the status is changed. Rejects illegal transitions."""
        if new_status not in _ALLOWED_TRANSITIONS[self.__status]:
            raise IllegalStateError(
                f"'{self.title}' cannot go from {self.__status} to {new_status}."
            )
        self.__status = new_status

    def check_out(self):
        self._change_status(ItemStatus.ON_LOAN)

    def check_in(self):
        self._change_status(ItemStatus.AVAILABLE)

    def mark_lost(self):
        self._change_status(ItemStatus.LOST)

    def withdraw(self):
        self._change_status(ItemStatus.WITHDRAWN)

    # ---------------- abstract methods (each subclass MUST implement) -------------
    @abstractmethod
    def loan_period_days(self) -> int:
        """How many days this type of item can be borrowed for."""

    @abstractmethod
    def daily_fine_rate(self) -> int:
        """Fine in UGX for each day the item is late."""

    @abstractmethod
    def item_type(self) -> str:
        """Human readable type name e.g. 'Book'."""

    # ---------------- shared (reused) behaviour ----------------
    def calculate_fine(self, days_late: int) -> int:
        """Polymorphic: uses the subclass's own daily_fine_rate().
        Fine is never negative and is capped so it cannot grow forever."""
        if not isinstance(days_late, int) or days_late < 0:
            raise InvalidDataError("Days late must be zero or a positive whole number.")
        fine = days_late * self.daily_fine_rate()
        max_fine = self.daily_fine_rate() * self.loan_period_days() * self.MAX_FINE_MULTIPLIER
        return min(fine, max_fine)

    def describe(self) -> str:
        """Common description; subclasses extend it with super().describe()."""
        return f"[{self.item_type()}] {self.item_id}: '{self.title}' ({self.year}) - {self.status}"

    def __str__(self):
        return self.describe()

    def __repr__(self):
        return f"{type(self).__name__}({self.item_id!r}, {self.title!r})"


class Book(LibraryItem):
    """A printed book. Borrowed for 14 days, 500 UGX per day late."""

    def __init__(self, item_id, title, year, author, isbn, pages):
        super().__init__(item_id, title, year)       # REUSE base class constructor
        self.__author = self._validate_text(author, "Author")
        isbn = self._validate_text(isbn, "ISBN").replace("-", "")
        if not (isbn.isdigit() and len(isbn) in (10, 13)):
            raise InvalidDataError("ISBN must have 10 or 13 digits.")
        self.__isbn = isbn
        self.__pages = self._validate_positive_int(pages, "Pages")

    @property
    def author(self):
        return self.__author

    @property
    def isbn(self):
        return self.__isbn

    @property
    def pages(self):
        return self.__pages

    def loan_period_days(self):
        return 14

    def daily_fine_rate(self):
        return 500

    def item_type(self):
        return "Book"

    def describe(self):
        return super().describe() + f" by {self.author}"


class Magazine(LibraryItem):
    """A magazine issue. Borrowed for 7 days, 300 UGX per day late."""

    def __init__(self, item_id, title, year, issue_number, publisher):
        super().__init__(item_id, title, year)
        self.__issue_number = self._validate_positive_int(issue_number, "Issue number")
        self.__publisher = self._validate_text(publisher, "Publisher")

    @property
    def issue_number(self):
        return self.__issue_number

    @property
    def publisher(self):
        return self.__publisher

    def loan_period_days(self):
        return 7

    def daily_fine_rate(self):
        return 300

    def item_type(self):
        return "Magazine"

    def describe(self):
        return super().describe() + f", issue #{self.issue_number}"


class DVD(LibraryItem):
    """A DVD. Short loan (3 days) and a higher fine (1000 UGX per day)."""

    def __init__(self, item_id, title, year, duration_minutes, director):
        super().__init__(item_id, title, year)
        self.__duration_minutes = self._validate_positive_int(duration_minutes, "Duration")
        self.__director = self._validate_text(director, "Director")

    @property
    def duration_minutes(self):
        return self.__duration_minutes

    @property
    def director(self):
        return self.__director

    def loan_period_days(self):
        return 3

    def daily_fine_rate(self):
        return 1000

    def item_type(self):
        return "DVD"

    def describe(self):
        return super().describe() + f", {self.duration_minutes} min"
