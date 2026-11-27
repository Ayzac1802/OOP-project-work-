package bank;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** A bank customer. One customer can own many accounts. */
public class Customer {

    private final String customerId;
    private String name;
    private String phone;
    private final List<Account> accounts = new ArrayList<>();

    public Customer(String customerId, String name, String phone) {
        if (customerId == null || customerId.trim().isEmpty()) {
            throw new BankException("Customer ID cannot be empty.");
        }
        this.customerId = customerId.trim();
        setName(name);
        setPhone(phone);
    }

    public String getCustomerId() { return customerId; }

    public String getName() { return name; }

    public void setName(String name) {
        if (name == null || name.trim().isEmpty()) {
            throw new BankException("Name cannot be empty.");
        }
        this.name = name.trim();
    }

    public String getPhone() { return phone; }

    /** Ugandan mobile number: 10 digits starting with 07, e.g. 0772123456. */
    public void setPhone(String phone) {
        if (phone == null || !phone.matches("07\\d{8}")) {
            throw new BankException("Phone must be 10 digits starting with 07.");
        }
        this.phone = phone;
    }

    /** Read-only list: nobody outside can add or remove accounts. */
    public List<Account> getAccounts() {
        return Collections.unmodifiableList(accounts);
    }

    /** Package-private: only the Bank links an account to its owner. */
    void addAccount(Account account) {
        accounts.add(account);
    }

    @Override
    public String toString() {
        return name + " (" + customerId + ")";
    }
}
