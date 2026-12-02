/**
 * Savings account: must always keep at least UGX 10,000
 * and earns 1% interest at the end of every month.
 */
public class SavingsAccount extends Account {

    public SavingsAccount(String accountNumber, Customer owner, double openingDeposit) {
        super(accountNumber, owner, openingDeposit);   // run the parent constructor
    }

    @Override
    public String getAccountType() {
        return "Savings Account";
    }

    @Override
    public double getMinimumBalance() {
        return 10000;
    }

    @Override
    public void monthEnd() {
        double interest = getBalance() * 0.01;
        deposit(interest);
        System.out.println(getAccountNumber() + ": interest of UGX " + interest + " added");
    }
}
