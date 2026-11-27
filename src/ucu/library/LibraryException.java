package ucu.library;

/**
 * Base class for all errors raised by the library system.
 * Having our own exceptions makes it clear WHY an operation failed.
 */
public class LibraryException extends RuntimeException {
    public LibraryException(String message) {
        super(message);
    }
}
