"""
exceptions.py
Custom exceptions for the UCU Library Management System.

Having our own exception classes makes it clear WHY an operation failed
(bad data, illegal state, limit reached, payment problem) instead of
just raising a generic Exception.
"""


class LibraryError(Exception):
    """Base class for all errors raised by the library system."""


class InvalidDataError(LibraryError, ValueError):
    """Raised when invalid data is supplied (empty name, negative amount, bad email ...)."""


class IllegalStateError(LibraryError):
    """Raised when an operation is not allowed in the object's current state
    (e.g. borrowing an item that is already on loan, returning a loan twice)."""


class LimitExceededError(LibraryError):
    """Raised when a member tries to borrow more items than allowed."""


class PaymentError(LibraryError):
    """Raised when a fine payment is invalid (zero, negative or overpayment)."""


class NotFoundError(LibraryError, KeyError):
    """Raised when an item, member or loan ID does not exist."""
