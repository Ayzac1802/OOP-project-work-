package bank;

/** Demonstration program for the presentation. */
public class Main {

    /** Runs something that SHOULD be refused and prints the reason. */
    static void tryIt(String description, Runnable action) {
        try {
            action.run();
            System.out.println("  [!] " + description + ": NOT blocked");
        } catch (BankException e) {
            System.out.println("  [blocked] " + description + " -> " + e.getMessage());
        }
    }

    public static void main(String[] args) {
        Bank bank = new Bank("UCU Community Bank");

        System.out.println("\n--- 1. Open accounts ---");
        Customer grace = new Customer("C001", "Achieng Grace", "0772123456");
        Customer brian = new Customer("C002", "Okello Brian", "0701987654");
        bank.addCustomer(grace);
        bank.addCustomer(brian);
        bank.openAccount(new SavingsAccount("SAV-001", grace, 50_000));
        bank.openAccount(new CurrentAccount("CUR-001", grace, 20_000));
        bank.openAccount(new SavingsAccount("SAV-002", brian, 15_000));
        System.out.println(bank.report());

        System.out.println("\n--- 2. Invalid data is rejected (encapsulation) ---");
        tryIt("Empty customer name", () -> new Customer("C009", "", "0772000000"));
        tryIt("Bad phone number", () -> new Customer("C009", "Jane", "12345"));
        tryIt("Savings opened with UGX 5,000", () -> new SavingsAccount("SAV-009", grace, 5_000));
        tryIt("Negative deposit", () -> bank.getAccount("SAV-001").deposit(-500));

        System.out.println("\n--- 3. Deposit, withdraw, transfer ---");
        bank.getAccount("SAV-001").deposit(30_000);
        bank.getAccount("CUR-001").withdraw(5_000);
        bank.transfer("SAV-001", "SAV-002", 25_000);
        System.out.println(bank.report());

        System.out.println("\n--- 4. Data integrity ---");
        tryIt("Savings below UGX 10,000", () -> bank.getAccount("SAV-002").withdraw(35_000));
        tryIt("Overdraw current account", () -> bank.getAccount("CUR-001").withdraw(1_000_000));
        tryIt("Transfer more than balance", () -> bank.transfer("CUR-001", "SAV-001", 99_000));
        tryIt("Close account with money", () -> bank.getAccount("CUR-001").close());
        System.out.println("  Balances unchanged:");
        System.out.println(bank.report());

        System.out.println("\n--- 5. Polymorphism: same call, different behaviour ---");
        for (String line : bank.runMonthEnd()) {
            System.out.println("  " + line);
        }
        System.out.println(bank.report());
    }
}
