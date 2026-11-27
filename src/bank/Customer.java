package bank;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** A bank customer. A customer can own several accounts. */
public class Customer {

    private final String customerId;
    private String name;
    private String phone;
    private final List<Account> accounts = new ArrayList<>();

    public Customer(String customerId, String name, String phone) {
        if (customerId == null || customerId.trim().isEmpty()) {
            throw new InvalidDataException("Customer ID cannot be empty.");
        }
        this.customerId = customerId.trim();
        setName(name);
        setPhone(phone);
    }

    public String getCustomerId() { return customerId; }

    public String getName() { return name; }

    public void setName(String name) {
        if (name == null || name.trim().isEmpty()) {
            throw new InvalidDataException("Name cannot be empty.");
        }
        if (!name.trim().matches("[A-Za-z .'-]+")) {
            throw new InvalidDataException("Name can only contain letters.");
        }
        this.name = name.trim();
    }

    public String getPhone() { return phone; }

    /** Ugandan mobile number: 10 digits starting with 07, e.g. 0772123456. */
    public void setPhone(String phone) {
        if (phone == null || !phone.trim().matches("07\\d{8}")) {
            throw new InvalidDataException("Phone must be 10 digits starting with 07.");
        }
        this.phone = phone.trim();
    }

    /** Read-only view of the customer's accounts. */
    public List<Account> getAccounts() {
        return Collections.unmodifiableList(accounts);
    }

    /** Package-private: only the Bank links accounts to customers. */
    void addAccount(Account account) {
        accounts.add(account);
    }

    public long getTotalBalance() {
        long total = 0;
        for (Account a : accounts) {
            total += a.getBalance();
        }
        return total;
    }

    @Override
    public String toString() {
        return name + " (" + customerId + ", " + phone + ") - " + accounts.size() + " account(s)";
    }
}
