package bank;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * The Bank keeps all customers and accounts and is the entry point for the user.
 * It works with every account through the Account type only (no instanceof checks),
 * so new account types can be added without changing this class.
 */
public class Bank {

    private final String name;
    private final Map<String, Customer> customers = new LinkedHashMap<>();
    private final Map<String, Account> accounts = new LinkedHashMap<>();

    public Bank(String name) {
        if (name == null || name.trim().isEmpty()) {
            throw new InvalidDataException("Bank name cannot be empty.");
        }
        this.name = name.trim();
    }

    public String getName() { return name; }

    public void registerCustomer(Customer customer) {
        if (customer == null) {
            throw new InvalidDataException("Customer cannot be null.");
        }
        if (customers.containsKey(customer.getCustomerId())) {
            throw new InvalidDataException("Customer " + customer.getCustomerId() + " already exists.");
        }
        customers.put(customer.getCustomerId(), customer);
    }

    public void openAccount(Account account) {
        if (account == null) {
            throw new InvalidDataException("Account cannot be null.");
        }
        if (!customers.containsValue(account.getOwner())) {
            throw new InvalidDataException("Owner must be a registered customer.");
        }
        if (accounts.containsKey(account.getAccountNumber())) {
            throw new InvalidDataException("Account " + account.getAccountNumber() + " already exists.");
        }
        accounts.put(account.getAccountNumber(), account);
        account.getOwner().addAccount(account);
    }

    public Customer getCustomer(String customerId) {
        Customer c = customers.get(customerId);
        if (c == null) {
            throw new InvalidDataException("No customer with ID " + customerId + ".");
        }
        return c;
    }

    public Account getAccount(String accountNumber) {
        Account a = accounts.get(accountNumber);
        if (a == null) {
            throw new InvalidDataException("No account with number " + accountNumber + ".");
        }
        return a;
    }

    public List<Account> getAccounts() {
        return new ArrayList<>(accounts.values());
    }

    public void deposit(String accountNumber, long amount) {
        getAccount(accountNumber).deposit(amount);
    }

    public void withdraw(String accountNumber, long amount) {
        getAccount(accountNumber).withdraw(amount);
    }

    /** Moves money between two accounts. Everything is checked BEFORE any money moves. */
    public void transfer(String fromNumber, String toNumber, long amount) {
        Account from = getAccount(fromNumber);
        Account to = getAccount(toNumber);
        if (from == to) {
            throw new InvalidDataException("Cannot transfer to the same account.");
        }
        from.checkAmount(amount);
        from.checkActive();
        to.checkActive();
        from.checkFunds(amount);
        from.debit(amount, TransactionType.TRANSFER_OUT);
        to.credit(amount, TransactionType.TRANSFER_IN);
    }

    /** Polymorphism: each account applies its OWN month-end rule. */
    public List<String> runMonthEnd() {
        List<String> results = new ArrayList<>();
        for (Account account : accounts.values()) {
            results.add(account.applyMonthEnd());
        }
        return results;
    }

    public long getTotalDeposits() {
        long total = 0;
        for (Account a : accounts.values()) {
            total += a.getBalance();
        }
        return total;
    }

    public String report() {
        StringBuilder sb = new StringBuilder("=== " + name + ": " + accounts.size() + " accounts ===");
        for (Account a : accounts.values()) {
            sb.append("\n  ").append(a.describe());
        }
        sb.append(String.format("%n  Total money held: UGX %,d", getTotalDeposits()));
        return sb.toString();
    }
}
