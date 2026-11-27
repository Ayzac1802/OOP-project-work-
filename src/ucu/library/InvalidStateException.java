package ucu.library;

/**
 * Thrown when an operation is not allowed in the object's current state
 * (e.g. borrowing an item that is already on loan, returning a loan twice).
 */
public class InvalidStateException extends LibraryException {
    public InvalidStateException(String message) {
        super(message);
    }
}
