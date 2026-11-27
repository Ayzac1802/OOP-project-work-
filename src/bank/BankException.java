package bank;

/**
 * Thrown whenever the bank refuses an operation:
 * invalid data, not enough money, or a closed account.
 */
public class BankException extends RuntimeException {
    public BankException(String message) {
        super(message);
    }
}
