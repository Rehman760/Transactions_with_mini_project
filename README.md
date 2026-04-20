# 📚 MongoDB Transactions Lab Manual

> **Advanced Database Management System - Laboratory 13**  
> Learn ACID transactions, multi-document atomicity, and production-ready error handling patterns.

## 📖 Overview

This comprehensive lab manual teaches MongoDB transactions through:

- ✅ **8 Complete Code Examples** covering basic to advanced scenarios
- ✅ **Interactive Todo Application** demonstrating real-world transaction usage
- ✅ **Detailed Documentation** with diagrams and explanations
- ✅ **8 Student Tasks** from beginner to advanced level
- ✅ **Best Practices** and production-ready patterns

### What You'll Learn

1. **ACID Properties** - Atomicity, Consistency, Isolation, Durability
2. **Transaction Lifecycle** - Start, execute, commit, abort, rollback
3. **Error Handling** - Retry logic, transient errors, recovery
4. **Real-World Patterns** - Money transfers, inventory management, batch operations
5. **Performance** - Optimization, best practices, anti-patterns

---

## 🚀 Quick Start

### Prerequisites

- **MongoDB 4.0+** with Replica Set
- **Node.js 12+**
- **npm 6+**

### Setup (5 minutes)

#### 1. Install Dependencies
```bash
npm install
```

#### 2. Start MongoDB with Replica Set

**Option A: Using mongod directly**
```bash
# Terminal 1 - Start MongoDB
mkdir -p /data/db
mongod --replSet "rs0" --dbpath /data/db --port 27017

# Terminal 2 - Initialize replica set
mongosh
> rs.initiate()
> rs.status()  # Should show "healthy"
```

**Option B: Using Docker**
```bash
docker run -d \
  --name mongodb \
  -p 27017:27017 \
  -e MONGO_INITDB_ROOT_USERNAME=admin \
  -e MONGO_INITDB_ROOT_PASSWORD=password \
  mongo:latest \
  mongod --replSet "rs0"

docker exec mongodb mongosh --eval "rs.initiate()"
```

**Option C: MongoDB Atlas (Cloud)**
- Create free account at https://www.mongodb.com/cloud/atlas
- Create a cluster (automatically has replica set)
- Update connection string in code

#### 3. Run Examples

```bash
# Basic transaction examples
npm run examples:basic

# Error handling patterns
npm run examples:errors

# Todo app demonstrations
npm run examples:todo

# Start web application
npm start
# Open http://localhost:3000
```

---

## 📁 Project Structure

```
lab13/
├── lab13.md                          # 📖 Full lab manual (READ FIRST!)
├── README.md                         # This file
├── package.json                      # Dependencies
├── server.js                         # Express server + MongoDB setup
│
├── transactionBasic.js               # 6 basic transaction examples
├── transactionErrorHandling.js       # Error handling patterns
├── transactionTodoApp.js             # Practical todo application
│
└── public/                           # Web UI files
    ├── index.html                    # Interactive todo interface
    ├── styles.css                    # Professional styling
    └── app.js                        # Frontend logic

Key Learning Files:
1. START HERE: lab13.md
2. Then: transactionBasic.js
3. Then: transactionErrorHandling.js
4. Then: transactionTodoApp.js
5. Practice: Tasks in lab13.md
```

---

## 📚 Learning Path

### Phase 1: Understanding (1-2 hours)

**Reading**:
- [ ] Read `lab13.md` sections: Introduction, ACID Properties, Transaction Types
- [ ] Review ACID diagram and transaction lifecycle diagram

**Code Study**:
```bash
# Run and examine basic examples
npm run examples:basic
```

**Key Concepts**:
- What are transactions?
- Why ACID matters?
- Single vs multi-document transactions

---

### Phase 2: Implementation (1-2 hours)

**Reading**:
- [ ] `lab13.md` sections: Transaction Lifecycle, Code Examples
- [ ] Study each code example in `transactionBasic.js`

**Hands-On**:
- [ ] Run examples
- [ ] Modify examples (change values, add logs)
- [ ] Test in mongosh shell

**Practice Task**:
- [ ] Complete **Task 1: Basic Transaction** (⭐)

---

### Phase 3: Advanced Patterns (1-2 hours)

**Reading**:
- [ ] `lab13.md` sections: Error Handling, Best Practices
- [ ] Study `transactionErrorHandling.js`

**Hands-On**:
```bash
npm run examples:errors
```

**Practice Tasks**:
- [ ] Complete **Task 2: Money Transfer** (⭐⭐)
- [ ] Complete **Task 3: Multi-Collection Order** (⭐⭐)
- [ ] Complete **Task 4: Retry Logic** (⭐⭐⭐)

---

### Phase 4: Real-World Application (1-2 hours)

**Reading**:
- [ ] `lab13.md` sections: Practical Application
- [ ] Study `transactionTodoApp.js`

**Hands-On**:
```bash
npm start
# Open http://localhost:3000 in browser
```

**Practice Tasks**:
- [ ] Complete **Task 6: Todo App Enhancement** (⭐⭐⭐)
- [ ] Complete **Task 7: Performance Analysis** (⭐⭐⭐)

---

### Phase 5: Comprehensive Challenge (1 hour)

**Practice Task**:
- [ ] Complete **Task 8: E-Commerce Case Study** (⭐⭐⭐⭐)

---

## 📖 Detailed Documentation

### File Descriptions

#### **lab13.md** (Main Reference - 2000+ lines)
Complete lab manual with:
- ACID properties explanation
- Transaction lifecycle diagrams
- 5 detailed code examples
- Error handling strategies
- Best practices (✅ DO / ❌ DON'T)
- 8 student tasks with starter code
- Troubleshooting guide
- Quiz questions

#### **transactionBasic.js** (500+ lines)
6 foundational examples:
1. Basic transaction structure
2. Money transfer (classic example)
3. Read concerns (local/majority/linearizable)
4. Write concerns (durability guarantees)
5. Isolation levels (snapshot isolation)
6. Multi-collection transactions

#### **transactionErrorHandling.js** (600+ lines)
6 error handling patterns:
1. Basic error handling with try-catch-finally
2. Retry logic for transient failures
3. Conditional rollback on business logic errors
4. Duplicate key error handling
5. Transaction state monitoring
6. Timeout handling

#### **transactionTodoApp.js** (700+ lines)
6 practical application examples:
1. Create premium todo with credits
2. Move todo between lists
3. Batch complete todos
4. Complete todo and award bonus
5. Delete todo with refund
6. Share list with another user

#### **server.js** (300+ lines)
Express server with:
- MongoDB client setup
- Collection initialization
- Error handling middleware
- API routes (expandable)
- Graceful shutdown

#### **public/index.html** (400+ lines)
Interactive web interface:
- User info dashboard
- Add todo form
- Todo list display
- Transaction log viewer
- Modal dialogs for actions
- Real-time updates

#### **public/styles.css** (600+ lines)
Professional styling:
- Responsive design
- Dark mode ready
- Smooth animations
- Accessible components
- Mobile-friendly

#### **public/app.js** (500+ lines)
Frontend logic:
- State management
- Todo CRUD operations
- Transaction simulation
- Real-time logging
- Modal handling

---

## 💡 Example: Money Transfer Transaction

### Code
```javascript
async function transferMoney(fromUserId, toUserId, amount) {
    const session = client.startSession();
    
    try {
        session.startTransaction({
            readConcern: { level: 'majority' },
            writeConcern: { w: 'majority' }
        });

        const users = db.collection('users');

        // Deduct from sender
        const deductResult = await users.updateOne(
            { userId: fromUserId, balance: { $gte: amount } },
            { $inc: { balance: -amount } },
            { session }
        );

        if (deductResult.modifiedCount === 0) {
            throw new Error('Insufficient funds');
        }

        // Add to receiver
        const addResult = await users.updateOne(
            { userId: toUserId },
            { $inc: { balance: amount } },
            { session }
        );

        if (addResult.modifiedCount === 0) {
            throw new Error('Recipient not found');
        }

        // Log transaction
        const logs = db.collection('transaction_logs');
        await logs.insertOne({
            from: fromUserId,
            to: toUserId,
            amount: amount,
            timestamp: new Date(),
            status: 'completed'
        }, { session });

        await session.commitTransaction();
        console.log('✓ Transfer completed');

    } catch (error) {
        await session.abortTransaction();
        console.error('✗ Transfer failed:', error.message);
        throw error;

    } finally {
        await session.endSession();
    }
}

// Usage
await transferMoney('user1', 'user2', 100);
// If any operation fails: both debit and credit are rolled back
```

### Why This Matters

**Without transactions**: 
- User1 balance reduced (-$100)
- Network error occurs
- User2 never receives money
- **Result: Money vanishes! ❌**

**With transactions**:
- User1 balance reduced (-$100)
- Network error occurs
- Transaction aborted
- User1 balance restored (+$100)
- **Result: Data consistency maintained! ✅**

---

## 🎯 Student Tasks Overview

| Task | Level | Time | Concepts |
|------|-------|------|----------|
| Task 1: Basic Transaction | ⭐ | 30min | Start/Commit/Abort |
| Task 2: Money Transfer | ⭐⭐ | 45min | Validation, Multi-step |
| Task 3: Order Transaction | ⭐⭐ | 45min | Multi-collection, Rollback |
| Task 4: Retry Logic | ⭐⭐⭐ | 60min | Error handling, Backoff |
| Task 5: State Verification | ⭐⭐ | 30min | Session lifecycle |
| Task 6: Todo Enhancement | ⭐⭐⭐ | 90min | Complex workflows |
| Task 7: Performance Analysis | ⭐⭐⭐ | 60min | Profiling, Optimization |
| Task 8: E-Commerce Case | ⭐⭐⭐⭐ | 120min | Complete system |

---

## 🔧 Troubleshooting

### MongoDB Connection Issues

**Problem**: "MongoServerError: not a replica set"
```bash
# Solution: Ensure replica set is initialized
mongosh
> rs.initiate()
> rs.status()  # Check if PRIMARY and SECONDARY show
```

**Problem**: "connect ECONNREFUSED 127.0.0.1:27017"
```bash
# Solution: Start MongoDB server
mongod --replSet "rs0"

# Or check if process is running
ps aux | grep mongod
```

### Code Execution Issues

**Problem**: "Session has ended"
```javascript
// ❌ Wrong: Using session after endSession()
await session.endSession();
await collection.find({}, { session });  // Error!

// ✅ Correct: Use result before ending
const result = await collection.find({}, { session }).toArray();
await session.endSession();
return result;
```

**Problem**: "Cannot start transaction without session"
```javascript
// ❌ Wrong: Operations without session
await collection.updateOne({...}, {...});

// ✅ Correct: Pass session to operations
await collection.updateOne({...}, {...}, { session });
```

### Environment Setup

**Using different MongoDB versions**:
```javascript
// In server.js, adjust connection string:
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017';

// For MongoDB Atlas:
const MONGO_URI = 'mongodb+srv://user:password@cluster0.mongodb.net/dbname';

// For Docker:
const MONGO_URI = 'mongodb://mongodb:27017';
```

---

## 📊 Performance Considerations

### Benchmark Results (on average hardware)

```
Operation                    Time        Note
─────────────────────────────────────────────────
Single insert (no trans)     2-5ms       Very fast
Insert with transaction      10-20ms     Session overhead
Money transfer (3 ops)       15-30ms     Including I/O
Batch insert (100 docs)      50-100ms    Good throughput
Order checkout (5 ops)       30-50ms     Acceptable
```

### Optimization Tips

1. **Use indexes** on frequently queried fields
2. **Minimize transaction scope** - only critical operations
3. **Choose appropriate read concern** - balance speed vs safety
4. **Implement connection pooling** - reuse connections
5. **Monitor transaction duration** - log slow transactions
6. **Batch operations** - reduce round trips

---

## 📝 Assessment Rubric

### For Each Student Task

**Functionality (40%)**
- ✅ Code executes without errors
- ✅ All requirements implemented
- ✅ Correct CRUD operations

**Error Handling (30%)**
- ✅ Try-catch-finally structure
- ✅ Proper abort on errors
- ✅ Meaningful error messages

**Code Quality (20%)**
- ✅ Well-commented code
- ✅ Clear variable names
- ✅ DRY principles followed

**Documentation (10%)**
- ✅ README explaining solution
- ✅ Example usage provided
- ✅ Performance notes

---

## 🔗 Additional Resources

### Official Documentation
- [MongoDB Transactions](https://docs.mongodb.com/manual/transactions/)
- [MongoDB Node.js Driver](https://www.mongodb.com/docs/drivers/node/)
- [Replica Sets](https://docs.mongodb.com/manual/replication/)

### Learning Materials
- MongoDB University (free courses)
- "MongoDB in Action" book
- Official MongoDB blog posts

### Tools
- **MongoDB Compass** - Visual database explorer
- **MongoDB Shell (mongosh)** - Interactive testing
- **Atlas Charts** - Data visualization

---

## 📋 Checklist Before Starting

- [ ] Node.js installed and working (`node --version`)
- [ ] npm installed (`npm --version`)
- [ ] MongoDB 4.0+ installed (`mongod --version`)
- [ ] Replica set initialized and running (`rs.status()`)
- [ ] Dependencies installed (`npm install`)
- [ ] All example files present
- [ ] lab13.md readable and understood

---

## 🎓 Learning Outcomes

After completing this lab, you should be able to:

✅ Explain ACID properties and their importance  
✅ Implement multi-document transactions  
✅ Handle transaction errors and implement retry logic  
✅ Design atomic operations for complex workflows  
✅ Optimize transaction performance  
✅ Debug transaction-related issues  
✅ Apply transactions to real-world scenarios  
✅ Compare transactional vs non-transactional approaches  

---

## 💬 FAQ

**Q: Do I need a replica set for transactions?**  
A: For multi-document transactions, yes. Single-document operations are always atomic. For learning, you can use a single-node replica set.

**Q: How long can a transaction run?**  
A: Default is 30 seconds. Can be configured per deployment. Keep transactions short!

**Q: What if my network fails mid-transaction?**  
A: MongoDB automatically rolls back. The operation is atomic.

**Q: Can I use transactions with MongoDB Atlas?**  
A: Yes! Atlas provides replica sets by default. Just use standard connection string.

**Q: Why is write concern important?**  
A: It determines when MongoDB acknowledges a write - trades speed for durability.

---

## 📞 Support

For issues or questions:
1. Check the **Troubleshooting** section in lab13.md
2. Review example code and comments
3. Test with simpler code first
4. Consult official MongoDB documentation
5. Ask instructor during lab hours

---

## 📄 License

This lab manual and all code examples are provided for educational purposes.

---

**Happy Learning! 🚀**

*Last Updated: April 2026*  
*Designed for: Advanced Database Management System Course*
