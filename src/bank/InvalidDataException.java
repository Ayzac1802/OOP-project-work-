package bank;

/** Thrown for invalid input: empty names, bad phone numbers, zero or negative amounts. */
public class InvalidDataException extends BankException {
    public InvalidDataException(String message) {
        super(message);
    }
}
