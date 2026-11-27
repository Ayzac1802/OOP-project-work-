package bank;

/** Thrown when an operation is not allowed in the account's current state (e.g. deposit to a closed account). */
public class AccountStateException extends BankException {
    public AccountStateException(String message) {
        super(message);
    }
}
