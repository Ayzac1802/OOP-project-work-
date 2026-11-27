---
title: "Bank Account Management System"
subtitle: "CSC2105 Object Oriented Programming – Project Documentation (Advent 2026)"
author: "Name: ____________________   Reg. No: ____________________   Program: ________"
---

# 1. Introduction

## 1.1 Chosen Topic
My project is a simple **Bank Account Management System** written in Java. A bank is a good fit for an OOP project for three reasons:
* It has clear objects: customers, accounts and transactions.
* It has a natural inheritance hierarchy: a savings account and a current account are both kinds of account.
* It has strict rules that protect data. Balances must not go negative, you cannot withdraw more than you have, and a closed account cannot be used.

## 1.2 What the System Does
* Registers customers and opens accounts for them.
* Deposits, withdraws and transfers money.
* Keeps a transaction history (statement) for every account.
* Freezes, unfreezes and closes accounts.
* Runs **month-end processing**: savings accounts earn interest and current accounts pay a ledger fee.
* Prints a report of all accounts.

## 1.3 Assumptions
1. Amounts are in Uganda Shillings (UGX) and are whole numbers (`long`).
2. **Savings Account**: must keep a minimum balance of UGX 10,000 (also the minimum opening deposit), and earns 1% interest every month.
3. **Current Account**: no minimum balance and no interest, but pays a UGX 2,000 ledger fee every month. The fee can never make the balance negative.
4. No overdrafts. A balance can **never** be negative.
5. A frozen or closed account cannot receive or send money. An account can only be closed when its balance is 0. Closed is final.
6. Phone numbers are Ugandan mobile numbers: 10 digits starting with `07`.
7. It is a console program and data is kept in memory (no database).

## 1.4 How to Run
```
javac -d out src/bank/*.java test/bank/*.java
java -cp out bank.Main        # demonstration
java -cp out bank.BankTest    # 31 tests
```
You need JDK 11 or newer. The project uses no external libraries.

## 1.5 Files
| File | Purpose |
|---|---|
| `Account.java` | abstract base class for all accounts |
| `SavingsAccount.java`, `CurrentAccount.java` | the two account types (subclasses) |
| `Customer.java` | a bank customer |
| `Transaction.java` | one entry in an account statement |
| `Bank.java` | keeps customers and accounts; deposit, withdraw, transfer, month-end, report |
| `AccountStatus.java`, `TransactionType.java` | enums |
| `BankException.java` + 3 subclasses | custom exceptions |
| `Main.java` | demonstration program |
| `test/bank/BankTest.java` | tests |

# 2. Milestone One – Object-Oriented Design & UML

## 2.1 Classes, Attributes and Methods

| Class | Attributes | Main methods |
|---|---|---|
| **Bank** | name, customers, accounts | `registerCustomer`, `openAccount`, `deposit`, `withdraw`, `transfer`, `runMonthEnd`, `report` |
| **Customer** | customerId, name, phone, accounts | `setName`, `setPhone`, `getAccounts`, `getTotalBalance` |
| **Account** *(abstract)* | accountNumber, owner, balance, status, transactions | `deposit`, `withdraw`, `freeze`, `unfreeze`, `close`, `describe`; abstract `getAccountType`, `getMinimumBalance`, `applyMonthEnd` |
| **SavingsAccount** | MINIMUM_BALANCE, MONTHLY_INTEREST_RATE | overrides the 3 abstract methods (adds interest) |
| **CurrentAccount** | MONTHLY_FEE | overrides the 3 abstract methods (charges fee) |
| **Transaction** | type, amount, balanceAfter, time | getters only (cannot be changed) |
| **AccountStatus** *(enum)* | ACTIVE, FROZEN, CLOSED | `canChangeTo(next)` |

## 2.2 Class Diagram (overview)
![Class diagram](class_diagram_simple.png){width=90%}

## 2.3 UML Class Diagram (detailed)
Notation:
* `-` private, `+` public, `#` protected, `~` package-private.
* *Italic* means an abstract method.

![UML class diagram](uml_class_diagram.png){width=100%}

## 2.4 Relationships Used

| Relationship | Between | Multiplicity | Meaning |
|---|---|---|---|
| **Inheritance** (is-a), hollow triangle | SavingsAccount, CurrentAccount → Account | – | A savings account *is an* account. It reuses everything in Account. |
| **Aggregation** (has-a), hollow diamond | Bank ◇— Customer, Bank ◇— Account | 1 to 0..* | The bank holds customers and accounts, but they are created outside the bank and can exist on their own. |
| **Composition** (part-of), filled diamond | Account ◆— Transaction | 1 to 0..* | Transactions are created *inside* the account and belong only to it. Without the account they have no meaning. |
| **Association** (plain line) | Customer — Account | 1 to 0..* | A customer owns zero or more accounts. Every account has exactly one owner. |
| **Dependency** (dashed arrow) | Account ..> AccountStatus | – | Account uses the enum to check legal status changes. |

# 3. Milestone Two – Encapsulation and Abstraction

## 3.1 Encapsulation
* **All fields are `private`.** Nothing outside a class can change its data directly.
* **`balance` and `status` have no setter.** The balance only changes through `deposit()`, `withdraw()`, transfers and month-end processing, and all of these check the rules first.
* Setters that do exist **validate** the value, for example `setName()` and `setPhone()`. If the new value is invalid, the old value is kept.
* `getTransactions()` and `getAccounts()` return **unmodifiable lists**, so outside code cannot delete or add history.
* `Transaction` is **immutable**: all fields are `final` and it has no setters.
* `credit()` and `debit()` are **`protected final`**. Subclasses can use them but cannot change them. `addAccount()` is **package-private**, so only the Bank can link an account to a customer.

```java
public abstract class Account {
    private final String accountNumber;
    private final Customer owner;
    private long balance;              // no setter
    private AccountStatus status;      // no setter

    public long getBalance() { return balance; }

    public void deposit(long amount) {
        checkAmount(amount);           // > 0
        checkActive();                 // not FROZEN / CLOSED
        credit(amount, TransactionType.DEPOSIT);
    }
    ...
}
```

## 3.2 Validation

| Input | Rule | Exception |
|---|---|---|
| Customer ID, account number, name | cannot be empty | `InvalidDataException` |
| Name | letters only | `InvalidDataException` |
| Phone | 10 digits starting with 07 | `InvalidDataException` |
| Any amount | must be greater than 0 | `InvalidDataException` |
| Opening deposit | at least the account's minimum balance | `InvalidDataException` |
| Customer ID / account number | must be unique in the bank | `InvalidDataException` |
| Account owner | must be a registered customer | `InvalidDataException` |

## 3.3 Abstraction
* `Account` is an **abstract class**. You cannot write `new Account(...)`. It declares *what* every account must do (`getAccountType()`, `getMinimumBalance()`, `applyMonthEnd()`) without saying *how*.
* The `Bank` class gives a **simple public interface**: `deposit("SAV-001", 30000)`, `transfer("SAV-001", "SAV-002", 25000)`, `runMonthEnd()`. The user does not need to know how the following work:
  * how balances are checked;
  * how transactions are recorded;
  * how interest is calculated.

# 4. Milestone Three – Inheritance and Code Reusability

## 4.1 The Hierarchy
```
              Account  (abstract)
             /               \
    SavingsAccount       CurrentAccount
```

## 4.2 How It Reuses Code
These parts are written **once** in `Account` and both subclasses get them for free:
* the constructor checks (number, owner, opening deposit);
* `deposit()`, `withdraw()`, `freeze()`, `unfreeze()`, `close()`;
* the transaction history and the `describe()` report line.

Each subclass is only about 30 lines and contains **only what is different**:

```java
public class SavingsAccount extends Account {
    public static final long MINIMUM_BALANCE = 10_000;
    public static final double MONTHLY_INTEREST_RATE = 0.01;

    public SavingsAccount(String accountNumber, Customer owner, long openingDeposit) {
        super(accountNumber, owner, openingDeposit);     // reuse parent constructor
    }

    @Override public String getAccountType()  { return "Savings Account"; }
    @Override public long getMinimumBalance() { return MINIMUM_BALANCE; }

    @Override
    public String applyMonthEnd() {
        long interest = Math.round(getBalance() * MONTHLY_INTEREST_RATE);
        credit(interest, TransactionType.INTEREST);
        return "interest of UGX " + interest + " added";
    }
}
```
For example, `withdraw()` is written once, but it gives different results for each type because it asks `getMinimumBalance()`:
* a savings account cannot go below UGX 10,000;
* a current account cannot go below 0.

## 4.3 A Design Risk of Inheritance and How I Avoided It
**Risk:** the *fragile base class* problem. A subclass can accidentally break the rules of its parent. For example, a subclass could override `withdraw()` and forget to check the balance, or change `balance` directly. The balance could then go negative and nobody would notice.

**How I avoided it:**
1. `balance` and `status` are **`private`** in `Account`, not `protected`. Subclasses cannot touch them directly.
2. `withdraw()`, `credit()` and `debit()` are **`final`**. Subclasses cannot override them and skip the checks. `debit()` also refuses to go below zero as a last safety net.
3. Subclasses are only allowed to fill in three small **abstract methods**. The important logic stays in one place in the base class.
4. I used **composition, not inheritance, for "has-a"** relationships. A Customer *has* accounts and an Account *has* transactions, so they are fields, not `extends`.
5. The hierarchy is only **one level deep**, so it is easy to understand.

# 5. Milestone Four – Polymorphism

## 5.1 Where It Is Used
| Method | SavingsAccount | CurrentAccount |
|---|---|---|
| `getAccountType()` | "Savings Account" | "Current Account" |
| `getMinimumBalance()` | 10,000 | 0 |
| `applyMonthEnd()` | adds 1% interest | charges UGX 2,000 fee |

The `Bank` stores everything as `Account` and calls the same method on every account. Java picks the correct version at run time (this is **dynamic binding**):

```java
public List<String> runMonthEnd() {
    List<String> results = new ArrayList<>();
    for (Account account : accounts.values()) {
        results.add(account.applyMonthEnd());     // savings -> interest, current -> fee
    }
    return results;
}
```
Output from the demo:
```
SAV-001: interest of UGX 550 added
CUR-001: ledger fee of UGX 2,000 charged
SAV-002: interest of UGX 400 added
```

## 5.2 Why This Makes the System Flexible
There is no `if (account instanceof SavingsAccount)` anywhere in `Bank`. To add a new account type, for example a Fixed Deposit, you only write **one new class**:

```java
class FixedDeposit extends Account {
    FixedDeposit(String n, Customer c, long d) { super(n, c, d); }
    public String getAccountType()  { return "Fixed Deposit"; }
    public long getMinimumBalance() { return 100_000; }
    public String applyMonthEnd()   { credit(1_000, TransactionType.INTEREST); return "ok"; }
}
```
`Bank` does not change at all, and the new type automatically gets the following:
* deposits, withdrawals and transfers;
* the minimum-balance check;
* month-end processing and the report.

The test "new account type works without changing Bank" proves this.

# 6. Milestone Five – Data Integrity and Testing

## 6.1 Integrity Rules
| Rule | Enforced in |
|---|---|
| No negative or zero amounts | `Account.checkAmount()` |
| Balance never below the minimum (never negative) | `Account.checkFunds()`, `Account.debit()` |
| Month-end fee never makes the balance negative | `CurrentAccount.applyMonthEnd()` |
| Transfers: every check runs **before** any money moves, so a failed transfer changes nothing | `Bank.transfer()` |
| No transfer to the same account | `Bank.transfer()` |
| Frozen or closed accounts cannot send or receive money | `Account.checkActive()` |
| Only legal status changes (e.g. FROZEN → FROZEN is illegal, CLOSED is final) | `AccountStatus.canChangeTo()` |
| Cannot close an account that still has money | `Account.close()` |
| No duplicate customers or accounts; account owner must be registered | `Bank` |

**Account status changes:**

| From | Allowed to |
|---|---|
| ACTIVE | FROZEN, CLOSED (only if balance = 0) |
| FROZEN | ACTIVE, CLOSED (only if balance = 0) |
| CLOSED | nothing (final) |

## 6.2 Testing
`test/bank/BankTest.java` contains **31 tests**, grouped by milestone. They use a small home-made helper (`assertEquals`, `assertThrows`), so no JUnit download is needed.

| Group | Tests | Examples |
|---|---|---|
| Encapsulation & validation | 9 | empty name, bad phone, zero/negative amounts, setter keeps old value, history cannot be modified |
| Inheritance | 3 | both types are Accounts, reuse of base validation and `deposit()` |
| Polymorphism | 4 | different minimum balances, interest vs fee at month end, new FixedDeposit type works |
| Data integrity | 15 | minimum balance, no negative balance, transfers, frozen/closed accounts, duplicates |

Result:
```
Ran 31 tests: 31 passed, 0 failed
OK
```

## 6.3 Sample Test Cases
| # | Test | Expected | Result |
|---|---|---|---|
| 1 | Customer with phone "12345" | `InvalidDataException` | Pass |
| 2 | Deposit −100 | `InvalidDataException` | Pass |
| 3 | Open savings with UGX 9,999 | `InvalidDataException` | Pass |
| 4 | Withdraw 40,001 from savings holding 50,000 | `InsufficientFundsException`, balance still 50,000 | Pass |
| 5 | Withdraw 40,000 from savings holding 50,000 | allowed, balance 10,000 | Pass |
| 6 | Withdraw 20,001 from current holding 20,000 | `InsufficientFundsException` | Pass |
| 7 | Month end on savings with 50,000 | balance 50,500 | Pass |
| 8 | Month end on current with 500 | fee 500 only, balance 0 (not −1,500) | Pass |
| 9 | Transfer 50,000 from current holding 20,000 | refused, both balances unchanged | Pass |
| 10 | Deposit into frozen account | `AccountStateException` | Pass |
| 11 | Close account with money in it | `AccountStateException` | Pass |
| 12 | Use a closed account | `AccountStateException` | Pass |

## 6.4 Demo Output (extract)
```
[blocked] Savings below UGX 10,000 minimum -> InsufficientFundsException: Cannot withdraw UGX 35,000 from SAV-002: balance UGX 40,000, minimum balance UGX 10,000.
[blocked] Overdraw current account -> InsufficientFundsException: Cannot withdraw UGX 1,000,000 from CUR-001 ...
[blocked] Deposit into a FROZEN account -> AccountStateException: Account SAV-002 is FROZEN.
[blocked] Freeze an account that is already frozen -> AccountStateException: Account SAV-002 cannot go from FROZEN to FROZEN.
[blocked] Close an account that still has money -> AccountStateException: Account CUR-001 still has UGX 15,000. Withdraw it before closing.
```

# 7. Conclusion
The project applies all four OOP principles to a simple banking system:
* **Encapsulation:** private fields, no setter for balance, and validation on every input.
* **Abstraction:** the abstract `Account` class and a simple `Bank` interface.
* **Inheritance:** `SavingsAccount` and `CurrentAccount` reuse everything in `Account`.
* **Polymorphism:** `runMonthEnd()` treats all accounts the same, and new account types can be added without changing `Bank`.

**Future improvements:**
* Save data to a file or database.
* Add a GUI.
* Add more account types (e.g. Fixed Deposit, Student Account).
