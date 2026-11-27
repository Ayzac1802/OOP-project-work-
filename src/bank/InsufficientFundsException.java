package bank;

/** Thrown when a withdrawal or transfer would take the balance below the allowed minimum. */
public class InsufficientFundsException extends BankException {
    public InsufficientFundsException(String message) {
        super(message);
    }
}
