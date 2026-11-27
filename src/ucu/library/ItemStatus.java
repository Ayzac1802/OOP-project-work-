package ucu.library;

/**
 * Possible states of a library item, and the LEGAL transitions between them.
 *
 *   AVAILABLE -> ON_LOAN, WITHDRAWN
 *   ON_LOAN   -> AVAILABLE, LOST
 *   LOST      -> AVAILABLE   (item was found again)
 *   WITHDRAWN -> (none, final state)
 */
public enum ItemStatus {
    AVAILABLE, ON_LOAN, LOST, WITHDRAWN;

    public boolean canChangeTo(ItemStatus next) {
        switch (this) {
            case AVAILABLE: return next == ON_LOAN || next == WITHDRAWN;
            case ON_LOAN:   return next == AVAILABLE || next == LOST;
            case LOST:      return next == AVAILABLE;
            default:        return false;     // WITHDRAWN is final
        }
    }
}
