package ucu.library;

/**
 * A UCU staff member. Can borrow 10 items, for double the loan period,
 * and gets a 50% discount on fines.
 */
public class Staff extends Member {

    private final String staffNumber;
    private final String department;

    public Staff(String memberId, String name, String email, String staffNumber, String department) {
        super(memberId, name, email);
        this.staffNumber = Validator.requireText(staffNumber, "Staff number");
        this.department = Validator.requireText(department, "Department");
    }

    public String getStaffNumber() { return staffNumber; }

    public String getDepartment() { return department; }

    @Override
    public int getMaxItems() { return 10; }

    @Override
    public int getLoanPeriodMultiplier() { return 2; }

    @Override
    public double getFineDiscount() { return 0.5; }

    @Override
    public String getMemberType() { return "Staff"; }

    @Override
    public String introduce() {
        return super.introduce() + " [" + department + "]";
    }
}
