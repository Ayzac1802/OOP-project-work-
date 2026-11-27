package bank;

import java.util.ArrayList;
import java.util.List;

/**
 * Tests for the banking system, written in plain Java (no external libraries).
 *   javac -d out src/bank/*.java test/bank/*.java
 *   java -cp out bank.BankTest
 */
public class BankTest {

    private static int passed = 0;
    private static final List<String> failures = new ArrayList<>();

    // ---------------- tiny test helpers ----------------
    interface Test {
        void run();
    }

    static void test(String name, Test body) {
        try {
            body.run();
            passed++;
            System.out.println("  PASS  " + name);
        } catch (Throwable t) {
            failures.add(name + " : " + t);
            System.out.println("  FAIL  " + name + " -> " + t);
        }
    }

    static void assertEquals(Object expected, Object actual) {
        if (!expected.equals(actual)) {
            throw new AssertionError("expected <" + expected + "> but was <" + actual + ">");
        }
    }

    static void assertTrue(boolean condition, String message) {
        if (!condition) {
            throw new AssertionError(message);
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

    /** Fresh bank: customer C1 with SAV-1 (50,000) and CUR-1 (20,000). */
    static Bank newBank() {
        Bank bank = new Bank("Test Bank");
        Customer c = new Customer("C1", "Achieng Grace", "0772123456");
        bank.registerCustomer(c);
        bank.openAccount(new SavingsAccount("SAV-1", c, 50_000));
        bank.openAccount(new CurrentAccount("CUR-1", c, 20_000));
        return bank;
    }

    public static void main(String[] args) {
        Customer owner = new Customer("C1", "Achieng Grace", "0772123456");

        System.out.println("\nMilestone 2 - Encapsulation and validation");
        test("valid customer is created", () -> assertEquals("Achieng Grace", owner.getName()));
        test("empty name rejected", () ->
            assertThrows(InvalidDataException.class, () -> new Customer("C2", " ", "0772123456")));
        test("name with digits rejected", () ->
            assertThrows(InvalidDataException.class, () -> new Customer("C2", "J0hn", "0772123456")));
        test("bad phone rejected", () ->
            assertThrows(InvalidDataException.class, () -> new Customer("C2", "John", "12345")));
        test("setter keeps old value when new value is invalid", () -> {
            Customer c = new Customer("C2", "John", "0772123456");
            assertThrows(InvalidDataException.class, () -> c.setPhone("abc"));
            assertEquals("0772123456", c.getPhone());
        });
        test("zero deposit rejected", () ->
            assertThrows(InvalidDataException.class, () -> newBank().deposit("SAV-1", 0)));
        test("negative deposit rejected", () ->
            assertThrows(InvalidDataException.class, () -> newBank().deposit("SAV-1", -100)));
        test("negative withdrawal rejected", () ->
            assertThrows(InvalidDataException.class, () -> newBank().withdraw("CUR-1", -100)));
        test("transaction history cannot be modified from outside", () -> {
            Account a = newBank().getAccount("SAV-1");
            assertThrows(UnsupportedOperationException.class, () -> a.getTransactions().clear());
        });

        System.out.println("\nMilestone 3 - Inheritance");
        test("both account types are Accounts", () -> {
            assertTrue(new SavingsAccount("S", owner, 10_000) instanceof Account, "savings");
            assertTrue(new CurrentAccount("C", owner, 0) instanceof Account, "current");
        });
        test("subclasses reuse base-class validation", () ->
            assertThrows(InvalidDataException.class, () -> new CurrentAccount("", owner, 0)));
        test("subclasses reuse deposit() from the base class", () -> {
            Account a = new CurrentAccount("C", owner, 0);
            a.deposit(1_000);
            assertEquals(1_000L, a.getBalance());
        });

        System.out.println("\nMilestone 4 - Polymorphism");
        test("different minimum balances", () -> {
            assertEquals(10_000L, new SavingsAccount("S", owner, 10_000).getMinimumBalance());
            assertEquals(0L, new CurrentAccount("C", owner, 0).getMinimumBalance());
        });
        test("month end: savings earns 1% interest", () -> {
            Bank b = newBank();
            b.runMonthEnd();
            assertEquals(50_500L, b.getAccount("SAV-1").getBalance());
        });
        test("month end: current pays UGX 2,000 fee", () -> {
            Bank b = newBank();
            b.runMonthEnd();
            assertEquals(18_000L, b.getAccount("CUR-1").getBalance());
        });
        test("new account type works without changing Bank", () -> {
            class FixedDeposit extends Account {
                FixedDeposit(String n, Customer c, long d) { super(n, c, d); }
                public String getAccountType() { return "Fixed Deposit"; }
                public long getMinimumBalance() { return 100_000; }
                public String applyMonthEnd() { credit(1_000, TransactionType.INTEREST); return "ok"; }
            }
            Bank b = newBank();
            b.openAccount(new FixedDeposit("FD-1", b.getCustomer("C1"), 100_000));
            b.runMonthEnd();
            assertEquals(101_000L, b.getAccount("FD-1").getBalance());
            assertThrows(InsufficientFundsException.class, () -> b.withdraw("FD-1", 5_000));
        });

        System.out.println("\nMilestone 5 - Data integrity");
        test("savings opening deposit below minimum rejected", () ->
            assertThrows(InvalidDataException.class, () -> new SavingsAccount("S", owner, 9_999)));
        test("savings cannot go below UGX 10,000", () -> {
            Bank b = newBank();
            assertThrows(InsufficientFundsException.class, () -> b.withdraw("SAV-1", 40_001));
            assertEquals(50_000L, b.getAccount("SAV-1").getBalance());
        });
        test("savings can go down to exactly UGX 10,000", () -> {
            Bank b = newBank();
            b.withdraw("SAV-1", 40_000);
            assertEquals(10_000L, b.getAccount("SAV-1").getBalance());
        });
        test("current account cannot go negative", () -> {
            Bank b = newBank();
            assertThrows(InsufficientFundsException.class, () -> b.withdraw("CUR-1", 20_001));
        });
        test("month-end fee never makes balance negative", () -> {
            Bank b = newBank();
            b.withdraw("CUR-1", 19_500);
            b.runMonthEnd();
            assertEquals(0L, b.getAccount("CUR-1").getBalance());
        });
        test("transfer moves money and records both sides", () -> {
            Bank b = newBank();
            b.transfer("SAV-1", "CUR-1", 10_000);
            assertEquals(40_000L, b.getAccount("SAV-1").getBalance());
            assertEquals(30_000L, b.getAccount("CUR-1").getBalance());
            assertEquals(TransactionType.TRANSFER_IN,
                b.getAccount("CUR-1").getTransactions().get(1).getType());
        });
        test("failed transfer changes nothing", () -> {
            Bank b = newBank();
            assertThrows(InsufficientFundsException.class, () -> b.transfer("CUR-1", "SAV-1", 50_000));
            assertEquals(20_000L, b.getAccount("CUR-1").getBalance());
            assertEquals(50_000L, b.getAccount("SAV-1").getBalance());
        });
        test("transfer to same account rejected", () ->
            assertThrows(InvalidDataException.class, () -> newBank().transfer("SAV-1", "SAV-1", 100)));
        test("frozen account rejects deposits and transfers", () -> {
            Bank b = newBank();
            b.getAccount("CUR-1").freeze();
            assertThrows(AccountStateException.class, () -> b.deposit("CUR-1", 100));
            assertThrows(AccountStateException.class, () -> b.transfer("SAV-1", "CUR-1", 100));
            assertEquals(50_000L, b.getAccount("SAV-1").getBalance());
        });
        test("cannot freeze twice", () -> {
            Account a = newBank().getAccount("CUR-1");
            a.freeze();
            assertThrows(AccountStateException.class, a::freeze);
        });
        test("cannot close account with money in it", () ->
            assertThrows(AccountStateException.class, () -> newBank().getAccount("CUR-1").close()));
        test("closed is final", () -> {
            Account a = newBank().getAccount("CUR-1");
            a.withdraw(20_000);
            a.close();
            assertThrows(AccountStateException.class, a::unfreeze);
            assertThrows(AccountStateException.class, () -> a.deposit(100));
        });
        test("duplicate customer and account rejected", () -> {
            Bank b = newBank();
            assertThrows(InvalidDataException.class,
                () -> b.registerCustomer(new Customer("C1", "Other", "0700000000")));
            assertThrows(InvalidDataException.class,
                () -> b.openAccount(new CurrentAccount("CUR-1", b.getCustomer("C1"), 0)));
        });
        test("account owner must be registered", () -> {
            Customer stranger = new Customer("X", "Stranger", "0700000000");
            assertThrows(InvalidDataException.class,
                () -> newBank().openAccount(new CurrentAccount("CUR-9", stranger, 0)));
        });
        test("unknown account number rejected", () ->
            assertThrows(InvalidDataException.class, () -> newBank().deposit("NOPE", 100)));

        System.out.println("\n--------------------------------------------");
        System.out.println("Ran " + (passed + failures.size()) + " tests: " + passed + " passed, "
            + failures.size() + " failed");
        if (!failures.isEmpty()) {
            System.exit(1);
        }
        System.out.println("OK");
    }
}
