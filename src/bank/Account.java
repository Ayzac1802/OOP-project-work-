package bank;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Abstract base class for all bank accounts.
 *
 *            Account (abstract)
 *            /              \
 *   SavingsAccount      CurrentAccount
 *
 * Everything that is the same for every account (number, owner, balance,
 * status, deposit, withdraw, history) is written ONCE here.
 * Subclasses only say what is different (minimum balance, month-end rule).
 */
public abstract class Account {

    private final String accountNumber;
    private final Customer owner;
    private long balance;                  // never changed directly from outside
    private AccountStatus status;
    private final List<Transaction> transactions = new ArrayList<>();

    protected Account(String accountNumber, Customer owner, long openingDeposit) {
        if (accountNumber == null || accountNumber.trim().isEmpty()) {
            throw new InvalidDataException("Account number cannot be empty.");
        }
        if (owner == null) {
            throw new InvalidDataException("Account must have an owner.");
        }
        if (openingDeposit < getMinimumBalance()) {
            throw new InvalidDataException(String.format(
                "Opening deposit for a %s must be at least UGX %,d.", getAccountType(), getMinimumBalance()));
        }
        this.accountNumber = accountNumber.trim();
        this.owner = owner;
        this.status = AccountStatus.ACTIVE;
        this.balance = 0;
        if (openingDeposit > 0) {
            credit(openingDeposit, TransactionType.DEPOSIT);
        }
    }

    // ---------------- getters (no setters for balance or status) ----------------
    public String getAccountNumber() { return accountNumber; }

    public Customer getOwner() { return owner; }

    public long getBalance() { return balance; }

    public AccountStatus getStatus() { return status; }

    public List<Transaction> getTransactions() {
        return Collections.unmodifiableList(transactions);
    }

    // ---------------- abstract methods: each account type decides ----------------
    /** e.g. "Savings Account". */
    public abstract String getAccountType();

    /** The balance may never go below this amount. */
    public abstract long getMinimumBalance();

    /** What happens at the end of every month (interest, fees ...). Returns a short message. */
    public abstract String applyMonthEnd();

    // ---------------- public operations ----------------
    public void deposit(long amount) {
        checkAmount(amount);
        checkActive();
        credit(amount, TransactionType.DEPOSIT);
    }

    /** final: subclasses cannot change the withdraw rules, so they cannot break them. */
    public final void withdraw(long amount) {
        checkAmount(amount);
        checkActive();
        checkFunds(amount);
        debit(amount, TransactionType.WITHDRAWAL);
    }

    public void freeze() { changeStatus(AccountStatus.FROZEN); }

    public void unfreeze() { changeStatus(AccountStatus.ACTIVE); }

    public void close() {
        if (balance != 0) {
            throw new AccountStateException(String.format(
                "Account %s still has UGX %,d. Withdraw it before closing.", accountNumber, balance));
        }
        changeStatus(AccountStatus.CLOSED);
    }

    public String describe() {
        return String.format("%-15s %s  owner: %-14s balance: UGX %,10d  [%s]",
            getAccountType(), accountNumber, owner.getName(), balance, status);
    }

    @Override
    public String toString() {
        return describe();
    }

    // ---------------- protected helpers for subclasses ----------------
    /** Adds money and records it. Only used after all checks have passed. */
    protected final void credit(long amount, TransactionType type) {
        balance += amount;
        transactions.add(new Transaction(type, amount, balance));
    }

    /** Removes money and records it. Refuses to go below zero, whatever happens. */
    protected final void debit(long amount, TransactionType type) {
        if (amount > balance) {
            throw new InsufficientFundsException("Balance cannot go below zero.");
        }
        balance -= amount;
        transactions.add(new Transaction(type, amount, balance));
    }

    // ---------------- checks (package-private so Bank.transfer can reuse them) ----------------
    void checkAmount(long amount) {
        if (amount <= 0) {
            throw new InvalidDataException("Amount must be greater than zero.");
        }
    }

    void checkActive() {
        if (status != AccountStatus.ACTIVE) {
            throw new AccountStateException("Account " + accountNumber + " is " + status + ".");
        }
    }

    void checkFunds(long amount) {
        if (balance - amount < getMinimumBalance()) {
            throw new InsufficientFundsException(String.format(
                "Cannot withdraw UGX %,d from %s: balance UGX %,d, minimum balance UGX %,d.",
                amount, accountNumber, balance, getMinimumBalance()));
        }
    }

    private void changeStatus(AccountStatus next) {
        if (!status.canChangeTo(next)) {
            throw new AccountStateException(
                "Account " + accountNumber + " cannot go from " + status + " to " + next + ".");
        }
        status = next;
    }
}
