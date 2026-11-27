package ucu.library;

/** Thrown when invalid data is supplied (empty name, negative number, bad email ...). */
public class InvalidDataException extends LibraryException {
    public InvalidDataException(String message) {
        super(message);
    }
}
