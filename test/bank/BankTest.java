package bank;

/**
 * Tests for the banking system, in plain Java (no JUnit needed).
 *   javac -d out src/bank/*.java test/bank/*.java
 *   java -cp out bank.BankTest
 */
public class BankTest {

    static int passed = 0;
    static int failed = 0;

    static void check(String name, boolean condition) {
        if (condition) {
            passed++;
            System.out.println("  PASS  " + name);
        } else {
            failed++;
            System.out.println("  FAIL  " + name);
        }
    }

    /** Returns true if the action throws a BankException. */
    static boolean refused(Runnable action) {
        try {
            action.run();
            return false;
        } catch (BankException e) {
            return true;
        }
    }

    /** Fresh bank: customer C1 with SAV-1 (50,000) and CUR-1 (20,000). */
    static Bank newBank() {
        Bank bank = new Bank("Test Bank");
        Customer c = new Customer("C1", "Achieng Grace", "0772123456");
        bank.addCustomer(c);
        bank.openAccount(new SavingsAccount("SAV-1", c, 50_000));
        bank.openAccount(new CurrentAccount("CUR-1", c, 20_000));
        return bank;
    }

    public static void main(String[] args) {
        Customer owner = new Customer("C1", "Grace", "0772123456");

        System.out.println("Encapsulation & validation");
        check("empty name refused", refused(() -> new Customer("C2", "", "0772123456")));
        check("bad phone refused", refused(() -> new Customer("C2", "John", "12345")));
        check("zero deposit refused", refused(() -> newBank().getAccount("SAV-1").deposit(0)));
        check("negative withdrawal refused", refused(() -> newBank().getAccount("CUR-1").withdraw(-5)));
        boolean readOnly;
        try {
            owner.getAccounts().clear();
            readOnly = false;
        } catch (UnsupportedOperationException e) {
            readOnly = true;
        }
        check("accounts list is read-only", readOnly);

        System.out.println("Inheritance");
        check("SavingsAccount is an Account", new SavingsAccount("S", owner, 10_000) instanceof Account);
        Account cur = new CurrentAccount("C", owner, 0);
        cur.deposit(1_000);                                     // deposit() comes from Account
        check("subclass reuses deposit()", cur.getBalance() == 1_000);

        System.out.println("Polymorphism");
        Bank b = newBank();
        b.runMonthEnd();
        check("savings earns 1% interest", b.getAccount("SAV-1").getBalance() == 50_500);
        check("current pays UGX 2,000 fee", b.getAccount("CUR-1").getBalance() == 18_000);

        System.out.println("Data integrity");
        check("savings opening deposit below 10,000 refused",
            refused(() -> new SavingsAccount("S", owner, 9_999)));
        Bank b2 = newBank();
        check("savings cannot go below 10,000", refused(() -> b2.getAccount("SAV-1").withdraw(40_001)));
        check("balance unchanged after refusal", b2.getAccount("SAV-1").getBalance() == 50_000);
        check("current cannot go negative", refused(() -> b2.getAccount("CUR-1").withdraw(20_001)));
        check("failed transfer changes nothing",
            refused(() -> b2.transfer("CUR-1", "SAV-1", 99_000))
            && b2.getAccount("CUR-1").getBalance() == 20_000
            && b2.getAccount("SAV-1").getBalance() == 50_000);
        b2.transfer("SAV-1", "CUR-1", 10_000);
        check("transfer moves money",
            b2.getAccount("SAV-1").getBalance() == 40_000 && b2.getAccount("CUR-1").getBalance() == 30_000);
        check("transfer to same account refused", refused(() -> b2.transfer("SAV-1", "SAV-1", 100)));
        check("cannot close account with money", refused(() -> b2.getAccount("CUR-1").close()));
        Bank b3 = newBank();
        Account c = b3.getAccount("CUR-1");
        c.withdraw(19_500);
        b3.runMonthEnd();
        check("fee never makes balance negative", c.getBalance() == 0);
        c.close();
        check("closed account refuses deposits", refused(() -> c.deposit(100)));
        check("cannot close twice", refused(c::close));
        check("duplicate account refused",
            refused(() -> b3.openAccount(new CurrentAccount("SAV-1", owner, 0))));

        System.out.println("\nRan " + (passed + failed) + " tests: " + passed + " passed, " + failed + " failed");
        if (failed > 0) {
            System.exit(1);
        }
    }
}
