package bank;

/** Current account: no minimum balance, no interest, UGX 2,000 monthly fee. */
public class CurrentAccount extends Account {

    public CurrentAccount(String accountNumber, Customer owner, long openingDeposit) {
        super(accountNumber, owner, openingDeposit);
    }

    @Override
    public String getAccountType() { return "Current Account"; }

    @Override
    public long getMinimumBalance() { return 0; }

    @Override
    public String applyMonthEnd() {
        long fee = chargeFee(2_000);
        return String.format("%s: fee of UGX %,d charged", getAccountNumber(), fee);
    }
}
