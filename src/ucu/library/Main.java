package ucu.library;

import java.time.LocalDate;

/**
 * Demonstration program for the UCU Library Management System.
 * Walks through every milestone so it can be shown live during the presentation.
 */
public class Main {

    /** Used in section 5 to show that a NEW item type needs no change to Library. */
    static class EBook extends LibraryItem {
        EBook(String itemId, String title, int year) {
            super(itemId, title, year);
        }

        @Override public int getLoanPeriodDays() { return 21; }
        @Override public int getDailyFineRate() { return 100; }
        @Override public String getItemType() { return "E-Book"; }
    }

    /** Something that should be refused by the system. */
    interface Action {
        void run();
    }

    static void heading(String text) {
        System.out.println("\n" + "=".repeat(70));
        System.out.println(text);
        System.out.println("=".repeat(70));
    }

    /** Runs an action that SHOULD fail and shows that the system blocked it. */
    static void tryIt(String description, Action action) {
        try {
            action.run();
            System.out.println("  [!] " + description + ": NOT blocked (this is a bug)");
        } catch (LibraryException e) {
            System.out.println("  [blocked] " + description + ": "
                + e.getClass().getSimpleName() + " -> " + e.getMessage());
        }
    }

    public static void main(String[] args) {
        Library ucu = new Library("UCU Hamu Mukasa Library");

        // ------------------------------------------------------------------
        heading("1. SETTING UP: items and members");
        ucu.addItem(new Book("B001", "Java: How to Program", 2017, "Paul Deitel", "978-0134743356", 1248));
        ucu.addItem(new Book("B002", "Clean Code", 2008, "Robert C. Martin", "9780132350884", 464));
        ucu.addItem(new Magazine("M001", "PC Magazine", 2025, 112, "Ziff Davis"));
        ucu.addItem(new DVD("D001", "The Social Network", 2010, 120, "David Fincher"));

        ucu.registerMember(new Student("S001", "Achieng Grace", "grace@ucu.ac.ug", "M24B23/001", "BSCS", 2));
        ucu.registerMember(new Student("S002", "Okello Brian", "brian@ucu.ac.ug", "M24B23/002", "BSIT", 2));
        ucu.registerMember(new Staff("T001", "Dr. Namutebi Ruth", "rnamutebi@ucu.ac.ug", "UCU-ST-88", "Computing"));

        System.out.println(ucu.inventoryReport());
        System.out.println(ucu.memberReport());

        // ------------------------------------------------------------------
        heading("2. ENCAPSULATION & VALIDATION: invalid data is rejected");
        tryIt("Book with empty title", () -> new Book("B009", "  ", 2020, "X", "1234567890", 10));
        tryIt("Book with negative pages", () -> new Book("B009", "T", 2020, "X", "1234567890", -5));
        tryIt("Book with bad ISBN", () -> new Book("B009", "T", 2020, "X", "12AB", 10));
        tryIt("Student with invalid email", () -> new Student("S9", "Jane", "jane-at-ucu", "R1", "BSIT", 1));
        tryIt("Student with unknown program", () -> new Student("S9", "Jane", "j@ucu.ac.ug", "R1", "BBA", 1));
        tryIt("Duplicate item ID", () -> ucu.addItem(new DVD("D001", "Copy", 2010, 90, "Someone")));
        tryIt("Changing a title to empty", () -> ucu.getItem("B001").setTitle(""));
        System.out.println("  (fineBalance is private and has NO setter -> grace.setFineBalance(0) does not even compile)");

        // ------------------------------------------------------------------
        heading("3. INHERITANCE: same base class, different rules");
        for (LibraryItem item : ucu.getItems()) {
            System.out.printf("  %-9s loan=%2d days  fine=%5d UGX/day   (extends %s)%n",
                item.getItemType(), item.getLoanPeriodDays(), item.getDailyFineRate(),
                item.getClass().getSuperclass().getSimpleName());
        }

        // ------------------------------------------------------------------
        heading("4. POLYMORPHISM: one call, different behaviour");
        LocalDate today = LocalDate.of(2026, 5, 4);
        Loan l1 = ucu.borrowItem("S001", "B001", today);
        Loan l2 = ucu.borrowItem("S001", "D001", today);
        Loan l3 = ucu.borrowItem("T001", "B002", today);   // staff -> double loan period
        Loan l4 = ucu.borrowItem("S002", "M001", today);
        for (Loan loan : new Loan[] {l1, l2, l3, l4}) {
            System.out.println("  " + loan);
        }

        System.out.println("\n  Fine for being 5 days late, calculated by the SAME method calculateFine(5):");
        for (LibraryItem item : ucu.getItems()) {
            System.out.printf("    %-9s -> UGX %,d%n", item.getItemType(), item.calculateFine(5));
        }

        System.out.println("\n  Members introduce() themselves differently:");
        for (Member member : ucu.getMembers()) {
            System.out.println("    " + member.introduce());
        }

        // ------------------------------------------------------------------
        heading("5. EXTENSIBILITY: add a new item type WITHOUT touching Library");
        ucu.addItem(new EBook("E001", "Head First Java (PDF)", 2022));
        Loan l5 = ucu.borrowItem("S002", "E001", today);
        System.out.println("  " + l5);
        System.out.println("  The Library class did not need a single change - it only knows LibraryItem.");

        // ------------------------------------------------------------------
        heading("6. DATA INTEGRITY: illegal operations are blocked");
        tryIt("Borrow an item already on loan", () -> ucu.borrowItem("S002", "B001", today));
        tryIt("Return with a date before borrowing",
            () -> ucu.returnItem(l1.getLoanId(), today.minusDays(1)));

        long fine = ucu.returnItem(l2.getLoanId(), l2.getDueDate().plusDays(5));
        System.out.printf("  Grace returned the DVD 5 days late. Fine charged: UGX %,d%n", fine);
        tryIt("Return the same loan twice", () -> ucu.returnItem(l2.getLoanId(), today));

        fine = ucu.returnItem(l3.getLoanId(), l3.getDueDate().plusDays(4));
        System.out.printf("  Dr. Ruth returned 'Clean Code' 4 days late. Fine (50%% staff discount): UGX %,d%n", fine);

        Member grace = ucu.getMember("S001");
        System.out.printf("%n  Grace's balance: UGX %,d%n", grace.getFineBalance());
        tryIt("Pay a negative amount", () -> ucu.payFine("S001", -1000));
        tryIt("Overpay the fine", () -> ucu.payFine("S001", 999_999));
        System.out.printf("  Grace's balance is still: UGX %,d (nothing was changed)%n", grace.getFineBalance());
        long remaining = ucu.payFine("S001", 2000);
        System.out.printf("  Grace pays UGX 2,000 -> remaining balance UGX %,d%n", remaining);

        ucu.addItem(new Book("B003", "Algorithms", 2011, "Sedgewick", "9780321573513", 955));
        ucu.addItem(new Book("B004", "Design Patterns", 1994, "Gamma et al.", "9780201633610", 395));
        ucu.borrowItem("S001", "B003", today);
        ucu.borrowItem("S001", "B004", today);
        tryIt("Student borrowing a 4th item (limit 3)", () -> ucu.borrowItem("S001", "D001", today));
        tryIt("Withdraw a book that is on loan", () -> ucu.getItem("B003").withdraw());

        // ------------------------------------------------------------------
        heading("7. FINAL STATE");
        System.out.println(ucu.inventoryReport());
        System.out.println(ucu.memberReport());
        LocalDate checkDate = today.plusDays(30);
        System.out.println("\n  Overdue loans on " + checkDate + ":");
        for (Loan loan : ucu.getOverdueLoans(checkDate)) {
            System.out.println("    " + loan + " - " + loan.daysOverdue(checkDate) + " days overdue");
        }
        System.out.printf("%n  Total fines outstanding: UGX %,d%n", ucu.getTotalFinesOutstanding());
    }
}
