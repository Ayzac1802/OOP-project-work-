package bank;

/** Savings account: keeps at least UGX 10,000 and earns 1% interest every month. */
public class SavingsAccount extends Account {

    public SavingsAccount(String accountNumber, Customer owner, long openingDeposit) {
        super(accountNumber, owner, openingDeposit);
    }

    @Override
    public String getAccountType() { return "Savings Account"; }

    @Override
    public long getMinimumBalance() { return 10_000; }

    @Override
    public String applyMonthEnd() {
        long interest = Math.round(getBalance() * 0.01);
        addInterest(interest);
        return String.format("%s: interest of UGX %,d added", getAccountNumber(), interest);
    }
}
