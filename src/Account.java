/**
 * The parent class for all bank accounts.
 * deposit(), withdraw() and close() are written once here and reused by every
 * kind of account. The balance is private, so even subclasses must use these
 * methods to change it.
 */
public class Account {

    private final String accountNumber;   // read-only: getter, no setter
    private Customer owner;
    private double balance;               // getter only, no setter
    private boolean closed;

    // Parameterised constructor
    public Account(String accountNumber, Customer owner, double openingDeposit) {
        if (accountNumber == null || accountNumber.trim().isEmpty()) {
            throw new IllegalArgumentException("Account number cannot be empty");
        }
        if (owner == null) {
            throw new IllegalArgumentException("Account must have an owner");
        }
        if (openingDeposit < getMinimumBalance()) {
            throw new IllegalArgumentException(
                "Opening deposit must be at least UGX " + getMinimumBalance());
        }
        this.accountNumber = accountNumber;
        this.owner = owner;
        this.balance = openingDeposit;
        this.closed = false;
    }

    // Overloaded constructor: open with no money (constructor chaining)
    public Account(String accountNumber, Customer owner) {
        this(accountNumber, owner, 0);
    }

    // ---------- getters ----------
    public String getAccountNumber() { return accountNumber; }

    public Customer getOwner() { return owner; }

    public double getBalance() { return balance; }

    public boolean isClosed() { return closed; }

    // ---------- methods the subclasses override ----------
    public String getAccountType() {
        return "Basic Account";
    }

    public double getMinimumBalance() {
        return 0;
    }

    public void monthEnd() {
        System.out.println(accountNumber + ": no month-end action");
    }

    // ---------- shared behaviour, written once ----------
    public void deposit(double amount) {
        checkOpen();
        if (amount <= 0) {
            throw new IllegalArgumentException("Deposit must be greater than zero");
        }
        balance = balance + amount;
    }

    public void withdraw(double amount) {
        checkOpen();
        if (amount <= 0) {
            throw new IllegalArgumentException("Withdrawal must be greater than zero");
        }
        if (balance - amount < getMinimumBalance()) {
            throw new IllegalArgumentException("Insufficient funds in " + accountNumber
                + ": balance UGX " + balance + ", minimum UGX " + getMinimumBalance());
        }
        balance = balance - amount;
    }

    public void close() {
        checkOpen();
        if (balance != 0) {
            throw new IllegalArgumentException("Withdraw all money before closing " + accountNumber);
        }
        closed = true;
    }

    public void describe() {
        String state = "";
        if (closed) {
            state = " [CLOSED]";
        }
        System.out.println(getAccountType() + " " + accountNumber + " - "
            + owner.getName() + " - UGX " + balance + state);
    }

    // Private helper: only this class uses it
    private void checkOpen() {
        if (closed) {
            throw new IllegalArgumentException("Account " + accountNumber + " is closed");
        }
    }
}
