package bank;

/**
 * The states an account can be in, and the legal changes between them.
 *   ACTIVE -> FROZEN, CLOSED
 *   FROZEN -> ACTIVE, CLOSED
 *   CLOSED -> (nothing, final)
 */
public enum AccountStatus {
    ACTIVE, FROZEN, CLOSED;

    public boolean canChangeTo(AccountStatus next) {
        if (this == CLOSED) {
            return false;
        }
        return next != this;
    }
}
