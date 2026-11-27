package ucu.library;

import java.util.Arrays;
import java.util.List;

/** A UCU student. Can borrow up to 3 items for the normal loan period. */
public class Student extends Member {

    public static final List<String> VALID_PROGRAMS = Arrays.asList("BSIT", "BSCS", "BSDS", "BSECE");

    private final String regNumber;
    private final String program;
    private final int yearOfStudy;

    public Student(String memberId, String name, String email,
                   String regNumber, String program, int yearOfStudy) {
        super(memberId, name, email);
        this.regNumber = Validator.requireText(regNumber, "Registration number");
        String prog = Validator.requireText(program, "Program").toUpperCase();
        if (!VALID_PROGRAMS.contains(prog)) {
            throw new InvalidDataException("Unknown program '" + prog + "'.");
        }
        this.program = prog;
        if (yearOfStudy < 1 || yearOfStudy > 5) {
            throw new InvalidDataException("Year of study must be between 1 and 5.");
        }
        this.yearOfStudy = yearOfStudy;
    }

    public String getRegNumber() { return regNumber; }

    public String getProgram() { return program; }

    public int getYearOfStudy() { return yearOfStudy; }

    @Override
    public int getMaxItems() { return 3; }

    @Override
    public int getLoanPeriodMultiplier() { return 1; }

    @Override
    public String getMemberType() { return "Student"; }

    @Override
    public String introduce() {
        return super.introduce() + " [" + program + " Year " + yearOfStudy + "]";
    }
}
