package bank;

/**
 * Current account: no minimum balance and no interest,
 * but a monthly ledger fee of UGX 2,000 is charged.
 */
public class CurrentAccount extends Account {

    public static final long MONTHLY_FEE = 2_000;

    public CurrentAccount(String accountNumber, Customer owner, long openingDeposit) {
        super(accountNumber, owner, openingDeposit);
    }

    @Override
    public String getAccountType() { return "Current Account"; }

    @Override
    public long getMinimumBalance() { return 0; }

    @Override
    public String applyMonthEnd() {
        if (getStatus() != AccountStatus.ACTIVE) {
            return getAccountNumber() + ": skipped (" + getStatus() + ")";
        }
        long fee = Math.min(MONTHLY_FEE, getBalance());    // never takes the balance below zero
        if (fee > 0) {
            debit(fee, TransactionType.FEE);
        }
        return String.format("%s: ledger fee of UGX %,d charged", getAccountNumber(), fee);
    }
}
