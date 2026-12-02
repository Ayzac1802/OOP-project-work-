/**
 * Tests for the banking system, in plain Java.
 *   javac -d out src/*.java test/*.java
 *   java -cp out BankTest
 */
public class BankTest {

    static int passed = 0;
    static int failed = 0;

    static void check(String testName, boolean condition) {
        if (condition) {
            passed++;
            System.out.println("PASS  " + testName);
        } else {
            failed++;
            System.out.println("FAIL  " + testName);
        }
    }

    /** A fresh bank for each test: SAV-1 with 50,000 and CUR-1 with 20,000. */
    static Bank newBank() {
        Bank bank = new Bank("Test Bank");
        Customer c = new Customer("C1", "Achieng Grace", "0772123456");
        bank.addAccount(new SavingsAccount("SAV-1", c, 50000));
        bank.addAccount(new CurrentAccount("CUR-1", c, 20000));
        return bank;
    }

    public static void main(String[] args) {
        Customer owner = new Customer("C1", "Grace", "0772123456");
        boolean refused;

        System.out.println("Encapsulation and validation");
        refused = false;
        try { new Customer("C2", "", "0772123456"); } catch (IllegalArgumentException e) { refused = true; }
        check("empty name refused", refused);

        refused = false;
        try { new Customer("C2", "John", "12345"); } catch (IllegalArgumentException e) { refused = true; }
        check("bad phone refused", refused);

        refused = false;
        try { owner.setPhone("abc"); } catch (IllegalArgumentException e) { refused = true; }
        check("bad setter value refused and old value kept", refused && owner.getPhone().equals("0772123456"));

        refused = false;
        try { newBank().getAccount("SAV-1").deposit(0); } catch (IllegalArgumentException e) { refused = true; }
        check("zero deposit refused", refused);

        refused = false;
        try { newBank().getAccount("CUR-1").withdraw(-5); } catch (IllegalArgumentException e) { refused = true; }
        check("negative withdrawal refused", refused);

        System.out.println("\nConstructors and overloading");
        Customer noPhone = new Customer("C3", "Brian");
        check("overloaded Customer constructor sets default phone", noPhone.getPhone().equals("0700000000"));
        CurrentAccount empty = new CurrentAccount("CUR-9", owner);
        check("overloaded CurrentAccount constructor starts at 0", empty.getBalance() == 0);

        System.out.println("\nInheritance");
        Account s = new SavingsAccount("S", owner, 10000);   // upcasting compiles because Savings IS an Account
        check("parent reference runs the child's method", s.getAccountType().equals("Savings Account"));
        empty.deposit(1000);                          // deposit() is inherited from Account
        check("subclass reuses deposit() from Account", empty.getBalance() == 1000);

        System.out.println("\nPolymorphism");
        Bank b = newBank();
        b.runMonthEnd();
        check("savings earns 1% interest", b.getAccount("SAV-1").getBalance() == 50500);
        check("current pays UGX 2,000 fee", b.getAccount("CUR-1").getBalance() == 18000);
        Account plain = new Account("BAS-1", owner, 5000);
        plain.monthEnd();
        check("parent version does nothing to the balance", plain.getBalance() == 5000);

        System.out.println("\nData integrity");
        refused = false;
        try { new SavingsAccount("S2", owner, 9999); } catch (IllegalArgumentException e) { refused = true; }
        check("savings opening deposit below 10,000 refused", refused);

        Bank b2 = newBank();
        refused = false;
        try { b2.getAccount("SAV-1").withdraw(40001); } catch (IllegalArgumentException e) { refused = true; }
        check("savings cannot go below 10,000 (balance unchanged)", refused && b2.getAccount("SAV-1").getBalance() == 50000);

        refused = false;
        try { b2.getAccount("CUR-1").withdraw(20001); } catch (IllegalArgumentException e) { refused = true; }
        check("current account cannot go negative", refused);

        refused = false;
        try { b2.transfer("CUR-1", "SAV-1", 99000); } catch (IllegalArgumentException e) { refused = true; }
        check("failed transfer changes nothing", refused
            && b2.getAccount("CUR-1").getBalance() == 20000 && b2.getAccount("SAV-1").getBalance() == 50000);

        b2.transfer("SAV-1", "CUR-1", 10000);
        check("transfer moves money",
            b2.getAccount("SAV-1").getBalance() == 40000 && b2.getAccount("CUR-1").getBalance() == 30000);

        refused = false;
        try { b2.transfer("SAV-1", "SAV-1", 100); } catch (IllegalArgumentException e) { refused = true; }
        check("transfer to the same account refused", refused);

        refused = false;
        try { b2.getAccount("CUR-1").close(); } catch (IllegalArgumentException e) { refused = true; }
        check("cannot close an account with money", refused);

        Bank b3 = newBank();
        Account c = b3.getAccount("CUR-1");
        c.withdraw(19500);
        b3.runMonthEnd();
        check("fee never makes the balance negative", c.getBalance() == 0);

        c.close();
        refused = false;
        try { c.deposit(100); } catch (IllegalArgumentException e) { refused = true; }
        check("closed account refuses deposits", refused);

        refused = false;
        try { c.close(); } catch (IllegalArgumentException e) { refused = true; }
        check("cannot close twice", refused);

        refused = false;
        try { b3.addAccount(new CurrentAccount("SAV-1", owner)); } catch (IllegalArgumentException e) { refused = true; }
        check("duplicate account number refused", refused);

        System.out.println("\nRan " + (passed + failed) + " tests: " + passed + " passed, " + failed + " failed");
    }
}
