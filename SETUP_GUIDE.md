# MongoDB Transactions Lab - Quick Setup Guide

## ⚡ 10-Minute Quick Start

### Step 1: Check Prerequisites (2 minutes)

```bash
# Check Node.js
node --version
npm --version

# Check MongoDB
mongod --version
mongosh --version

# Expected output:
# v16.x.x or higher (Node.js)
# 8.x.x or higher (npm)
# 5.0.0 or higher (MongoDB)
```

### Step 2: Setup MongoDB Replica Set (5 minutes)

#### Option A: Using Command Line
```bash
# Terminal 1: Start MongoDB as replica set
mkdir -p /data/db
mongod --replSet "rs0" --dbpath /data/db --port 27017

# Terminal 2: Initialize replica set
mongosh

# In mongosh shell:
rs.initiate()
rs.status()
```

#### Option B: Using Docker (Easiest)
```bash
docker run -d \
  --name mongodb-rs \
  -p 27017:27017 \
  mongo:5.0 \
  mongod --replSet "rs0"

docker exec mongodb-rs mongosh --eval "rs.initiate()"
```

#### Option C: MongoDB Atlas (Cloud - Recommended for Learning)
1. Go to https://www.mongodb.com/cloud/atlas
2. Create free account
3. Create free cluster (takes 1-2 minutes)
4. Get connection string: `mongodb+srv://user:password@cluster.mongodb.net/`
5. Update connection in code:
   ```javascript
   const MONGO_URI = 'mongodb+srv://user:password@cluster.mongodb.net/dbname';
   ```

### Step 3: Install Project Dependencies (2 minutes)

```bash
cd lab13
npm install
```

### Step 4: Verify Setup (1 minute)

```bash
# Test MongoDB connection
mongosh --eval "db.adminCommand('ping')"
# Should output: { ok: 1 }

# Run a basic example
npm run examples:basic
# Should see transaction logs and ✓ Success messages
```

---

## 🎯 What to Do Next

### For First-Time Users:

1. **Read the Overview** (5 minutes)
   ```bash
   cat README.md | head -50
   ```

2. **Read the Main Lab Manual** (30-60 minutes)
   ```bash
   # Best viewed in a text editor or markdown viewer
   code lab13.md
   # or
   nano lab13.md
   ```

3. **Run Examples** (20 minutes)
   ```bash
   npm run examples:basic       # 5 min
   npm run examples:errors      # 5 min
   npm run examples:todo        # 5 min
   ```

4. **Try the Web Application** (10 minutes)
   ```bash
   npm start
   # Open browser: http://localhost:3000
   ```

5. **Start Task 1** (30 minutes)
   ```bash
   # Open transactionBasic.js or server.js
   code transactionBasic.js
   # Follow Task 1 instructions in lab13.md
   ```

---

## 📚 File Guide

| File | Purpose | Read Time |
|------|---------|-----------|
| **README.md** | Project overview and structure | 10 min |
| **lab13.md** | Complete lab manual (START HERE!) | 60 min |
| **transactionBasic.js** | 6 foundational examples | 20 min |
| **transactionErrorHandling.js** | Error patterns | 15 min |
| **transactionTodoApp.js** | Real-world application | 15 min |
| **server.js** | Express + MongoDB setup | 10 min |
| **public/index.html** | Interactive UI | 5 min |
| **public/app.js** | Frontend logic | 10 min |

---

## 🔧 Common Issues & Fixes

### Issue: MongoDB not running

**Error**: `connect ECONNREFUSED 127.0.0.1:27017`

**Fix**:
```bash
# Check if MongoDB is running
ps aux | grep mongod

# If not, start it
mongod --replSet "rs0" --dbpath /data/db

# Or with Docker
docker start mongodb-rs
```

---

### Issue: Not a replica set

**Error**: `MongoServerError: not a replica set`

**Fix**:
```bash
# Initialize replica set
mongosh
> rs.initiate()
> rs.status()  # Wait for PRIMARY status
```

---

### Issue: npm install fails

**Error**: `npm ERR! Could not install dependencies`

**Fix**:
```bash
# Clear cache and reinstall
rm -rf node_modules package-lock.json
npm cache clean --force
npm install

# Or use specific version
npm install mongodb@5.0.0 express@4.18.2
```

---

### Issue: Cannot start server

**Error**: `EADDRINUSE: address already in use :::3000`

**Fix**:
```bash
# Kill process on port 3000
lsof -ti:3000 | xargs kill -9

# Or use different port
PORT=3001 npm start
```

---

## 📋 Verification Checklist

Run this checklist to ensure everything is working:

```bash
# 1. Check MongoDB is running
mongosh
> db.adminCommand('ping')  # Should return { ok: 1 }
> rs.status()              # Should show PRIMARY
> exit

# 2. Check project setup
npm list                    # Should show mongodb and express

# 3. Run basic example
npm run examples:basic      # Should complete without errors

# 4. Test connection in Node.js
node -e "
const { MongoClient } = require('mongodb');
(async () => {
  const client = new MongoClient('mongodb://localhost:27017');
  await client.connect();
  console.log('✓ Connected to MongoDB');
  await client.close();
})();
"
# Should output: ✓ Connected to MongoDB

# 5. Start web app (Ctrl+C to stop)
npm start
# Should show: Server running on http://localhost:3000
```

---

## 🎓 Learning Sequence

### Day 1: Fundamentals (2 hours)

- [ ] Setup MongoDB and verify connection
- [ ] Read README.md
- [ ] Read lab13.md (Introduction, ACID Properties sections)
- [ ] Run `npm run examples:basic`
- [ ] Study transactionBasic.js code
- [ ] Complete **Task 1: Basic Transaction**

### Day 2: Patterns (2 hours)

- [ ] Read lab13.md (Error Handling, Best Practices sections)
- [ ] Run `npm run examples:errors`
- [ ] Study transactionErrorHandling.js code
- [ ] Complete **Task 2: Money Transfer**
- [ ] Complete **Task 3: Order Transaction**

### Day 3: Application (2 hours)

- [ ] Read lab13.md (Practical Application section)
- [ ] Run `npm start` and explore todo app
- [ ] Run `npm run examples:todo`
- [ ] Study transactionTodoApp.js code
- [ ] Complete **Task 4: Retry Logic**

### Day 4: Challenge (2 hours)

- [ ] Complete **Task 5: State Verification**
- [ ] Complete **Task 6: Todo Enhancement** (Part A, B, C)
- [ ] Complete **Task 7: Performance Analysis**

### Day 5: Capstone (2 hours)

- [ ] Complete **Task 8: E-Commerce Case Study**
- [ ] Document findings and learnings
- [ ] Peer review with classmate

---

## 💡 Example: Your First Transaction

Create a file `myFirstTransaction.js`:

```javascript
const { MongoClient } = require('mongodb');

async function main() {
    const client = new MongoClient('mongodb://localhost:27017');
    
    try {
        await client.connect();
        console.log('✓ Connected to MongoDB');
        
        const db = client.db('transactions_lab');
        const session = client.startSession();
        
        try {
            // Start transaction
            session.startTransaction();
            console.log('✓ Transaction started');
            
            // Create collection
            const users = db.collection('users');
            
            // Insert first user
            await users.insertOne({
                userId: 'test1',
                name: 'Test User 1',
                balance: 100
            }, { session });
            console.log('✓ Inserted User 1');
            
            // Insert second user
            await users.insertOne({
                userId: 'test2',
                name: 'Test User 2',
                balance: 50
            }, { session });
            console.log('✓ Inserted User 2');
            
            // Commit
            await session.commitTransaction();
            console.log('✓ Transaction committed');
            
        } catch (error) {
            await session.abortTransaction();
            console.error('✗ Transaction failed:', error.message);
        } finally {
            await session.endSession();
        }
        
    } finally {
        await client.close();
        console.log('✓ Connection closed');
    }
}

main();
```

Run it:
```bash
node myFirstTransaction.js
```

Expected output:
```
✓ Connected to MongoDB
✓ Transaction started
✓ Inserted User 1
✓ Inserted User 2
✓ Transaction committed
✓ Connection closed
```

---

## 📞 Getting Help

### First, try these:

1. **Read the docs**
   - lab13.md has most answers
   - README.md has troubleshooting

2. **Check the examples**
   - Look for similar code in transactionBasic.js
   - See error handling patterns in transactionErrorHandling.js

3. **Run tests**
   - Use mongosh to verify data
   - Add console.logs to debug
   - Check MongoDB logs for server issues

### If still stuck:

1. Describe what you're trying to do
2. Show the error message
3. Share relevant code snippet
4. Ask instructor during lab hours

---

## 🎯 Success Criteria

By the end of this lab, you should:

✅ Understand ACID properties  
✅ Write multi-document transactions  
✅ Handle errors correctly  
✅ Implement retry logic  
✅ Optimize for performance  
✅ Apply to real-world scenarios  

---

## 📊 Time Estimates

| Activity | Time |
|----------|------|
| Setup | 15-30 min |
| Learning Basic Concepts | 1-2 hours |
| Hands-On Examples | 1-2 hours |
| Student Tasks (8 tasks) | 4-6 hours |
| **Total Lab Time** | **6-10 hours** |

---

## 🚀 You're Ready!

Everything is set up. Now:

1. Start with README.md
2. Move to lab13.md
3. Run examples
4. Complete tasks
5. Ask questions!

**Good luck! Let's master MongoDB transactions! 🎓**

---

*Quick Reference: Key Commands*

```bash
# Start MongoDB
mongod --replSet "rs0"

# Initialize replica set (one time only)
mongosh -eval "rs.initiate()"

# Install dependencies
npm install

# Run examples
npm run examples:basic
npm run examples:errors
npm run examples:todo

# Start web application
npm start

# Test connection
mongosh

# View documentation
code lab13.md
cat README.md
```
