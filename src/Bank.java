/**
 * The Bank holds the accounts in an array.
 * The array type is Account (the parent), so it can hold savings and current
 * accounts together - each one still behaves in its own way (polymorphism).
 */
public class Bank {

    private String name;
    private Account[] accounts;
    private int count;

    public Bank(String name) {
        this.name = name;
        this.accounts = new Account[50];
        this.count = 0;
    }

    public String getName() { return name; }

    public int getCount() { return count; }

    public void addAccount(Account account) {
        if (account == null) {
            throw new IllegalArgumentException("Account cannot be empty");
        }
        if (findAccount(account.getAccountNumber()) != null) {
            throw new IllegalArgumentException("Account " + account.getAccountNumber() + " already exists");
        }
        if (count == accounts.length) {
            throw new IllegalArgumentException("The bank is full");
        }
        accounts[count] = account;
        count++;
    }

    /** Returns the account with this number, or null if there is none. */
    public Account findAccount(String accountNumber) {
        for (int i = 0; i < count; i++) {
            if (accounts[i].getAccountNumber().equals(accountNumber)) {
                return accounts[i];
            }
        }
        return null;
    }

    public Account getAccount(String accountNumber) {
        Account account = findAccount(accountNumber);
        if (account == null) {
            throw new IllegalArgumentException("No account with number " + accountNumber);
        }
        return account;
    }

    /** Withdraw first: if it fails, the deposit never happens, so nothing changes. */
    public void transfer(String fromNumber, String toNumber, double amount) {
        Account from = getAccount(fromNumber);
        Account to = getAccount(toNumber);
        if (from == to) {
            throw new IllegalArgumentException("Cannot transfer to the same account");
        }
        if (to.isClosed()) {
            throw new IllegalArgumentException("Account " + toNumber + " is closed");
        }
        from.withdraw(amount);
        to.deposit(amount);
    }

    /** Polymorphism: the same call, monthEnd(), behaves differently for each account. */
    public void runMonthEnd() {
        for (int i = 0; i < count; i++) {
            if (!accounts[i].isClosed()) {
                accounts[i].monthEnd();
            }
        }
    }

    public void printReport() {
        System.out.println("=== " + name + " ===");
        double total = 0;
        for (int i = 0; i < count; i++) {
            accounts[i].describe();
            total = total + accounts[i].getBalance();
        }
        System.out.println("Total held: UGX " + total);
    }
}
