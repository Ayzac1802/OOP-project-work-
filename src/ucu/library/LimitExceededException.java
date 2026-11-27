package ucu.library;

/** Thrown when a member tries to borrow more items than allowed. */
public class LimitExceededException extends LibraryException {
    public LimitExceededException(String message) {
        super(message);
    }
}
