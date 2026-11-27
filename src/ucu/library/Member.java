package ucu.library;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Abstract base class for a registered library user.
 *
 *        Member (abstract)
 *        /      \
 *    Student    Staff
 *
 * A Member HAS loans (aggregation) - a member is NOT a kind of loan,
 * so we use a List field instead of inheritance.
 */
public abstract class Member {

    /** Members owing more than this cannot borrow. */
    public static final long FINE_BLOCK_LIMIT = 5000;

    private final String memberId;
    private String name;
    private String email;
    private long fineBalance;          // changed only through addFine() and payFine()
    private boolean active;
    private final List<Loan> loans;    // aggregation

    protected Member(String memberId, String name, String email) {
        this.memberId = Validator.requireText(memberId, "Member ID");
        setName(name);
        setEmail(email);
        this.fineBalance = 0;
        this.active = true;
        this.loans = new ArrayList<>();
    }

    // ---------------- getters / setters ----------------
    public String getMemberId() { return memberId; }

    public String getName() { return name; }

    public void setName(String name) {
        String value = Validator.requireText(name, "Name");
        if (value.matches(".*\\d.*")) {
            throw new InvalidDataException("Name cannot contain numbers.");
        }
        this.name = value;
    }

    public String getEmail() { return email; }

    public void setEmail(String email) {
        String value = Validator.requireText(email, "Email");
        if (!value.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+")) {
            throw new InvalidDataException("'" + value + "' is not a valid email address.");
        }
        this.email = value.toLowerCase();
    }

    public long getFineBalance() { return fineBalance; }      // no setter!

    public boolean isActive() { return active; }

    /** Read-only view so outside code cannot add/remove loans directly. */
    public List<Loan> getLoans() {
        return Collections.unmodifiableList(loans);
    }

    public List<Loan> getActiveLoans() {
        List<Loan> result = new ArrayList<>();
        for (Loan loan : loans) {
            if (loan.isActive()) {
                result.add(loan);
            }
        }
        return result;
    }

    // ---------------- abstract methods ----------------
    /** Maximum number of items this member may hold at once. */
    public abstract int getMaxItems();

    /** Multiplier applied to an item's normal loan period. */
    public abstract int getLoanPeriodMultiplier();

    /** e.g. "Student" or "Staff". */
    public abstract String getMemberType();

    /** Discount on fines between 0.0 and 1.0. Default: none. Subclasses MAY override. */
    public double getFineDiscount() {
        return 0.0;
    }

    // ---------------- business rules ----------------
    /** Returns null if the member may borrow, otherwise the reason why not. */
    public String reasonCannotBorrow() {
        if (!active) {
            return "membership is suspended";
        }
        if (fineBalance > FINE_BLOCK_LIMIT) {
            return "unpaid fines of UGX " + String.format("%,d", fineBalance);
        }
        if (getActiveLoans().size() >= getMaxItems()) {
            return "limit of " + getMaxItems() + " items reached";
        }
        return null;
    }

    public boolean canBorrow() {
        return reasonCannotBorrow() == null;
    }

    /** Package-private: only the Library (same package) can add loans. */
    void addLoan(Loan loan) {
        loans.add(loan);
    }

    /** Package-private: only the Library can charge fines. Applies the discount. */
    long addFine(long amount) {
        if (amount < 0) {
            throw new InvalidDataException("Fine amount cannot be negative.");
        }
        long discounted = Math.round(amount * (1 - getFineDiscount()));
        fineBalance += discounted;
        return discounted;
    }

    /** Pay part or all of the fine. Prevents zero, negative and over-payment. */
    public long payFine(long amount) {
        if (amount <= 0) {
            throw new PaymentException("Payment amount must be greater than zero.");
        }
        if (fineBalance == 0) {
            throw new PaymentException(name + " has no outstanding fines.");
        }
        if (amount > fineBalance) {
            throw new PaymentException(String.format(
                "Overpayment: balance is UGX %,d but UGX %,d was offered.", fineBalance, amount));
        }
        fineBalance -= amount;
        return fineBalance;
    }

    public void suspend() {
        if (!active) {
            throw new InvalidStateException(name + " is already suspended.");
        }
        active = false;
    }

    public void reactivate() {
        if (active) {
            throw new InvalidStateException(name + " is already active.");
        }
        active = true;
    }

    // ---------------- polymorphic description ----------------
    public String introduce() {
        return String.format("%s %s (%s) - %d/%d items, fines UGX %,d",
            getMemberType(), name, memberId, getActiveLoans().size(), getMaxItems(), fineBalance);
    }

    @Override
    public String toString() {
        return introduce();
    }
}
