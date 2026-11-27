package ucu.library;

/** A magazine issue. Borrowed for 7 days, UGX 300 per day late. */
public class Magazine extends LibraryItem {

    private final int issueNumber;
    private final String publisher;

    public Magazine(String itemId, String title, int year, int issueNumber, String publisher) {
        super(itemId, title, year);
        this.issueNumber = Validator.requirePositive(issueNumber, "Issue number");
        this.publisher = Validator.requireText(publisher, "Publisher");
    }

    public int getIssueNumber() { return issueNumber; }

    public String getPublisher() { return publisher; }

    @Override
    public int getLoanPeriodDays() { return 7; }

    @Override
    public int getDailyFineRate() { return 300; }

    @Override
    public String getItemType() { return "Magazine"; }

    @Override
    public String describe() {
        return super.describe() + ", issue #" + issueNumber;
    }
}
