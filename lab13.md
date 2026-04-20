# MongoDB Transactions Lab Manual

## Laboratory 13: ACID Transactions in MongoDB

**Institution:** Advanced Database Management System  
**Level:** Advanced  
**Duration:** 4-6 hours  
**Prerequisites:** MongoDB basics, Replica Sets (required for multi-doc transactions)

---

## Table of Contents

1. [Introduction](#introduction)
2. [ACID Properties](#acid-properties)
3. [Transaction Types](#transaction-types)
4. [When to Use Transactions](#when-to-use-transactions)
5. [Transaction Lifecycle](#transaction-lifecycle)
6. [Code Examples](#code-examples)
7. [Error Handling](#error-handling)
8. [Practical Application](#practical-application)
9. [Best Practices](#best-practices)
10. [Student Tasks](#student-tasks)

---

## Introduction

### What are Transactions?

A **transaction** is a sequence of database operations that are executed as a single, atomic unit. Either all operations complete successfully, or none of them do (rollback).

MongoDB introduced multi-document ACID transactions in **version 4.0** (released in 2018). This was a major advancement, as MongoDB previously only supported single-document transactions (atomicity).

### Key Benefits

✅ **Data Consistency**: Ensure related data stays synchronized  
✅ **Atomicity**: All-or-nothing operations  
✅ **Error Safety**: Automatic rollback on failure  
✅ **Financial Operations**: Perfect for money transfers  
✅ **Complex Workflows**: Coordinate multiple collections  

### Requirements

- **MongoDB 4.0+** (for multi-document transactions)
- **Replica Set** (minimum 3 nodes for production)
- **Node.js with MongoDB Driver 3.2+**

> **Note**: MongoDB Atlas provides replica sets by default. For local development, you can create a single-node replica set.

---

## ACID Properties

MongoDB transactions guarantee ACID compliance:

### A - Atomicity

**Definition**: All operations in a transaction succeed, or all fail.

```
Example: Money Transfer
Before:  User A: $100 | User B: $200
Commit:  User A: $50  | User B: $250 ✓ (All operations succeed)
Abort:   User A: $100 | User B: $200   (All changes reversed)
```

**No Partial States**: The database never enters a state where one user received money but the other didn't.

### C - Consistency

**Definition**: Database moves from one valid state to another valid state.

```
Rule: Account balance cannot be negative
Before:  User A: $100
Operation: Transfer $150 (violates rule)
Result:  Transaction aborted, balance stays at $100
```

### I - Isolation

**Definition**: Concurrent transactions don't interfere with each other.

**Isolation Level**: MongoDB uses **SNAPSHOT Isolation**

```
Transaction 1: Read balance at timestamp T1
Transaction 2: Update balance (happens between T1 and T1+5ms)
Transaction 1: Read again (still sees value from T1 - not T1+5ms)

→ No dirty reads, no non-repeatable reads, no phantom reads
```

### D - Durability

**Definition**: Once committed, data persists even after crashes.

```
Write Concern Options:
- w: 1         → Acknowledged by primary only
- w: "majority" → Acknowledged by majority replicas
- j: true      → Journaled to disk
```

---

## Transaction Types

### 1. Single-Document Transactions (Implicit)

**Available**: MongoDB 3.2+  
**Scope**: Atomic operations on a single document  
**Use**: Updates to single documents

```javascript
// Single-document transaction (implicit)
db.collection('users').updateOne(
    { _id: ObjectId("123") },
    { $set: { balance: 100 } }
);

// Always atomic, no explicit transaction needed
```

### 2. Multi-Document Transactions (Explicit)

**Available**: MongoDB 4.0+  
**Scope**: Multiple operations across one or more collections  
**Requirement**: Replica Set

```javascript
const session = client.startSession();

try {
    session.startTransaction();
    
    // Operation 1
    collection1.updateOne({...}, {...}, { session });
    
    // Operation 2
    collection2.insertOne({...}, { session });
    
    // Commit or abort
    await session.commitTransaction();
} catch (error) {
    await session.abortTransaction();
}
```

---

## When to Use Transactions

### ✅ Use Transactions For:

| Use Case | Example |
|----------|---------|
| **Financial Operations** | Money transfers, payment processing |
| **Inventory Management** | Order creation + inventory update |
| **Account Management** | User registration + profile creation |
| **Multi-Collection Updates** | Update 2+ collections atomically |
| **State Consistency** | Ensure related data stays synchronized |

### ❌ Avoid Transactions For:

| Scenario | Why | Alternative |
|----------|-----|-------------|
| **Simple Updates** | Overhead not justified | Single-doc atomicity |
| **Read-Only Operations** | No consistency risk | Regular queries |
| **High-Volume Writes** | Can impact performance | Batch operations |
| **Large Data Sets** | Transaction timeout (30s) | Denormalization |

---

## Transaction Lifecycle

```
┌─────────────────────────────────────────────────────┐
│          TRANSACTION LIFECYCLE DIAGRAM              │
└─────────────────────────────────────────────────────┘

1. START SESSION
   ↓
2. BEGIN TRANSACTION
   ├─ Read Concern Level (local/majority/linearizable)
   ├─ Write Concern Level (w: 1 / w: "majority" / j: true)
   └─ Isolation Level (snapshot)
   ↓
3. EXECUTE OPERATIONS
   ├─ Read from consistent snapshot
   ├─ Insert/Update/Delete documents
   └─ All operations within same session
   ↓
4. DECISION POINT
   ├─ All OK? → COMMIT TRANSACTION
   │           ├─ Write to primary
   │           ├─ Replicate to secondaries
   │           └─ Return control
   │
   └─ Error? → ABORT TRANSACTION
               ├─ Discard all changes
               └─ Rollback to previous state
   ↓
5. END SESSION
   (Close connection pool)
```

### State Machine

```
    START
      ↓
   [INITIAL] ──→ startTransaction() ──→ [IN_TRANSACTION]
      ↓                                       ↓
   (no ops)                          executeOperation()
      ↓                                       ↓
    END                               [IN_TRANSACTION]
                                             ↓
                                        ↙           ↘
                                 COMMIT         ABORT
                                    ↓             ↓
                                [COMMITTED]  [ABORTED]
                                    ↓             ↓
                                 END SESSION   END SESSION
```

---

## Code Examples

### Example 1: Basic Transaction

```javascript
const { MongoClient } = require('mongodb');

async function basicTransaction() {
    const client = new MongoClient('mongodb://localhost:27017');
    const db = client.db('transactions_lab');
    const session = client.startSession();

    try {
        // Step 1: Start transaction
        session.startTransaction();

        // Step 2: Perform operations
        const usersCollection = db.collection('users');
        
        await usersCollection.insertOne(
            {
                userId: 'USER001',
                name: 'Alice',
                balance: 1000,
                createdAt: new Date()
            },
            { session }  // IMPORTANT: Pass session to make it part of transaction
        );

        await usersCollection.insertOne(
            {
                userId: 'USER002',
                name: 'Bob',
                balance: 500,
                createdAt: new Date()
            },
            { session }
        );

        // Step 3: Commit if all OK
        await session.commitTransaction();
        console.log('✓ Transaction committed');

    } catch (error) {
        // Step 4: Abort on error
        await session.abortTransaction();
        console.error('✗ Transaction aborted:', error.message);

    } finally {
        // Step 5: Always end session
        await session.endSession();
    }
}

basicTransaction();
```

### Example 2: Money Transfer (Classic Example)

```javascript
async function transferMoney(fromUserId, toUserId, amount) {
    const session = client.startSession();
    
    try {
        session.startTransaction({
            readConcern: { level: 'majority' },
            writeConcern: { w: 'majority' },
            maxCommitTimeMS: 10000
        });

        const usersCollection = db.collection('users');

        // Step 1: Check balance and deduct from sender
        const deductResult = await usersCollection.updateOne(
            {
                userId: fromUserId,
                balance: { $gte: amount }  // Ensure sufficient funds
            },
            { $inc: { balance: -amount } },
            { session }
        );

        if (deductResult.modifiedCount === 0) {
            throw new Error('Insufficient balance or user not found');
        }

        console.log(`✓ Deducted $${amount} from ${fromUserId}`);

        // Step 2: Add to receiver
        const addResult = await usersCollection.updateOne(
            { userId: toUserId },
            { $inc: { balance: amount } },
            { session }
        );

        if (addResult.modifiedCount === 0) {
            throw new Error('Recipient not found');
        }

        console.log(`✓ Added $${amount} to ${toUserId}`);

        // Step 3: Log transaction
        const transactionsCollection = db.collection('transactions');
        await transactionsCollection.insertOne(
            {
                from: fromUserId,
                to: toUserId,
                amount: amount,
                timestamp: new Date(),
                status: 'completed'
            },
            { session }
        );

        // Step 4: Commit all changes
        await session.commitTransaction();
        console.log('✓ Transfer completed and logged');

    } catch (error) {
        await session.abortTransaction();
        console.error('✗ Transfer failed:', error.message);
        throw error;

    } finally {
        await session.endSession();
    }
}

// Usage
await transferMoney('USER001', 'USER002', 100);
```

### Example 3: With Retry Logic

```javascript
async function executeWithRetry(
    operation,
    maxRetries = 3,
    delayMs = 1000
) {
    let lastError;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        const session = client.startSession();

        try {
            console.log(`Attempt ${attempt}/${maxRetries}`);
            
            session.startTransaction();
            const result = await operation(session);
            await session.commitTransaction();
            
            console.log('✓ Operation succeeded');
            return result;

        } catch (error) {
            lastError = error;
            await session.abortTransaction();

            // Check if error is transient
            const isTransient = error.code === 50 ||
                              error.hasErrorLabel('TransientTransactionError');

            if (isTransient && attempt < maxRetries) {
                console.warn(`Transient error: ${error.message}`);
                console.log(`Retrying in ${delayMs}ms...`);
                await new Promise(resolve => 
                    setTimeout(resolve, delayMs)
                );
            } else {
                throw error;
            }

        } finally {
            await session.endSession();
        }
    }

    throw lastError;
}

// Usage
const operation = async (session) => {
    const collection = db.collection('users');
    return collection.insertOne({ ... }, { session });
};

await executeWithRetry(operation);
```

### Example 4: Transaction with Read Concerns

```javascript
// Read Concern: Controls consistency level

async function readConcernExample() {
    const session = client.startSession();

    try {
        session.startTransaction({
            // Choose one:
            readConcern: { level: 'local' }        // Default, fastest
            // readConcern: { level: 'majority' }   // Safer, medium speed
            // readConcern: { level: 'linearizable' } // Safest, slowest
        });

        const collection = db.collection('users');
        const data = await collection.find({}, { session }).toArray();

        await session.commitTransaction();
        return data;

    } catch (error) {
        await session.abortTransaction();
        throw error;

    } finally {
        await session.endSession();
    }
}

/*
┌────────────────────────────────────────────────────────┐
│           Read Concern Levels                          │
├────────────────────────────────────────────────────────┤
│ local (default)                                         │
│ ├─ Data not yet acknowledged by majority              │
│ ├─ Speed: ⚡⚡⚡ Fastest                              │
│ ├─ Safety: 🔓 Lower                                   │
│ └─ Use: For consistency within transaction             │
│                                                        │
│ majority                                              │
│ ├─ Data acknowledged by majority of replicas         │
│ ├─ Speed: ⚡⚡ Medium                                 │
│ ├─ Safety: 🔐 Higher                                 │
│ └─ Use: When durability is important                 │
│                                                        │
│ linearizable                                          │
│ ├─ Strongest consistency - all reads see latest      │
│ ├─ Speed: ⚡ Slowest                                 │
│ ├─ Safety: 🔒 Highest                                │
│ └─ Use: For financial/critical operations            │
└────────────────────────────────────────────────────────┘
*/
```

### Example 5: Multi-Collection Transaction

```javascript
async function orderCheckout(userId, items) {
    const session = client.startSession();

    try {
        session.startTransaction();

        // Collection 1: Update user balance
        const usersCollection = db.collection('users');
        const totalCost = items.reduce((sum, item) => sum + item.price, 0);

        await usersCollection.updateOne(
            { userId },
            { $inc: { balance: -totalCost } },
            { session }
        );

        // Collection 2: Create order
        const ordersCollection = db.collection('orders');
        const orderResult = await ordersCollection.insertOne(
            {
                userId,
                items,
                totalCost,
                status: 'confirmed',
                createdAt: new Date()
            },
            { session }
        );

        // Collection 3: Update inventory
        const inventoryCollection = db.collection('inventory');
        for (const item of items) {
            await inventoryCollection.updateOne(
                { productId: item.productId },
                { $inc: { stock: -item.quantity } },
                { session }
            );
        }

        // All succeeded
        await session.commitTransaction();
        console.log(`✓ Order ${orderResult.insertedId} confirmed`);

    } catch (error) {
        // Rollback everything
        await session.abortTransaction();
        console.error('✗ Checkout failed:', error.message);
        console.log('✓ User balance, order, and inventory restored');

    } finally {
        await session.endSession();
    }
}
```

---

## Error Handling

### Common Transaction Errors

```javascript
// Error 1: Transient Transaction Error
// Cause: Network issue, temporary unavailability
// Fix: Retry the operation
if (error.hasErrorLabel('TransientTransactionError')) {
    // Retry
}

// Error 2: No Replica Set
// Cause: Running on standalone MongoDB
// Fix: Convert to replica set or use single-doc transactions
if (error.message.includes('No replica set')) {
    // Start MongoDB with --replSet option
}

// Error 3: Transaction Timeout
// Cause: Transaction took longer than 30 seconds
// Fix: Break into smaller transactions
if (error.message.includes('timeout')) {
    // Split long operations
}

// Error 4: Write Conflict
// Cause: Conflicting writes in concurrent transactions
// Fix: Implement retry logic
if (error.hasErrorLabel('WriteConflict')) {
    // Retry with backoff
}

// Error 5: Snapshot Validation Failed
// Cause: Too much data read in transaction
// Fix: Reduce data volume or use pagination
if (error.message.includes('snapshot')) {
    // Optimize query or split operation
}
```

### Robust Transaction Wrapper

```javascript
async function robustTransaction(operation, options = {}) {
    const {
        maxRetries = 3,
        initialDelayMs = 100,
        timeoutMs = 30000,
        readConcern = { level: 'majority' },
        writeConcern = { w: 'majority' }
    } = options;

    let lastError;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        const session = client.startSession();

        try {
            const timeoutHandle = setTimeout(() => {
                throw new Error('Operation timeout');
            }, timeoutMs);

            session.startTransaction({
                readConcern,
                writeConcern,
                maxCommitTimeMS: 10000
            });

            const result = await operation(session);

            clearTimeout(timeoutHandle);
            await session.commitTransaction();

            return result;

        } catch (error) {
            await session.abortTransaction();
            lastError = error;

            const isRetryable = 
                error.hasErrorLabel('TransientTransactionError') ||
                error.code === 50 ||
                error.message.includes('WriteConflict');

            if (isRetryable && attempt < maxRetries) {
                const delayMs = initialDelayMs * Math.pow(2, attempt - 1);
                console.warn(
                    `Attempt ${attempt} failed: ${error.message}. ` +
                    `Retrying in ${delayMs}ms...`
                );
                await new Promise(r => setTimeout(r, delayMs));
            } else if (attempt === maxRetries) {
                console.error(
                    `All ${maxRetries} attempts failed: ${error.message}`
                );
            } else {
                console.error(`Non-retryable error: ${error.message}`);
                throw error;
            }

        } finally {
            await session.endSession();
        }
    }

    throw lastError;
}
```

---

## Practical Application: Todo App with Transactions

The provided example implements a todo application that uses transactions for:

### Feature 1: Create Premium Todo
```javascript
// Atomically:
// 1. Deduct credits
// 2. Create todo
// 3. Update user stats
// → All succeed or all rollback
```

### Feature 2: Complete Todo with Bonus
```javascript
// Atomically:
// 1. Mark as completed
// 2. Award bonus credits
// 3. Update completion stats
// 4. Check for achievements
```

### Feature 3: Move Todo Between Lists
```javascript
// Atomically:
// 1. Update todo list reference
// 2. Update source list count
// 3. Update destination list count
// → Maintains list consistency
```

---

## Best Practices

### ✅ DO:

```javascript
// 1. Keep transactions short
session.startTransaction();
// Only critical operations
await collection.updateOne({...}, { session });
await session.commitTransaction();  // Quick!

// 2. Use appropriate read/write concerns
session.startTransaction({
    readConcern: { level: 'majority' },
    writeConcern: { w: 'majority' }
});

// 3. Implement retry logic
for (let attempt = 0; attempt < 3; attempt++) {
    try {
        // operation
        break;
    } catch (error) {
        if (error.hasErrorLabel('TransientTransactionError')) {
            await delay(100 * Math.pow(2, attempt));
        } else {
            throw;
        }
    }
}

// 4. Always end session
finally {
    await session.endSession();
}

// 5. Pass session to every operation
collection.insertOne(doc, { session });  // ✓
collection.insertOne(doc);                // ✗
```

### ❌ DON'T:

```javascript
// 1. Long transactions
for (let i = 0; i < 1000000; i++) {
    // Timeout after 30 seconds!
}

// 2. Without error handling
session.startTransaction();
// ... operations
// What if something fails? No rollback!

// 3. Nested transactions
session.startTransaction();
{
    session.startTransaction();  // ✗ Not allowed!
}

// 4. Mixed session/no-session operations
collection.insertOne(doc, { session });    // ✓ Part of transaction
collection.insertOne(doc);                 // ✗ Not part of transaction!

// 5. Transactions on standalone
// MongoDB Standalone = no multi-doc transactions
// Only single-doc atomicity available
```

---

## Setup Instructions

### Prerequisites

1. **MongoDB Server** (4.0+)
   - Install from https://docs.mongodb.com/manual/installation/
   - For transactions: Must have a replica set

2. **Node.js** (12+)
   - Install from https://nodejs.org/

3. **MongoDB Driver**
   ```bash
   npm install mongodb express
   ```

### Running the Lab

1. **Start MongoDB with Replica Set**

   ```bash
   # Create replica set data directory
   mkdir -p /data/db

   # Start MongoDB as replica set
   mongod --replSet "rs0" --dbpath /data/db --port 27017

   # In another terminal, initialize replica set
   mongosh
   > rs.initiate()
   > rs.status()
   ```

2. **Install Dependencies**

   ```bash
   npm install
   ```

3. **Run Basic Examples**

   ```bash
   node transactionBasic.js
   node transactionErrorHandling.js
   node transactionTodoApp.js
   ```

4. **Start the Web Application**

   ```bash
   node server.js
   # Open http://localhost:3000 in browser
   ```

---

## Diagrams & Visualizations

### Transaction Flow Diagram

```
User Initiates Transaction
        ↓
   CREATE SESSION
        ↓
   START TRANSACTION
        ├─ set readConcern
        ├─ set writeConcern
        └─ get snapshot
        ↓
   ┌───────────────────────────────┐
   │  EXECUTE OPERATIONS           │
   │                               │
   │  Operation 1: Insert User A   │
   │  ├─ Check if data valid       │
   │  ├─ Write to memory           │
   │  └─ Success ✓                 │
   │                               │
   │  Operation 2: Insert User B   │
   │  ├─ Check if data valid       │
   │  ├─ Write to memory           │
   │  └─ Success ✓                 │
   │                               │
   │  Operation 3: Update Stats    │
   │  ├─ Check if valid            │
   │  ├─ Write to memory           │
   │  └─ Success ✓                 │
   └───────────────────────────────┘
        ↓
   ALL OPERATIONS
   SUCCESSFUL?
        ↙        ↘
      YES        NO
       ↓          ↓
    COMMIT    ABORT
       ↓          ↓
   Write to  Rollback
   Database  Changes
       ↓          ↓
   Replicate  Discard
   to backup  all changes
       ↓          ↓
   END SESSION  END SESSION
```

### Isolation Levels

```
┌──────────────────────────────────────────────┐
│     MongoDB Snapshot Isolation Level         │
├──────────────────────────────────────────────┤
│                                              │
│  Transaction A              Transaction B   │
│  ─────────────────          ─────────────   │
│  t1: Read data X            t2: Write data  │
│      (snapshot created)         X = 100      │
│  t3: Read data X = 50           (outside)   │
│      (still sees t1 snapshot)                │
│  t4: Commit                                  │
│                                              │
│  Result: No dirty reads, no phantom reads  │
│  Consistency: ✓ Guaranteed                  │
│                                              │
└──────────────────────────────────────────────┘
```

---

## Student Tasks

### Task 1: Basic Transaction Implementation ⭐

**Objective**: Implement a simple transaction that inserts two documents.

**Requirements**:
- Create a transaction with two insertOne operations
- Log each operation step
- Implement error handling
- Verify data is inserted

**Starter Code**:
```javascript
async function task1_basicTransaction() {
    const session = client.startSession();
    
    try {
        // TODO: Start transaction
        // TODO: Insert first document
        // TODO: Insert second document
        // TODO: Commit
        
    } catch (error) {
        // TODO: Handle error
    } finally {
        // TODO: End session
    }
}
```

**Expected Output**:
```
✓ Transaction started
✓ Document 1 inserted
✓ Document 2 inserted
✓ Transaction committed
```

---

### Task 2: Money Transfer with Validation ⭐⭐

**Objective**: Implement a money transfer that validates balance before proceeding.

**Requirements**:
- Check sender's balance
- Only proceed if sufficient funds
- Deduct from sender
- Add to receiver
- Log transaction details
- Handle insufficient funds error

**Starter Code**:
```javascript
async function task2_moneyTransfer(fromUser, toUser, amount) {
    const session = client.startSession();
    const usersCollection = db.collection('users');
    
    try {
        session.startTransaction();
        
        // TODO: Check sender's balance
        // TODO: Deduct from sender if sufficient
        // TODO: Add to receiver
        // TODO: Commit
        
    } catch (error) {
        // TODO: Abort and log error
    } finally {
        await session.endSession();
    }
}

// Test cases
await task2_moneyTransfer('user1', 'user2', 50);   // ✓ Success
await task2_moneyTransfer('user1', 'user2', 1000); // ✗ Insufficient funds
```

---

### Task 3: Multi-Collection Order Transaction ⭐⭐

**Objective**: Create an order atomically updating multiple collections.

**Requirements**:
- Create order in orders collection
- Update inventory (reduce stock)
- Update user stats
- All operations succeed together or all rollback
- Handle inventory shortage

**Starter Code**:
```javascript
async function task3_createOrder(userId, productId, quantity) {
    const session = client.startSession();
    
    try {
        session.startTransaction();
        
        // TODO: Check inventory
        // TODO: Create order document
        // TODO: Reduce inventory
        // TODO: Update user order count
        // TODO: Commit
        
    } catch (error) {
        // TODO: Abort if any operation fails
    } finally {
        await session.endSession();
    }
}

// Test
await task3_createOrder('user1', 'prod1', 5);
```

---

### Task 4: Retry Logic Implementation ⭐⭐⭐

**Objective**: Implement robust retry logic for transient failures.

**Requirements**:
- Detect transient errors
- Implement exponential backoff
- Maximum 3 retries
- Log each attempt
- Handle permanent errors

**Starter Code**:
```javascript
async function task4_retryableTransaction(operation, maxRetries = 3) {
    // TODO: Implement retry loop
    // TODO: Detect transient errors
    // TODO: Implement exponential backoff
    // TODO: Return result or throw after max retries
}

// Usage
const operation = async (session) => {
    // Your database operation
};

await task4_retryableTransaction(operation);
```

---

### Task 5: Transaction State Verification ⭐⭐

**Objective**: Monitor and log transaction state throughout lifecycle.

**Requirements**:
- Log state at each lifecycle stage
- Verify `session.inTransaction()` returns correct values
- Check session state before/after commit/abort
- Handle session errors

**Starter Code**:
```javascript
async function task5_stateVerification() {
    const session = client.startSession();
    
    // TODO: Log initial state
    session.startTransaction();
    // TODO: Log in-transaction state
    // ... operations ...
    await session.commitTransaction();
    // TODO: Log post-commit state
    await session.endSession();
    // TODO: Log final state
}
```

---

### Task 6: Todo App Enhancement ⭐⭐⭐

**Objective**: Enhance the todo app with additional transaction features.

**Requirements**:

**Part A**: Implement "Complete Multiple Todos"
- Accept array of todo IDs
- Mark all as completed in single transaction
- Award bonuses atomically
- Update stats

**Part B**: Implement "Archive Old Todos"
- Find todos older than 30 days
- Move to archive collection
- Update completion stats
- Verify all operations succeed

**Part C**: Implement "Transfer List to User"
- Share a todo list with another user
- Create share record
- Send notification
- Ensure all operations atomic

**Starter Code**:
```javascript
// Part A
async function task6a_completeBatch(userId, todoIds) {
    // TODO: Implement batch completion with transaction
}

// Part B
async function task6b_archiveOldTodos(userId) {
    // TODO: Archive todos older than 30 days
}

// Part C
async function task6c_shareList(sourceUserId, targetUserId, listId) {
    // TODO: Share list atomically
}
```

---

### Task 7: Performance Analysis ⭐⭐⭐

**Objective**: Analyze transaction performance and optimize.

**Requirements**:
- Measure transaction execution time
- Compare with non-transactional operations
- Identify bottlenecks
- Propose optimizations
- Document findings

**Deliverable**:
```
Performance Report
─────────────────
Operation: Create Order

Time Breakdown:
├─ Session creation: 2ms
├─ Start transaction: 1ms
├─ Check inventory: 15ms ← Slowest!
├─ Create order: 5ms
├─ Update inventory: 8ms
├─ Update user stats: 3ms
├─ Commit: 12ms
└─ Total: 46ms

Optimization Suggestions:
1. Add index on productId for inventory lookup
2. Cache frequently accessed products
3. Use read concern 'local' instead of 'majority'
```

---

### Task 8: Comprehensive Case Study ⭐⭐⭐⭐

**Objective**: Design and implement a complete e-commerce scenario.

**Scenario**: Build a grocery delivery system

**Requirements**:
1. User places order with multiple items
2. Check if items in stock
3. Deduct from inventory
4. Create order document
5. Update user purchase history
6. Update seller stats
7. Create delivery task
8. Send confirmation notification
9. Log transaction

**Constraints**:
- All operations must succeed together
- Stock can't go negative
- Handle concurrent orders
- Implement retry logic
- Add comprehensive error handling

**Deliverable**:
- Complete implementation
- Test cases for success and failure scenarios
- Performance metrics
- Documentation of transaction flow

---

## Quiz Questions

1. What is the main requirement for multi-document transactions in MongoDB?
2. Explain the difference between `readConcern: 'local'` and `readConcern: 'majority'`.
3. What happens if an error occurs in the middle of a transaction?
4. How long can a MongoDB transaction run before timeout?
5. Can transactions span multiple databases? Why/why not?
6. What is snapshot isolation? Why is it important?
7. When should you use transactions vs denormalization?
8. How do you implement retry logic for transient errors?

---

## References

- [MongoDB Transactions Documentation](https://docs.mongodb.com/manual/transactions/)
- [ACID Properties in MongoDB](https://docs.mongodb.com/manual/core/transactions-intro/)
- [MongoDB Node.js Driver](https://www.mongodb.com/docs/drivers/node/)
- [Replica Sets Setup](https://docs.mongodb.com/manual/replication/)

---

## Troubleshooting

### Issue: "No replica set found"
```
Solution: Start MongoDB with --replSet option
mongod --replSet "rs0"
Then initialize: rs.initiate()
```

### Issue: "Transaction started without session"
```
Solution: Always pass { session } to operations
collection.updateOne({...}, {...}, { session })
```

### Issue: "Transaction timeout"
```
Solution: Break into smaller transactions
Or increase timeout with maxCommitTimeMS
```

### Issue: "Session has ended"
```
Solution: Don't use session after endSession()
Store result before closing session
```

---

## Conclusion

Transactions are essential for building reliable MongoDB applications. Master them through these labs and become proficient in:

✓ ACID guarantees  
✓ Multi-document atomicity  
✓ Error handling and recovery  
✓ Performance optimization  
✓ Production-ready code patterns  

**Good luck with your learning! 🚀**

---

*Last Updated: April 2026*  
*Lab Created For: Advanced Database Management System Course*
