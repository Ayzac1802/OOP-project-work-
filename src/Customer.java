/**
 * A bank customer.
 * The customer ID never changes, so it is private and final with a getter only.
 */
public class Customer {

    private final String customerId;
    private String name;
    private String phone;

    // Parameterised constructor
    public Customer(String customerId, String name, String phone) {
        if (customerId == null || customerId.trim().isEmpty()) {
            throw new IllegalArgumentException("Customer ID cannot be empty");
        }
        this.customerId = customerId;
        setName(name);        // reuse the validation in the setters
        setPhone(phone);
    }

    // Overloaded constructor: phone number not known yet
    public Customer(String customerId, String name) {
        this(customerId, name, "0700000000");
    }

    // ---------- getters ----------
    public String getCustomerId() { return customerId; }

    public String getName() { return name; }

    public String getPhone() { return phone; }

    // ---------- setters with validation ----------
    public void setName(String name) {
        if (name == null || name.trim().isEmpty()) {
            throw new IllegalArgumentException("Name cannot be empty");
        }
        this.name = name;
    }

    public void setPhone(String phone) {
        if (phone == null || phone.length() != 10 || !phone.startsWith("07")) {
            throw new IllegalArgumentException("Phone must be 10 digits starting with 07");
        }
        this.phone = phone;
    }

    public void describe() {
        System.out.println(name + " (" + customerId + "), phone " + phone);
    }
}
