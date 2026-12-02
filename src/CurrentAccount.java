/**
 * Current account: no minimum balance, no interest,
 * but a UGX 2,000 fee is charged at the end of every month.
 */
public class CurrentAccount extends Account {

    public CurrentAccount(String accountNumber, Customer owner, double openingDeposit) {
        super(accountNumber, owner, openingDeposit);
    }

    // Overloaded constructor: open with no money
    public CurrentAccount(String accountNumber, Customer owner) {
        super(accountNumber, owner);
    }

    @Override
    public String getAccountType() {
        return "Current Account";
    }

    @Override
    public void monthEnd() {
        double fee = 2000;
        if (getBalance() < fee) {
            fee = getBalance();           // never take the balance below zero
        }
        if (fee > 0) {
            withdraw(fee);
        }
        System.out.println(getAccountNumber() + ": fee of UGX " + fee + " charged");
    }
}
