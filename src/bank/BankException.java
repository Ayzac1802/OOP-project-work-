package bank;

/** Base class for all errors in the banking system. */
public class BankException extends RuntimeException {
    public BankException(String message) {
        super(message);
    }
}
