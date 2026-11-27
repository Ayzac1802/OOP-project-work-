package ucu.library;

/** A DVD. Short loan (3 days) and a higher fine (UGX 1,000 per day). */
public class DVD extends LibraryItem {

    private final int durationMinutes;
    private final String director;

    public DVD(String itemId, String title, int year, int durationMinutes, String director) {
        super(itemId, title, year);
        this.durationMinutes = Validator.requirePositive(durationMinutes, "Duration");
        this.director = Validator.requireText(director, "Director");
    }

    public int getDurationMinutes() { return durationMinutes; }

    public String getDirector() { return director; }

    @Override
    public int getLoanPeriodDays() { return 3; }

    @Override
    public int getDailyFineRate() { return 1000; }

    @Override
    public String getItemType() { return "DVD"; }

    @Override
    public String describe() {
        return super.describe() + ", " + durationMinutes + " min";
    }
}
