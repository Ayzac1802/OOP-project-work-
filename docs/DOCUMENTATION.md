---
title: "Bank Account Management System"
subtitle: "CSC2105 Object Oriented Programming – Project Documentation (Advent 2026)"
author: "Name: ____________________   Reg. No: ____________________   Program: ________"
---

# 1. Introduction

## 1.1 Chosen Topic
My project is a simple **Bank Account Management System** written in Java. A bank works well for OOP for three reasons:
* It has clear objects: customers and accounts.
* It has a natural inheritance hierarchy: savings and current accounts are both accounts.
* It has rules that protect the data: no negative balances, no withdrawing more than you have, and no using a closed account.

## 1.2 What the System Does
* Registers customers and opens accounts for them.
* Deposits, withdraws and transfers money.
* Closes accounts.
* Runs **month-end processing**: savings accounts earn interest and current accounts pay a fee.
* Prints a report of all accounts.

## 1.3 Assumptions
1. Amounts are in Uganda Shillings (UGX), stored as whole numbers (`long`).
2. **Savings Account**: must always keep at least UGX 10,000 (also the minimum opening deposit), and earns 1% interest per month.
3. **Current Account**: no minimum balance and no interest, but pays a UGX 2,000 fee per month.
4. No overdrafts. A balance can **never** be negative.
5. An account can only be closed when its balance is 0. A closed account cannot be used again.
6. Phone numbers are Ugandan mobile numbers: 10 digits starting with `07`.
7. It is a console program and data is kept in memory.

## 1.4 Files and How to Run
| File | Purpose |
|---|---|
| `Account.java` | abstract base class |
| `SavingsAccount.java`, `CurrentAccount.java` | the two account types |
| `Customer.java` | a bank customer |
| `Bank.java` | keeps customers and accounts; transfer, month-end, report |
| `BankException.java` | error thrown when an operation is refused |
| `Main.java` | demonstration program |
| `test/bank/BankTest.java` | 21 tests |

```
javac -d out src/bank/*.java test/bank/*.java
java -cp out bank.Main
java -cp out bank.BankTest
```

# 2. Milestone One – Object-Oriented Design & UML

## 2.1 Classes

| Class | Attributes | Methods |
|---|---|---|
| **Bank** | name, customers, accounts | `addCustomer`, `openAccount`, `getAccount`, `transfer`, `runMonthEnd`, `report` |
| **Customer** | customerId, name, phone, accounts | `setName`, `setPhone`, `getAccounts` |
| **Account** *(abstract)* | accountNumber, owner, balance, closed | `deposit`, `withdraw`, `close`, `describe`; abstract `getAccountType`, `getMinimumBalance`, `applyMonthEnd` |
| **SavingsAccount** | – | overrides the 3 abstract methods (min. 10,000, adds interest) |
| **CurrentAccount** | – | overrides the 3 abstract methods (min. 0, charges fee) |
| **BankException** | message | thrown when an operation is refused |

## 2.2 Class Diagram
![Class diagram](class_diagram_simple.png){width=85%}

## 2.3 UML Class Diagram
Notation:
* `-` private, `+` public, `#` protected, `~` package-private.
* *Italic* means an abstract method.

![UML class diagram](uml_class_diagram.png){width=100%}

## 2.4 Relationships

| Relationship | Between | Multiplicity | Meaning |
|---|---|---|---|
| **Inheritance** (is-a), hollow triangle | SavingsAccount, CurrentAccount → Account | – | A savings account *is an* account and reuses all of Account's code. |
| **Aggregation** (has-a), hollow diamond | Bank ◇— Customer, Bank ◇— Account | 1 to 0..* | The bank holds customers and accounts, but they are created outside the bank and can exist without it. |
| **Association** (plain line) | Customer — Account | 1 to 0..* | A customer owns zero or more accounts. Each account has exactly one owner. |
| **Dependency** (dashed arrow) | Account ..> BankException | – | Account throws BankException when a rule is broken. |

# 3. Milestone Two – Encapsulation and Abstraction

## 3.1 Encapsulation
* **All fields are `private`.**
* `balance` and `closed` have **no setter**. The balance only changes through `deposit()`, `withdraw()` and month-end processing, and these check the rules first.
* The setters that exist (`setName`, `setPhone`) **validate** the value. If the new value is invalid, the old value is kept.
* `getAccounts()` returns a **read-only list**.
* `addInterest()` and `chargeFee()` are **`protected final`**, so only subclasses can use them and they cannot change them. `addAccount()` is **package-private**, so only the Bank can call it.

```java
public abstract class Account {
    private final String accountNumber;
    private final Customer owner;
    private long balance;          // private, NO setter
    private boolean closed;        // private, NO setter

    public long getBalance() { return balance; }

    public void deposit(long amount) {
        checkOpen();               // not closed
        checkAmount(amount);       // more than 0
        balance += amount;
    }
}
```
Code like `account.setBalance(1000000)` **does not compile**, because no such method exists.

## 3.2 Validation
| Input | Rule |
|---|---|
| Customer ID, name, account number | cannot be empty |
| Phone | 10 digits starting with 07 |
| Any amount | must be more than 0 |
| Opening deposit | at least the account's minimum balance |
| Customer ID / account number | must be unique |
| Account owner | must be a registered customer |

Every broken rule throws a `BankException` with a clear message.

## 3.3 Abstraction
* `Account` is **abstract**, so you cannot create a plain `new Account(...)`. It says *what* every account must do (`getAccountType()`, `getMinimumBalance()`, `applyMonthEnd()`) but not *how*.
* `Bank` gives a **simple interface**: `openAccount(...)`, `transfer("SAV-001", "SAV-002", 25000)`, `runMonthEnd()`. The user does not see how balances are checked or how interest is worked out.

# 4. Milestone Three – Inheritance and Code Reusability

## 4.1 Hierarchy
```
              Account  (abstract)
             /               \
    SavingsAccount       CurrentAccount
```

## 4.2 Code Reuse
These parts are written **once** in `Account`, and both subclasses get them:
* the constructor checks;
* `deposit()`, `withdraw()`, `close()`;
* `describe()`.

Each subclass is about 20 lines and only contains what is different:

```java
public class SavingsAccount extends Account {

    public SavingsAccount(String accountNumber, Customer owner, long openingDeposit) {
        super(accountNumber, owner, openingDeposit);    // reuse parent constructor
    }

    @Override public String getAccountType()  { return "Savings Account"; }
    @Override public long getMinimumBalance() { return 10_000; }

    @Override
    public String applyMonthEnd() {
        long interest = Math.round(getBalance() * 0.01);
        addInterest(interest);
        return getAccountNumber() + ": interest of UGX " + interest + " added";
    }
}
```
`withdraw()` is written once, but it gives a different limit for each type because it asks `getMinimumBalance()`:
* a savings account cannot go below 10,000;
* a current account cannot go below 0.

## 4.3 Design Risk of Inheritance and How I Avoided It
**Risk:** the *fragile base class* problem. A subclass could override `withdraw()` and forget to check the balance, or change `balance` directly. Balances could then go negative.

**How I avoided it:**
1. `balance` is **`private`** (not `protected`), so subclasses cannot change it directly.
2. `withdraw()`, `addInterest()` and `chargeFee()` are **`final`**, so subclasses cannot override them and skip the checks. `chargeFee()` never takes the balance below zero.
3. Subclasses only fill in **three small abstract methods**. The important rules stay in one place.
4. "Has-a" relationships use **fields, not inheritance**. A Customer *has* accounts; it does not extend Account.

# 5. Milestone Four – Polymorphism

| Method | SavingsAccount | CurrentAccount |
|---|---|---|
| `getAccountType()` | "Savings Account" | "Current Account" |
| `getMinimumBalance()` | 10,000 | 0 |
| `applyMonthEnd()` | adds 1% interest | charges UGX 2,000 fee |

The `Bank` keeps every account as an `Account` and calls the same method on each one. Java picks the right version at run time (**dynamic binding**):

```java
public List<String> runMonthEnd() {
    List<String> results = new ArrayList<>();
    for (Account account : accounts.values()) {
        if (!account.isClosed()) {
            results.add(account.applyMonthEnd());   // same call, different behaviour
        }
    }
    return results;
}
```
Output:
```
SAV-001: interest of UGX 550 added
CUR-001: fee of UGX 2,000 charged
SAV-002: interest of UGX 400 added
```

**Why this makes the system flexible:** `Bank` never asks "is this a SavingsAccount?". To add a new type, such as a Fixed Deposit account, you write **one new class** that extends `Account` and fills in the three methods. `Bank` does not change at all, and the new type automatically works with deposit, withdraw, transfer, month-end and the report.

# 6. Milestone Five – Data Integrity and Testing

## 6.1 Integrity Rules
| Rule | Where |
|---|---|
| No zero or negative amounts | `Account.checkAmount()` |
| Balance never below the minimum (so never negative) | `Account.withdraw()` |
| Monthly fee cannot make the balance negative | `Account.chargeFee()` |
| Failed transfer changes nothing (withdraw happens first and fails before any deposit) | `Bank.transfer()` |
| No transfer to the same account or into a closed account | `Bank.transfer()` |
| Closed account cannot be used or closed again (illegal state change) | `Account.checkOpen()` |
| Cannot close an account that still has money | `Account.close()` |
| No duplicate customers or accounts; owner must be registered | `Bank` |

## 6.2 Testing
`test/bank/BankTest.java` has **21 tests**. They use a small `check()` helper, so they run with plain Java and no JUnit.

| Group | Tests |
|---|---|
| Encapsulation & validation | 5 |
| Inheritance | 2 |
| Polymorphism | 2 |
| Data integrity | 12 |

```
Ran 21 tests: 21 passed, 0 failed
```

## 6.3 Sample Test Cases
| # | Test | Expected | Result |
|---|---|---|---|
| 1 | Customer with phone "12345" | refused | Pass |
| 2 | Deposit 0 | refused | Pass |
| 3 | Open savings with UGX 9,999 | refused | Pass |
| 4 | Withdraw 40,001 from savings holding 50,000 | refused, balance still 50,000 | Pass |
| 5 | Withdraw 20,001 from current holding 20,000 | refused | Pass |
| 6 | Month end: savings with 50,000 | 50,500 | Pass |
| 7 | Month end: current with 20,000 | 18,000 | Pass |
| 8 | Month end: current with 500 | 0 (not −1,500) | Pass |
| 9 | Transfer 99,000 from current holding 20,000 | refused, both balances unchanged | Pass |
| 10 | Close account that has money | refused | Pass |
| 11 | Deposit into closed account | refused | Pass |
| 12 | Close an account twice | refused | Pass |

# 7. Conclusion
The project shows all four OOP principles in a small banking system:
* **Encapsulation:** private fields, no balance setter, and validation on every input.
* **Abstraction:** an abstract `Account` and a simple `Bank` interface.
* **Inheritance:** `SavingsAccount` and `CurrentAccount` reuse everything in `Account`.
* **Polymorphism:** `runMonthEnd()` treats all accounts the same, and new account types need no change to `Bank`.

**Future improvements:**
* Transaction history (statements).
* Saving data to a file.
* A GUI.
