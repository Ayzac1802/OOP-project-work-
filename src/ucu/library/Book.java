package ucu.library;

/** A printed book. Borrowed for 14 days, UGX 500 per day late. */
public class Book extends LibraryItem {

    private final String author;
    private final String isbn;
    private final int pages;

    public Book(String itemId, String title, int year, String author, String isbn, int pages) {
        super(itemId, title, year);                          // REUSE parent constructor
        this.author = Validator.requireText(author, "Author");
        String digits = Validator.requireText(isbn, "ISBN").replace("-", "");
        if (!digits.matches("\\d{10}|\\d{13}")) {
            throw new InvalidDataException("ISBN must have 10 or 13 digits.");
        }
        this.isbn = digits;
        this.pages = Validator.requirePositive(pages, "Pages");
    }

    public String getAuthor() { return author; }

    public String getIsbn() { return isbn; }

    public int getPages() { return pages; }

    @Override
    public int getLoanPeriodDays() { return 14; }

    @Override
    public int getDailyFineRate() { return 500; }

    @Override
    public String getItemType() { return "Book"; }

    @Override
    public String describe() {
        return super.describe() + " by " + author;
    }
}
