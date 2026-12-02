/** Demonstration program for the presentation. */
public class Main {

    public static void main(String[] args) {
        Bank bank = new Bank("UCU Community Bank");

        System.out.println("--- 1. Creating objects ---");
        Customer grace = new Customer("C001", "Achieng Grace", "0772123456");
        Customer brian = new Customer("C002", "Okello Brian");      // overloaded constructor
        grace.describe();
        brian.describe();

        // Upcasting: Account references pointing to child objects
        Account sav1 = new SavingsAccount("SAV-001", grace, 50000);
        Account cur1 = new CurrentAccount("CUR-001", grace, 20000);
        Account sav2 = new SavingsAccount("SAV-002", brian, 15000);
        bank.addAccount(sav1);
        bank.addAccount(cur1);
        bank.addAccount(sav2);
        bank.printReport();

        System.out.println("\n--- 2. Validation: bad data is rejected ---");
        try {
            new Customer("C009", "", "0772000000");
        } catch (IllegalArgumentException e) {
            System.out.println("Rejected: " + e.getMessage());
        }
        try {
            grace.setPhone("12345");
        } catch (IllegalArgumentException e) {
            System.out.println("Rejected: " + e.getMessage());
        }
        System.out.println("Grace's phone is still " + grace.getPhone());
        try {
            new SavingsAccount("SAV-009", grace, 5000);
        } catch (IllegalArgumentException e) {
            System.out.println("Rejected: " + e.getMessage());
        }
        try {
            sav1.deposit(-500);
        } catch (IllegalArgumentException e) {
            System.out.println("Rejected: " + e.getMessage());
        }

        System.out.println("\n--- 3. Deposit, withdraw, transfer ---");
        sav1.deposit(30000);
        cur1.withdraw(5000);
        bank.transfer("SAV-001", "SAV-002", 25000);
        bank.printReport();

        System.out.println("\n--- 4. Data integrity: illegal operations are blocked ---");
        try {
            sav2.withdraw(35000);
        } catch (IllegalArgumentException e) {
            System.out.println("Rejected: " + e.getMessage());
        }
        try {
            cur1.withdraw(1000000);
        } catch (IllegalArgumentException e) {
            System.out.println("Rejected: " + e.getMessage());
        }
        try {
            bank.transfer("CUR-001", "SAV-001", 99000);
        } catch (IllegalArgumentException e) {
            System.out.println("Rejected: " + e.getMessage());
        }
        try {
            cur1.close();
        } catch (IllegalArgumentException e) {
            System.out.println("Rejected: " + e.getMessage());
        }
        System.out.println("Balances are unchanged:");
        bank.printReport();

        System.out.println("\n--- 5. Polymorphism: one call, different behaviour ---");
        bank.runMonthEnd();
        bank.printReport();
    }
}
