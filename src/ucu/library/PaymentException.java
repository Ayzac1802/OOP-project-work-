package ucu.library;

/** Thrown when a fine payment is invalid (zero, negative or overpayment). */
public class PaymentException extends LibraryException {
    public PaymentException(String message) {
        super(message);
    }
}
