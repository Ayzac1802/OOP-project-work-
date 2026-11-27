package ucu.library;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

/**
 * A Loan is the ASSOCIATION between one Member and one LibraryItem.
 * It records when the item was borrowed, when it is due and when it came back.
 */
public class Loan {

    private final String loanId;
    private final Member member;
    private final LibraryItem item;
    private final LocalDate borrowDate;
    private final LocalDate dueDate;
    private LocalDate returnDate;
    private long fineCharged;
    private LoanStatus status;

    /** Package-private: loans can only be created by the Library (composition). */
    Loan(String loanId, Member member, LibraryItem item, LocalDate borrowDate) {
        this.loanId = Validator.requireText(loanId, "Loan ID");
        if (member == null || item == null || borrowDate == null) {
            throw new InvalidDataException("Member, item and borrow date are required.");
        }
        this.member = member;
        this.item = item;
        this.borrowDate = borrowDate;
        // Polymorphism: the item decides its period, the member decides the multiplier
        int days = item.getLoanPeriodDays() * member.getLoanPeriodMultiplier();
        this.dueDate = borrowDate.plusDays(days);
        this.status = LoanStatus.ACTIVE;
    }

    // ---------------- getters only (read-only from outside) ----------------
    public String getLoanId() { return loanId; }

    public Member getMember() { return member; }

    public LibraryItem getItem() { return item; }

    public LocalDate getBorrowDate() { return borrowDate; }

    public LocalDate getDueDate() { return dueDate; }

    public LocalDate getReturnDate() { return returnDate; }

    public long getFineCharged() { return fineCharged; }

    public LoanStatus getStatus() { return status; }

    public boolean isActive() { return status == LoanStatus.ACTIVE; }

    // ---------------- behaviour ----------------
    public long daysOverdue(LocalDate onDate) {
        if (onDate == null) {
            throw new InvalidDataException("Date is required.");
        }
        return Math.max(0, ChronoUnit.DAYS.between(dueDate, onDate));
    }

    public boolean isOverdue(LocalDate onDate) {
        return isActive() && daysOverdue(onDate) > 0;
    }

    /** Close the loan and return the (undiscounted) fine owed. */
    long close(LocalDate returnDate) {
        if (!isActive()) {
            throw new InvalidStateException("Loan " + loanId + " is already " + status + ".");
        }
        if (returnDate == null) {
            throw new InvalidDataException("Return date is required.");
        }
        if (returnDate.isBefore(borrowDate)) {
            throw new InvalidDataException("Return date cannot be before the borrow date.");
        }
        long fine = item.calculateFine(daysOverdue(returnDate));   // polymorphic call
        this.returnDate = returnDate;
        this.status = LoanStatus.RETURNED;
        return fine;
    }

    /** Item reported lost: loan closed, member is charged the maximum fine. */
    long markLost(LocalDate onDate) {
        if (!isActive()) {
            throw new InvalidStateException("Loan " + loanId + " is already " + status + ".");
        }
        this.returnDate = onDate;
        this.status = LoanStatus.LOST;
        return item.getMaxFine();
    }

    void recordFine(long amount) {
        this.fineCharged = amount;
    }

    @Override
    public String toString() {
        return "Loan " + loanId + ": " + item.getTitle() + " -> " + member.getName()
            + " (due " + dueDate + ", " + status + ")";
    }
}
