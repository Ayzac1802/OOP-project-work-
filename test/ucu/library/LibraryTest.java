package ucu.library;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * Automated tests for the UCU Library Management System.
 * Written in plain Java (no external libraries) so they run anywhere:
 *
 *   javac -d out src/ucu/library/*.java test/ucu/library/*.java
 *   java -cp out ucu.library.LibraryTest
 *
 * The test class is in the same package as the code so it can also check the
 * package-private methods.
 */
public class LibraryTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 5, 4);
    private static int passed = 0;
    private static final List<String> failures = new ArrayList<>();
    private static String currentGroup = "";

    // =====================================================================
    // Tiny testing framework
    // =====================================================================
    interface Test {
        void run() throws Exception;
    }

    static void group(String name) {
        currentGroup = name;
        System.out.println("\n" + name);
    }

    static void test(String name, Test body) {
        try {
            body.run();
            passed++;
            System.out.println("  PASS  " + name);
        } catch (Throwable t) {
            failures.add(currentGroup + " > " + name + " : " + t);
            System.out.println("  FAIL  " + name + "  -> " + t);
        }
    }

    static void assertTrue(boolean condition, String message) {
        if (!condition) {
            throw new AssertionError(message);
        }
    }

    static void assertEquals(Object expected, Object actual) {
        if (expected == null ? actual != null : !expected.equals(actual)) {
            throw new AssertionError("expected <" + expected + "> but was <" + actual + ">");
        }
    }

    static void assertThrows(Class<? extends Throwable> expected, Test body) {
        try {
            body.run();
        } catch (Throwable t) {
            if (expected.isInstance(t)) {
                return;
            }
            throw new AssertionError("expected " + expected.getSimpleName() + " but got " + t);
        }
        throw new AssertionError("expected " + expected.getSimpleName() + " but nothing was thrown");
    }

    // =====================================================================
    // Helpers
    // =====================================================================
    static Book makeBook(String id) {
        return new Book(id, "Clean Code", 2008, "Robert Martin", "9780132350884", 464);
    }

    static Student makeStudent(String id, String email) {
        return new Student(id, "Achieng Grace", email, "M24/001", "BSCS", 2);
    }

    static Staff makeStaff(String id, String email) {
        return new Staff(id, "Ruth Namutebi", email, "ST-1", "Computing");
    }

    /** A library with 4 books, 1 DVD, 1 student (S1) and 1 staff member (T1). */
    static Library setUpLibrary() {
        Library lib = new Library("UCU Library");
        for (String id : new String[] {"B1", "B2", "B3", "B4"}) {
            lib.addItem(makeBook(id));
        }
        lib.addItem(new DVD("D1", "Film", 2010, 90, "Dir"));
        lib.registerMember(makeStudent("S1", "s1@ucu.ac.ug"));
        lib.registerMember(makeStaff("T1", "t1@ucu.ac.ug"));
        return lib;
    }

    /** Gives student S1 a fine of UGX 2,000 (book returned 4 days late). */
    static Library libraryWithFine() {
        Library lib = setUpLibrary();
        Loan loan = lib.borrowItem("S1", "B1", TODAY);
        lib.returnItem(loan.getLoanId(), loan.getDueDate().plusDays(4));
        return lib;
    }

    /** New item type defined ONLY in the test - proves extensibility. */
    static class EBook extends LibraryItem {
        EBook(String id, String title, int year) { super(id, title, year); }
        @Override public int getLoanPeriodDays() { return 21; }
        @Override public int getDailyFineRate() { return 100; }
        @Override public String getItemType() { return "E-Book"; }
    }

    // =====================================================================
    // MILESTONE 2: Encapsulation & validation
    // =====================================================================
    static void encapsulationTests() {
        group("Milestone 2 - Encapsulation and Validation");

        test("valid book is created", () -> {
            Book b = makeBook("B1");
            assertEquals("Clean Code", b.getTitle());
            assertEquals(ItemStatus.AVAILABLE, b.getStatus());
        });
        test("empty title rejected", () ->
            assertThrows(InvalidDataException.class, () -> new Book("B1", "   ", 2008, "A", "1234567890", 10)));
        test("null title rejected", () ->
            assertThrows(InvalidDataException.class, () -> new Book("B1", null, 2008, "A", "1234567890", 10)));
        test("title setter validates and keeps old value", () -> {
            Book b = makeBook("B1");
            assertThrows(InvalidDataException.class, () -> b.setTitle(""));
            assertEquals("Clean Code", b.getTitle());
        });
        test("negative pages rejected", () ->
            assertThrows(InvalidDataException.class, () -> new Book("B1", "T", 2008, "A", "1234567890", -1)));
        test("future year rejected", () ->
            assertThrows(InvalidDataException.class, () -> new Book("B1", "T", 3000, "A", "1234567890", 10)));
        test("bad ISBN rejected", () ->
            assertThrows(InvalidDataException.class, () -> new Book("B1", "T", 2008, "A", "12345", 10)));
        test("empty member name rejected", () ->
            assertThrows(InvalidDataException.class, () -> new Student("S1", "", "a@ucu.ac.ug", "R", "BSIT", 1)));
        test("name with digits rejected", () ->
            assertThrows(InvalidDataException.class, () -> new Student("S1", "J0hn", "a@ucu.ac.ug", "R", "BSIT", 1)));
        test("invalid email rejected", () ->
            assertThrows(InvalidDataException.class, () -> new Student("S1", "John", "not-an-email", "R", "BSIT", 1)));
        test("invalid program rejected", () ->
            assertThrows(InvalidDataException.class, () -> new Student("S1", "John", "j@ucu.ac.ug", "R", "LAW", 1)));
        test("invalid year of study rejected", () ->
            assertThrows(InvalidDataException.class, () -> new Student("S1", "John", "j@ucu.ac.ug", "R", "BSIT", 9)));
        test("loans list cannot be modified from outside", () -> {
            Library lib = setUpLibrary();
            lib.borrowItem("S1", "B1", TODAY);
            Member s = lib.getMember("S1");
            assertThrows(UnsupportedOperationException.class, () -> s.getLoans().clear());
            assertEquals(1, s.getLoans().size());
        });
        test("abstract classes cannot be instantiated (checked by reflection)", () -> {
            assertTrue(java.lang.reflect.Modifier.isAbstract(LibraryItem.class.getModifiers()), "LibraryItem abstract");
            assertTrue(java.lang.reflect.Modifier.isAbstract(Member.class.getModifiers()), "Member abstract");
        });
    }

    // =====================================================================
    // MILESTONE 3: Inheritance
    // =====================================================================
    static void inheritanceTests() {
        group("Milestone 3 - Inheritance");

        test("Book, Magazine and DVD are LibraryItems", () -> {
            Object[] items = {makeBook("B1"), new Magazine("M1", "PC Mag", 2025, 1, "ZD"),
                              new DVD("D1", "Film", 2010, 90, "Dir")};
            for (Object o : items) {
                assertTrue(o instanceof LibraryItem, o + " is a LibraryItem");
            }
        });
        test("subclass reuses base-class validation", () ->
            assertThrows(InvalidDataException.class, () -> new DVD("D1", "", 2010, 90, "Dir")));
        test("Student and Staff are Members", () -> {
            assertTrue(makeStudent("S1", "a@ucu.ac.ug") instanceof Member, "Student");
            assertTrue(makeStaff("T1", "b@ucu.ac.ug") instanceof Member, "Staff");
        });
        test("describe() extends base version with super.describe()", () -> {
            String text = makeBook("B1").describe();
            assertTrue(text.contains("[Book]"), "has base part");
            assertTrue(text.contains("Robert Martin"), "has subclass part");
        });
    }

    // =====================================================================
    // MILESTONE 4: Polymorphism
    // =====================================================================
    static void polymorphismTests() {
        group("Milestone 4 - Polymorphism");

        LibraryItem[] items = {makeBook("B1"), new Magazine("M1", "M", 2025, 1, "P"), new DVD("D1", "D", 2010, 90, "X")};

        test("different loan periods from the same method", () -> {
            assertEquals(14, items[0].getLoanPeriodDays());
            assertEquals(7, items[1].getLoanPeriodDays());
            assertEquals(3, items[2].getLoanPeriodDays());
        });
        test("same method calculateFine(2), different results", () -> {
            assertEquals(1000L, items[0].calculateFine(2));
            assertEquals(600L, items[1].calculateFine(2));
            assertEquals(2000L, items[2].calculateFine(2));
        });
        test("fine is capped", () -> assertEquals(30000L, items[2].calculateFine(10_000)));
        test("staff get double loan period", () -> {
            Library lib = setUpLibrary();
            Loan s = lib.borrowItem("S1", "B1", TODAY);
            Loan t = lib.borrowItem("T1", "B2", TODAY);
            assertEquals(TODAY.plusDays(14), s.getDueDate());
            assertEquals(TODAY.plusDays(28), t.getDueDate());
        });
        test("introduce() is polymorphic", () -> {
            assertTrue(makeStudent("S1", "a@ucu.ac.ug").introduce().startsWith("Student"), "student");
            assertTrue(makeStaff("T1", "b@ucu.ac.ug").introduce().startsWith("Staff"), "staff");
        });
        test("new EBook subclass works without changing Library", () -> {
            Library lib = setUpLibrary();
            lib.addItem(new EBook("E1", "PDF Book", 2022));
            Loan loan = lib.borrowItem("S1", "E1", TODAY);
            assertEquals(TODAY.plusDays(21), loan.getDueDate());
            assertEquals(300L, lib.returnItem(loan.getLoanId(), loan.getDueDate().plusDays(3)));
        });
    }

    // =====================================================================
    // MILESTONE 5: Data integrity
    // =====================================================================
    static void dataIntegrityTests() {
        group("Milestone 5 - Data Integrity");

        // --- registration ---
        test("duplicate item ID rejected", () -> {
            Library lib = setUpLibrary();
            assertThrows(InvalidDataException.class, () -> lib.addItem(makeBook("B1")));
        });
        test("duplicate member ID rejected", () -> {
            Library lib = setUpLibrary();
            assertThrows(InvalidDataException.class, () -> lib.registerMember(makeStudent("S1", "other@ucu.ac.ug")));
        });
        test("duplicate email rejected", () -> {
            Library lib = setUpLibrary();
            assertThrows(InvalidDataException.class, () -> lib.registerMember(makeStudent("S2", "s1@ucu.ac.ug")));
        });
        test("unknown IDs rejected", () -> {
            Library lib = setUpLibrary();
            assertThrows(NotFoundException.class, () -> lib.borrowItem("NOPE", "B1", TODAY));
            assertThrows(NotFoundException.class, () -> lib.borrowItem("S1", "NOPE", TODAY));
            assertThrows(NotFoundException.class, () -> lib.returnItem("NOPE", TODAY));
        });

        // --- borrowing ---
        test("borrowing changes item and loan state", () -> {
            Library lib = setUpLibrary();
            Loan loan = lib.borrowItem("S1", "B1", TODAY);
            assertEquals(ItemStatus.ON_LOAN, lib.getItem("B1").getStatus());
            assertEquals(LoanStatus.ACTIVE, loan.getStatus());
            assertEquals(1, lib.getMember("S1").getActiveLoans().size());
        });
        test("cannot borrow an item already on loan", () -> {
            Library lib = setUpLibrary();
            lib.borrowItem("S1", "B1", TODAY);
            assertThrows(InvalidStateException.class, () -> lib.borrowItem("T1", "B1", TODAY));
        });
        test("student limit of 3 enforced", () -> {
            Library lib = setUpLibrary();
            lib.borrowItem("S1", "B1", TODAY);
            lib.borrowItem("S1", "B2", TODAY);
            lib.borrowItem("S1", "B3", TODAY);
            assertThrows(LimitExceededException.class, () -> lib.borrowItem("S1", "B4", TODAY));
        });
        test("suspended member cannot borrow", () -> {
            Library lib = setUpLibrary();
            lib.getMember("S1").suspend();
            assertThrows(InvalidStateException.class, () -> lib.borrowItem("S1", "B1", TODAY));
        });
        test("cannot suspend twice", () -> {
            Member s = makeStudent("S1", "a@ucu.ac.ug");
            s.suspend();
            assertThrows(InvalidStateException.class, s::suspend);
        });
        test("member with fines over UGX 5,000 is blocked", () -> {
            Library lib = setUpLibrary();
            Loan loan = lib.borrowItem("S1", "D1", TODAY);
            lib.returnItem(loan.getLoanId(), loan.getDueDate().plusDays(6));   // 6,000
            assertThrows(InvalidStateException.class, () -> lib.borrowItem("S1", "B1", TODAY));
        });

        // --- returning ---
        test("on-time return has no fine", () -> {
            Library lib = setUpLibrary();
            Loan loan = lib.borrowItem("S1", "B1", TODAY);
            assertEquals(0L, lib.returnItem(loan.getLoanId(), loan.getDueDate()));
            assertTrue(lib.getItem("B1").isAvailable(), "item available again");
        });
        test("late return is fined", () -> {
            Library lib = setUpLibrary();
            Loan loan = lib.borrowItem("S1", "B1", TODAY);
            assertEquals(1500L, lib.returnItem(loan.getLoanId(), loan.getDueDate().plusDays(3)));
            assertEquals(1500L, lib.getMember("S1").getFineBalance());
        });
        test("staff get 50% fine discount", () -> {
            Library lib = setUpLibrary();
            Loan loan = lib.borrowItem("T1", "B1", TODAY);
            assertEquals(1000L, lib.returnItem(loan.getLoanId(), loan.getDueDate().plusDays(4)));
        });
        test("cannot return the same loan twice", () -> {
            Library lib = setUpLibrary();
            Loan loan = lib.borrowItem("S1", "B1", TODAY);
            lib.returnItem(loan.getLoanId(), TODAY);
            assertThrows(InvalidStateException.class, () -> lib.returnItem(loan.getLoanId(), TODAY));
        });
        test("return date before borrow date rejected and nothing changes", () -> {
            Library lib = setUpLibrary();
            Loan loan = lib.borrowItem("S1", "B1", TODAY);
            assertThrows(InvalidDataException.class, () -> lib.returnItem(loan.getLoanId(), TODAY.minusDays(1)));
            assertTrue(loan.isActive(), "loan still active");
            assertEquals(ItemStatus.ON_LOAN, lib.getItem("B1").getStatus());
        });
        test("lost item charged maximum fine", () -> {
            Library lib = setUpLibrary();
            Loan loan = lib.borrowItem("S1", "D1", TODAY);
            assertEquals(30000L, lib.reportLost(loan.getLoanId(), TODAY));
            assertEquals(ItemStatus.LOST, lib.getItem("D1").getStatus());
            assertEquals(LoanStatus.LOST, loan.getStatus());
        });

        // --- illegal state transitions ---
        test("cannot check in an item that is available", () -> {
            Library lib = setUpLibrary();
            assertThrows(InvalidStateException.class, () -> lib.getItem("B1").checkIn());
        });
        test("cannot withdraw an item on loan", () -> {
            Library lib = setUpLibrary();
            lib.borrowItem("S1", "B1", TODAY);
            assertThrows(InvalidStateException.class, () -> lib.getItem("B1").withdraw());
        });
        test("withdrawn is a final state", () -> {
            Library lib = setUpLibrary();
            lib.getItem("B1").withdraw();
            assertThrows(InvalidStateException.class, () -> lib.borrowItem("S1", "B1", TODAY));
        });

        // --- payments ---
        test("partial and full payment", () -> {
            Library lib = libraryWithFine();
            assertEquals(1500L, lib.payFine("S1", 500));
            assertEquals(0L, lib.payFine("S1", 1500));
        });
        test("overpayment rejected and balance unchanged", () -> {
            Library lib = libraryWithFine();
            assertThrows(PaymentException.class, () -> lib.payFine("S1", 2001));
            assertEquals(2000L, lib.getMember("S1").getFineBalance());
        });
        test("zero payment rejected", () -> {
            Library lib = libraryWithFine();
            assertThrows(PaymentException.class, () -> lib.payFine("S1", 0));
        });
        test("negative payment rejected", () -> {
            Library lib = libraryWithFine();
            assertThrows(PaymentException.class, () -> lib.payFine("S1", -100));
        });
        test("payment with no fine rejected", () -> {
            Library lib = setUpLibrary();
            assertThrows(PaymentException.class, () -> lib.payFine("S1", 100));
        });
        test("balance never goes negative", () -> {
            Library lib = libraryWithFine();
            lib.payFine("S1", 2000);
            assertThrows(PaymentException.class, () -> lib.payFine("S1", 1));
            assertEquals(0L, lib.getMember("S1").getFineBalance());
        });

        // --- reports ---
        test("overdue report lists only overdue loans", () -> {
            Library lib = setUpLibrary();
            lib.borrowItem("S1", "B1", TODAY);
            lib.borrowItem("S1", "D1", TODAY);
            List<Loan> overdue = lib.getOverdueLoans(TODAY.plusDays(5));
            assertEquals(1, overdue.size());
            assertEquals("D1", overdue.get(0).getItem().getItemId());
        });
    }

    public static void main(String[] args) {
        encapsulationTests();
        inheritanceTests();
        polymorphismTests();
        dataIntegrityTests();

        System.out.println("\n----------------------------------------------------------------------");
        System.out.println("Ran " + (passed + failures.size()) + " tests: " + passed + " passed, "
            + failures.size() + " failed");
        if (!failures.isEmpty()) {
            failures.forEach(f -> System.out.println("FAILED: " + f));
            System.exit(1);
        }
        System.out.println("OK");
    }
}
