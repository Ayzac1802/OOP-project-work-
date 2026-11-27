package bank;

/**
 * Savings account: must always keep at least UGX 10,000,
 * and earns 1% interest at the end of every month.
 */
public class SavingsAccount extends Account {

    public static final long MINIMUM_BALANCE = 10_000;
    public static final double MONTHLY_INTEREST_RATE = 0.01;

    public SavingsAccount(String accountNumber, Customer owner, long openingDeposit) {
        super(accountNumber, owner, openingDeposit);
    }

    @Override
    public String getAccountType() { return "Savings Account"; }

    @Override
    public long getMinimumBalance() { return MINIMUM_BALANCE; }

    @Override
    public String applyMonthEnd() {
        if (getStatus() != AccountStatus.ACTIVE) {
            return getAccountNumber() + ": skipped (" + getStatus() + ")";
        }
        long interest = Math.round(getBalance() * MONTHLY_INTEREST_RATE);
        if (interest > 0) {
            credit(interest, TransactionType.INTEREST);
        }
        return String.format("%s: interest of UGX %,d added", getAccountNumber(), interest);
    }
}
