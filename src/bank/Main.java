package bank;

/** Demonstration program used during the presentation. */
public class Main {

    interface Action {
        void run();
    }

    static void heading(String text) {
        System.out.println("\n========== " + text + " ==========");
    }

    /** Runs something that SHOULD be refused and shows the error message. */
    static void tryIt(String description, Action action) {
        try {
            action.run();
            System.out.println("  [!] " + description + ": NOT blocked");
        } catch (BankException e) {
            System.out.println("  [blocked] " + description + " -> "
                + e.getClass().getSimpleName() + ": " + e.getMessage());
        }
    }

    public static void main(String[] args) {
        Bank bank = new Bank("UCU Community Bank");

        heading("1. Customers and accounts");
        Customer grace = new Customer("C001", "Achieng Grace", "0772123456");
        Customer brian = new Customer("C002", "Okello Brian", "0701987654");
        bank.registerCustomer(grace);
        bank.registerCustomer(brian);

        bank.openAccount(new SavingsAccount("SAV-001", grace, 50_000));
        bank.openAccount(new CurrentAccount("CUR-001", grace, 20_000));
        bank.openAccount(new SavingsAccount("SAV-002", brian, 15_000));
        System.out.println(bank.report());

        heading("2. Encapsulation: invalid data is rejected");
        tryIt("Customer with empty name", () -> new Customer("C009", "  ", "0772000000"));
        tryIt("Customer with bad phone", () -> new Customer("C009", "Jane", "12345"));
        tryIt("Savings opened with UGX 5,000", () -> new SavingsAccount("SAV-009", grace, 5_000));
        tryIt("Deposit a negative amount", () -> bank.deposit("SAV-001", -500));
        tryIt("Duplicate account number", () -> bank.openAccount(new CurrentAccount("CUR-001", brian, 0)));
        System.out.println("  (balance has no setter: account.setBalance(...) does not compile)");

        heading("3. Deposits, withdrawals, transfers");
        bank.deposit("SAV-001", 30_000);
        bank.withdraw("CUR-001", 5_000);
        bank.transfer("SAV-001", "SAV-002", 25_000);
        System.out.println(bank.report());

        heading("4. Data integrity: illegal operations are blocked");
        tryIt("Savings below UGX 10,000 minimum", () -> bank.withdraw("SAV-002", 35_000));
        tryIt("Overdraw current account", () -> bank.withdraw("CUR-001", 1_000_000));
        tryIt("Transfer to the same account", () -> bank.transfer("SAV-001", "SAV-001", 100));
        bank.getAccount("SAV-002").freeze();
        tryIt("Deposit into a FROZEN account", () -> bank.deposit("SAV-002", 1_000));
        tryIt("Transfer into a FROZEN account", () -> bank.transfer("CUR-001", "SAV-002", 1_000));
        tryIt("Freeze an account that is already frozen", () -> bank.getAccount("SAV-002").freeze());
        tryIt("Close an account that still has money", () -> bank.getAccount("CUR-001").close());
        bank.getAccount("SAV-002").unfreeze();
        System.out.println("  Balances after all the blocked operations are unchanged:");
        System.out.println(bank.report());

        heading("5. Polymorphism: one call, different behaviour");
        for (String line : bank.runMonthEnd()) {
            System.out.println("  " + line);
        }
        System.out.println();
        for (Account a : bank.getAccounts()) {
            System.out.printf("  %-15s minimum balance UGX %,d%n", a.getAccountType(), a.getMinimumBalance());
        }

        heading("6. Statement for CUR-001");
        for (Transaction t : bank.getAccount("CUR-001").getTransactions()) {
            System.out.println("  " + t);
        }
        System.out.printf("%n  Grace's total across all accounts: UGX %,d%n", grace.getTotalBalance());
    }
}
