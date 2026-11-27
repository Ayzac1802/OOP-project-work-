package ucu.library;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * The Library is the central "controller" of the system.
 * It AGGREGATES items and members (they can exist without the library)
 * and COMPOSES loans (a loan is created and owned by the library).
 *
 * Notice that the Library never checks "if (item instanceof Book) ... else if DVD ...".
 * It talks to every item through the LibraryItem type and every member through
 * the Member type -> this is POLYMORPHISM.
 */
public class Library {

    private final String name;
    private final Map<String, LibraryItem> items = new LinkedHashMap<>();
    private final Map<String, Member> members = new LinkedHashMap<>();
    private final Map<String, Loan> loans = new LinkedHashMap<>();
    private int loanCounter = 0;

    public Library(String name) {
        this.name = Validator.requireText(name, "Library name");
    }

    public String getName() { return name; }

    // ---------------- registration ----------------
    public LibraryItem addItem(LibraryItem item) {
        if (item == null) {
            throw new InvalidDataException("Item cannot be null.");
        }
        if (items.containsKey(item.getItemId())) {
            throw new InvalidDataException("Item ID " + item.getItemId() + " already exists.");
        }
        items.put(item.getItemId(), item);
        return item;
    }

    public Member registerMember(Member member) {
        if (member == null) {
            throw new InvalidDataException("Member cannot be null.");
        }
        if (members.containsKey(member.getMemberId())) {
            throw new InvalidDataException("Member ID " + member.getMemberId() + " already exists.");
        }
        for (Member m : members.values()) {
            if (m.getEmail().equals(member.getEmail())) {
                throw new InvalidDataException("Email " + member.getEmail() + " is already registered.");
            }
        }
        members.put(member.getMemberId(), member);
        return member;
    }

    // ---------------- look-ups ----------------
    public LibraryItem getItem(String itemId) {
        LibraryItem item = items.get(itemId);
        if (item == null) {
            throw new NotFoundException("No item with ID " + itemId + ".");
        }
        return item;
    }

    public Member getMember(String memberId) {
        Member member = members.get(memberId);
        if (member == null) {
            throw new NotFoundException("No member with ID " + memberId + ".");
        }
        return member;
    }

    public Loan getLoan(String loanId) {
        Loan loan = loans.get(loanId);
        if (loan == null) {
            throw new NotFoundException("No loan with ID " + loanId + ".");
        }
        return loan;
    }

    public List<LibraryItem> getItems() { return new ArrayList<>(items.values()); }

    public List<Member> getMembers() { return new ArrayList<>(members.values()); }

    public List<Loan> getLoans() { return new ArrayList<>(loans.values()); }

    public List<LibraryItem> search(String keyword) {
        if (keyword == null || keyword.trim().isEmpty()) {
            throw new InvalidDataException("Search keyword cannot be empty.");
        }
        List<LibraryItem> result = new ArrayList<>();
        for (LibraryItem item : items.values()) {
            if (item.getTitle().toLowerCase().contains(keyword.trim().toLowerCase())) {
                result.add(item);
            }
        }
        return result;
    }

    // ---------------- core operations ----------------
    public Loan borrowItem(String memberId, String itemId, LocalDate borrowDate) {
        Member member = getMember(memberId);
        LibraryItem item = getItem(itemId);

        String reason = member.reasonCannotBorrow();
        if (reason != null) {
            String message = member.getName() + " cannot borrow: " + reason + ".";
            if (reason.contains("limit")) {
                throw new LimitExceededException(message);
            }
            throw new InvalidStateException(message);
        }
        if (!item.isAvailable()) {
            throw new InvalidStateException("'" + item.getTitle() + "' is not available (" + item.getStatus() + ").");
        }

        loanCounter++;
        Loan loan = new Loan(String.format("L%04d", loanCounter), member, item, borrowDate);
        item.checkOut();                   // AVAILABLE -> ON_LOAN
        member.addLoan(loan);
        loans.put(loan.getLoanId(), loan);
        return loan;
    }

    public Loan borrowItem(String memberId, String itemId) {      // overloaded: today
        return borrowItem(memberId, itemId, LocalDate.now());
    }

    /** Returns the fine (after the member's discount) that was charged. */
    public long returnItem(String loanId, LocalDate returnDate) {
        Loan loan = getLoan(loanId);
        long rawFine = loan.close(returnDate);       // validates state + dates first
        loan.getItem().checkIn();                     // ON_LOAN -> AVAILABLE
        long charged = loan.getMember().addFine(rawFine);
        loan.recordFine(charged);
        return charged;
    }

    public long returnItem(String loanId) {
        return returnItem(loanId, LocalDate.now());
    }

    public long reportLost(String loanId, LocalDate onDate) {
        Loan loan = getLoan(loanId);
        long rawFine = loan.markLost(onDate);
        loan.getItem().markLost();
        long charged = loan.getMember().addFine(rawFine);
        loan.recordFine(charged);
        return charged;
    }

    public long payFine(String memberId, long amount) {
        return getMember(memberId).payFine(amount);
    }

    // ---------------- reports (polymorphism in action) ----------------
    public List<Loan> getOverdueLoans(LocalDate onDate) {
        List<Loan> result = new ArrayList<>();
        for (Loan loan : loans.values()) {
            if (loan.isOverdue(onDate)) {
                result.add(loan);
            }
        }
        return result;
    }

    public String inventoryReport() {
        StringBuilder sb = new StringBuilder("=== " + name + ": Inventory (" + items.size() + " items) ===");
        for (LibraryItem item : items.values()) {
            sb.append("\n  ").append(item.describe());       // each class describes itself
        }
        return sb.toString();
    }

    public String memberReport() {
        StringBuilder sb = new StringBuilder("=== " + name + ": Members (" + members.size() + ") ===");
        for (Member member : members.values()) {
            sb.append("\n  ").append(member.introduce());    // each class introduces itself
        }
        return sb.toString();
    }

    public long getTotalFinesOutstanding() {
        long total = 0;
        for (Member m : members.values()) {
            total += m.getFineBalance();
        }
        return total;
    }
}
