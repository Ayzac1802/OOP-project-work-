package bank;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * The Bank keeps all customers and accounts.
 * It only ever uses the Account type (never "instanceof SavingsAccount"),
 * so new account types can be added without changing this class.
 */
public class Bank {

    private final String name;
    private final Map<String, Customer> customers = new LinkedHashMap<>();
    private final Map<String, Account> accounts = new LinkedHashMap<>();

    public Bank(String name) {
        this.name = name;
    }

    public void addCustomer(Customer customer) {
        if (customers.containsKey(customer.getCustomerId())) {
            throw new BankException("Customer " + customer.getCustomerId() + " already exists.");
        }
        customers.put(customer.getCustomerId(), customer);
    }

    public void openAccount(Account account) {
        if (!customers.containsValue(account.getOwner())) {
            throw new BankException("Owner must be a registered customer.");
        }
        if (accounts.containsKey(account.getAccountNumber())) {
            throw new BankException("Account " + account.getAccountNumber() + " already exists.");
        }
        accounts.put(account.getAccountNumber(), account);
        account.getOwner().addAccount(account);
    }

    public Account getAccount(String accountNumber) {
        Account account = accounts.get(accountNumber);
        if (account == null) {
            throw new BankException("No account with number " + accountNumber + ".");
        }
        return account;
    }

    /** Withdraw first: if it fails, nothing has changed and the deposit never happens. */
    public void transfer(String fromNumber, String toNumber, long amount) {
        Account from = getAccount(fromNumber);
        Account to = getAccount(toNumber);
        if (from == to) {
            throw new BankException("Cannot transfer to the same account.");
        }
        if (to.isClosed()) {
            throw new BankException("Account " + toNumber + " is closed.");
        }
        from.withdraw(amount);
        to.deposit(amount);
    }

    /** POLYMORPHISM: the same call does something different for each account type. */
    public List<String> runMonthEnd() {
        List<String> results = new ArrayList<>();
        for (Account account : accounts.values()) {
            if (!account.isClosed()) {
                results.add(account.applyMonthEnd());
            }
        }
        return results;
    }

    public String report() {
        StringBuilder sb = new StringBuilder("=== " + name + " ===");
        long total = 0;
        for (Account account : accounts.values()) {
            sb.append("\n  ").append(account.describe());
            total += account.getBalance();
        }
        sb.append(String.format("%n  Total held: UGX %,d", total));
        return sb.toString();
    }
}
