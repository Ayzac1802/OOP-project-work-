package ucu.library;

/** Thrown when an item, member or loan ID does not exist. */
public class NotFoundException extends LibraryException {
    public NotFoundException(String message) {
        super(message);
    }
}
