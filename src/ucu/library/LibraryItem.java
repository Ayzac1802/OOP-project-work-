package ucu.library;

import java.time.LocalDate;

/**
 * Abstract base class for anything that can be kept in the library.
 *
 *          LibraryItem (abstract)
 *          /     |      \
 *       Book  Magazine  DVD
 *
 * Shared data and behaviour (ID, title, year, status, fine calculation,
 * status transitions) are written ONCE here and REUSED by all subclasses.
 * Each subclass only supplies what is different about it.
 */
public abstract class LibraryItem {

    /** A fine is capped at 10 x (daily rate x loan period). */
    public static final int MAX_FINE_MULTIPLIER = 10;

    private final String itemId;
    private String title;
    private int year;
    private ItemStatus status;

    protected LibraryItem(String itemId, String title, int year) {
        this.itemId = Validator.requireText(itemId, "Item ID");
        setTitle(title);       // goes through the validating setter
        setYear(year);
        this.status = ItemStatus.AVAILABLE;
    }

    // ---------------- getters / setters (controlled access) ----------------
    public String getItemId() {
        return itemId;                       // no setter: ID can never change
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = Validator.requireText(title, "Title");
    }

    public int getYear() {
        return year;
    }

    public void setYear(int year) {
        Validator.requirePositive(year, "Year");
        if (year > LocalDate.now().getYear()) {
            throw new InvalidDataException("Year cannot be in the future.");
        }
        this.year = year;
    }

    public ItemStatus getStatus() {
        return status;                       // no public setter
    }

    public boolean isAvailable() {
        return status == ItemStatus.AVAILABLE;
    }

    // ---------------- state transitions ----------------
    /** The ONLY place the status is changed. Rejects illegal transitions. */
    private void changeStatus(ItemStatus newStatus) {
        if (!status.canChangeTo(newStatus)) {
            throw new InvalidStateException(
                "'" + title + "' cannot go from " + status + " to " + newStatus + ".");
        }
        status = newStatus;
    }

    public void checkOut() { changeStatus(ItemStatus.ON_LOAN); }

    public void checkIn()  { changeStatus(ItemStatus.AVAILABLE); }

    public void markLost() { changeStatus(ItemStatus.LOST); }

    public void withdraw() { changeStatus(ItemStatus.WITHDRAWN); }

    // ---------------- abstract methods (each subclass MUST implement) ----------------
    /** How many days this type of item can be borrowed for. */
    public abstract int getLoanPeriodDays();

    /** Fine in UGX for each day the item is late. */
    public abstract int getDailyFineRate();

    /** Human readable type name e.g. "Book". */
    public abstract String getItemType();

    // ---------------- shared (reused) behaviour ----------------
    /**
     * Polymorphic: uses the subclass's own getDailyFineRate().
     * Fine is never negative and is capped so it cannot grow forever.
     */
    public long calculateFine(long daysLate) {
        if (daysLate < 0) {
            throw new InvalidDataException("Days late cannot be negative.");
        }
        long fine = daysLate * getDailyFineRate();
        return Math.min(fine, getMaxFine());
    }

    public long getMaxFine() {
        return (long) getDailyFineRate() * getLoanPeriodDays() * MAX_FINE_MULTIPLIER;
    }

    /** Common description; subclasses extend it using super.describe(). */
    public String describe() {
        return "[" + getItemType() + "] " + itemId + ": '" + title + "' (" + year + ") - " + status;
    }

    @Override
    public String toString() {
        return describe();
    }
}
