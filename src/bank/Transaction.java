package bank;

import java.time.LocalDateTime;

/**
 * One entry in an account's history. Once created it can never be changed
 * (all fields are private and final, and there are no setters).
 */
public class Transaction {

    private final TransactionType type;
    private final long amount;
    private final long balanceAfter;
    private final LocalDateTime time;

    public Transaction(TransactionType type, long amount, long balanceAfter) {
        this.type = type;
        this.amount = amount;
        this.balanceAfter = balanceAfter;
        this.time = LocalDateTime.now();
    }

    public TransactionType getType() { return type; }

    public long getAmount() { return amount; }

    public long getBalanceAfter() { return balanceAfter; }

    public LocalDateTime getTime() { return time; }

    @Override
    public String toString() {
        return String.format("%-12s UGX %,10d   balance UGX %,10d", type, amount, balanceAfter);
    }
}
