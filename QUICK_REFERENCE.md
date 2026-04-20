# MongoDB Transactions Lab - Quick Reference Guide

## 🔑 Key Concepts at a Glance

### ACID Properties

| Property | Meaning | Example |
|----------|---------|---------|
| **A**tomicity | All-or-nothing | Money transfer: both succeed or both fail |
| **C**onsistency | Valid state → Valid state | No negative balances |
| **I**solation | No interference | Each transaction sees consistent snapshot |
| **D**urability | Once committed, persists | Data survives server crashes |

---

## 💾 Basic Transaction Pattern

```javascript
const session = client.startSession();

try {
    session.startTransaction();
    
    // ... perform operations with { session }
    
    await session.commitTransaction();
} catch (error) {
    await session.abortTransaction();
} finally {
    await session.endSession();
}
```

---

## 🔍 Transaction Options

```javascript
session.startTransaction({
    // Read Concern: What data consistency to see
    readConcern: { level: 'majority' },
    
    // Write Concern: How durable writes must be
    writeConcern: { w: 'majority', j: true },
    
    // Timeout: How long transaction can run
    maxCommitTimeMS: 10000
});
```

---

## 📊 Read Concern Levels

| Level | Speed | Safety | Use Case |
|-------|-------|--------|----------|
| `local` | ⚡⚡⚡ Fastest | Low | Internal operations |
| `majority` | ⚡⚡ Medium | Medium | Default, balanced |
| `linearizable` | ⚡ Slowest | Highest | Financial transactions |

---

## 💿 Write Concern Options

```javascript
// Acknowledge by primary only (default)
{ w: 1 }

// Acknowledge by majority of replicas
{ w: 'majority' }

// Wait for journal (disk)
{ j: true }

// Combined: safest
{ w: 'majority', j: true }
```

---

## ⚡ Common Transaction Operations

### Insert Multiple
```javascript
const result = await collection.insertOne(doc, { session });
```

### Update with Conditions
```javascript
const result = await collection.updateOne(
    { userId: 'user1', balance: { $gte: 100 } },
    { $inc: { balance: -100 } },
    { session }
);

if (result.modifiedCount === 0) {
    throw new Error('Condition failed');
}
```

### Delete
```javascript
const result = await collection.deleteOne(
    { _id: ObjectId("123") },
    { session }
);
```

### Find (Read)
```javascript
const data = await collection.find(
    { userId: 'user1' },
    { session }
).toArray();
```

### Aggregate
```javascript
const result = await collection.aggregate(
    [{ $match: { ... } }, { $group: { ... } }],
    { session }
).toArray();
```

---

## 🆚 With vs Without Transactions

### ❌ Without Transaction (Dangerous)
```javascript
// Step 1
collection.updateOne({ _id: 'user1' }, { $inc: { balance: -100 } });

// ERROR HERE! (Network fails)

// Step 2 never executes
collection.updateOne({ _id: 'user2' }, { $inc: { balance: +100 } });

// Result: User1 lost $100, User2 got nothing! 😱
```

### ✅ With Transaction (Safe)
```javascript
const session = client.startSession();
try {
    session.startTransaction();
    
    // Step 1
    const r1 = await collection.updateOne(
        { _id: 'user1' },
        { $inc: { balance: -100 } },
        { session }
    );
    
    // ERROR HERE! (Network fails)
    
    // Step 2 never executes
    const r2 = await collection.updateOne(
        { _id: 'user2' },
        { $inc: { balance: +100 } },
        { session }
    );
    
    await session.commitTransaction();
} catch (error) {
    await session.abortTransaction();
    // Result: Both users' balances unchanged! ✓
}
```

---

## 🐛 Common Errors & Solutions

| Error | Cause | Solution |
|-------|-------|----------|
| "not a replica set" | Standalone MongoDB | `mongod --replSet "rs0"` |
| "Cannot start transaction without session" | Missing `{ session }` | Add session to all operations |
| "Session has ended" | Using after `endSession()` | Get result before ending |
| "Transaction timeout" | Operations too slow | Use smaller transactions |
| "WriteConflict" | Concurrent writes | Implement retry logic |

---

## 🔄 Retry Pattern for Transient Errors

```javascript
async function retryableTransaction(operation, maxRetries = 3) {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        const session = client.startSession();
        try {
            session.startTransaction();
            const result = await operation(session);
            await session.commitTransaction();
            return result;
        } catch (error) {
            await session.abortTransaction();
            
            if (error.hasErrorLabel('TransientTransactionError') && 
                attempt < maxRetries) {
                // Exponential backoff
                await new Promise(r => 
                    setTimeout(r, 100 * Math.pow(2, attempt - 1))
                );
            } else {
                throw error;
            }
        } finally {
            await session.endSession();
        }
    }
}
```

---

## 📋 Transaction Checklist

- [ ] MongoDB is running with `--replSet`
- [ ] Replica set is initialized (`rs.initiate()`)
- [ ] Session created with `client.startSession()`
- [ ] Transaction started with `session.startTransaction()`
- [ ] All operations include `{ session }` parameter
- [ ] Error handling with try-catch-finally
- [ ] Session ended with `await session.endSession()`
- [ ] Commit or abort called explicitly

---

## 📊 File Structure Quick Reference

```
lab13/
├── 📖 SETUP_GUIDE.md          ← START HERE (15 min setup)
├── 📖 README.md               ← Project overview
├── 📖 lab13.md                ← MAIN MANUAL (read carefully!)
│
├── 💻 transactionBasic.js     ← 6 examples of basic transactions
├── 💻 transactionErrorHandling.js ← Error handling patterns  
├── 💻 transactionTodoApp.js   ← Real-world todo app
├── 💻 server.js               ← Express server
│
└── 🎨 public/
    ├── index.html             ← Interactive UI
    ├── styles.css             ← Beautiful styling
    └── app.js                 ← Frontend logic
```

---

## 🎯 Learning Path

```
Week 1:
├─ Day 1: Setup & Theory (SETUP_GUIDE + lab13.md intro)
├─ Day 2: Examples (run npm run examples:*)
└─ Day 3: Task 1-3 (Basic implementations)

Week 2:
├─ Day 1: Error Handling (Task 4-5)
├─ Day 2: Web App (Task 6)
└─ Day 3: Analysis & Challenge (Task 7-8)
```

---

## 💬 FAQ Quick Answers

**Q: Do I need a replica set?**  
A: Yes, for multi-doc transactions. Single-node replica set is fine for learning.

**Q: How long can transactions run?**  
A: Default 30 seconds. Keep them short!

**Q: What if I lose network mid-transaction?**  
A: MongoDB rolls back automatically. ACID guaranteed.

**Q: Single document always atomic?**  
A: Yes! Transactions only needed for multiple operations.

**Q: Can transactions span multiple databases?**  
A: No, only within one database.

---

## 🔗 Key Resources

- **Official Docs**: https://docs.mongodb.com/manual/transactions/
- **Node.js Driver**: https://www.mongodb.com/docs/drivers/node/
- **Examples in this Lab**: transactionBasic.js
- **Reference Manual**: lab13.md

---

## ⏱️ Time Estimates

| Task | Time | Difficulty |
|------|------|------------|
| Setup | 15 min | ⭐ |
| Task 1 | 30 min | ⭐ |
| Task 2 | 45 min | ⭐⭐ |
| Task 3 | 45 min | ⭐⭐ |
| Task 4 | 60 min | ⭐⭐⭐ |
| Task 6 | 90 min | ⭐⭐⭐ |
| Task 8 | 120 min | ⭐⭐⭐⭐ |

---

## 🎓 What You'll Master

After this lab:
- ✅ ACID transactions in real databases
- ✅ Atomic multi-document operations
- ✅ Production-grade error handling
- ✅ Performance optimization
- ✅ Real-world application patterns

---

## 🚀 Commands Cheat Sheet

```bash
# Setup
npm install
mongod --replSet "rs0"
mongosh -eval "rs.initiate()"

# Run Examples
npm run examples:basic
npm run examples:errors
npm run examples:todo

# Start App
npm start

# Test Connection
mongosh -eval "db.adminCommand('ping')"
```

---

**Print this page as a study guide! 📄**

*Keep this as a desktop reference while coding*
