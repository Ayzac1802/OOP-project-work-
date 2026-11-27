package bank;

/**
 * Abstract base class for all bank accounts.
 *
 *            Account (abstract)
 *            /              \
 *   SavingsAccount      CurrentAccount
 *
 * Everything that is the same for every account is written ONCE here.
 * Subclasses only say what is different.
 */
public abstract class Account {

    private final String accountNumber;
    private final Customer owner;
    private long balance;          // private, and NO setter
    private boolean closed;        // private, and NO setter

    protected Account(String accountNumber, Customer owner, long openingDeposit) {
        if (accountNumber == null || accountNumber.trim().isEmpty()) {
            throw new BankException("Account number cannot be empty.");
        }
        if (owner == null) {
            throw new BankException("Account must have an owner.");
        }
        if (openingDeposit < getMinimumBalance()) {
            throw new BankException(String.format("A %s needs an opening deposit of at least UGX %,d.",
                getAccountType(), getMinimumBalance()));
        }
        this.accountNumber = accountNumber.trim();
        this.owner = owner;
        this.balance = openingDeposit;
        this.closed = false;
    }

    // ---------- getters only ----------
    public String getAccountNumber() { return accountNumber; }

    public Customer getOwner() { return owner; }

    public long getBalance() { return balance; }

    public boolean isClosed() { return closed; }

    // ---------- abstract methods: each account type decides ----------
    public abstract String getAccountType();

    /** The balance may never go below this amount. */
    public abstract long getMinimumBalance();

    /** What happens at the end of the month (interest or fee). */
    public abstract String applyMonthEnd();

    // ---------- shared behaviour, written once ----------
    public void deposit(long amount) {
        checkOpen();
        checkAmount(amount);
        balance += amount;
    }

    /** final: no subclass can override this and skip the checks. */
    public final void withdraw(long amount) {
        checkOpen();
        checkAmount(amount);
        if (balance - amount < getMinimumBalance()) {
            throw new BankException(String.format(
                "Insufficient funds in %s: balance UGX %,d, minimum UGX %,d.",
                accountNumber, balance, getMinimumBalance()));
        }
        balance -= amount;
    }

    public void close() {
        checkOpen();                                   // cannot close twice
        if (balance != 0) {
            throw new BankException(String.format(
                "Withdraw the remaining UGX %,d before closing %s.", balance, accountNumber));
        }
        closed = true;
    }

    public String describe() {
        return String.format("%-15s %-8s %-14s UGX %,9d %s",
            getAccountType(), accountNumber, owner.getName(), balance, closed ? "[CLOSED]" : "");
    }

    // ---------- protected helpers for subclasses (month-end) ----------
    protected final void addInterest(long amount) {
        balance += amount;
    }

    /** Takes a fee but never lets the balance go below zero. Returns what was taken. */
    protected final long chargeFee(long fee) {
        long taken = Math.min(fee, balance);
        balance -= taken;
        return taken;
    }

    // ---------- private checks ----------
    private void checkOpen() {
        if (closed) {
            throw new BankException("Account " + accountNumber + " is closed.");
        }
    }

    private void checkAmount(long amount) {
        if (amount <= 0) {
            throw new BankException("Amount must be greater than zero.");
        }
    }
}
