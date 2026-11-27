package ucu.library;

/**
 * Small helper with the validation rules shared by all classes.
 * The class is final and has a private constructor because it only has static methods.
 */
final class Validator {

    private Validator() { }

    static String requireText(String value, String fieldName) {
        if (value == null || value.trim().isEmpty()) {
            throw new InvalidDataException(fieldName + " cannot be empty.");
        }
        return value.trim();
    }

    static int requirePositive(int value, String fieldName) {
        if (value <= 0) {
            throw new InvalidDataException(fieldName + " must be a positive whole number.");
        }
        return value;
    }
}
