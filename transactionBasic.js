/**
 * MongoDB Transactions - Basic Examples
 * 
 * This file demonstrates fundamental transaction concepts:
 * 1. Single Document Transactions (implicit)
 * 2. Multi-Document Transactions (explicit)
 * 3. Transaction States
 * 4. ACID Properties
 */

const { MongoClient, ClientSession } = require('mongodb');

/**
 * Example 1: Basic Transaction Structure
 * 
 * MongoDB transactions follow this pattern:
 * 1. Start a session
 * 2. Start transaction
 * 3. Perform operations
 * 4. Commit or Abort
 */
async function basicTransactionExample(client) {
    console.log('\n' + '='.repeat(60));
    console.log('Example 1: Basic Transaction Structure');
    console.log('='.repeat(60));

    const db = client.db('transactions_lab');
    const session = client.startSession();

    try {
        // Start transaction
        session.startTransaction();

        // Perform multiple operations within transaction
        const usersCollection = db.collection('users');

        // Operation 1: Insert first user
        const insertResult1 = await usersCollection.insertOne(
            {
                userId: 'USER001',
                name: 'Alice Johnson',
                email: 'alice@example.com',
                balance: 1000,
                createdAt: new Date()
            },
            { session } // Important: Must pass session to make operation part of transaction
        );
        console.log('✓ Inserted User 1:', insertResult1.insertedId);

        // Operation 2: Insert second user
        const insertResult2 = await usersCollection.insertOne(
            {
                userId: 'USER002',
                name: 'Bob Smith',
                email: 'bob@example.com',
                balance: 500,
                createdAt: new Date()
            },
            { session }
        );
        console.log('✓ Inserted User 2:', insertResult2.insertedId);

        // Commit the transaction (all operations succeed together)
        await session.commitTransaction();
        console.log('✓ Transaction committed successfully');

    } catch (error) {
        // If any error occurs, all operations are rolled back
        console.error('✗ Transaction error:', error.message);
        await session.abortTransaction();
        console.log('✓ Transaction aborted - all changes rolled back');
    } finally {
        await session.endSession();
    }
}

/**
 * Example 2: Money Transfer Transaction
 * 
 * This is a classic example of multi-document transaction:
 * - Transfer money from account A to account B
 * - Both operations must succeed or both must fail
 * - Demonstrates ACID properties
 */
async function moneyTransferTransaction(client) {
    console.log('\n' + '='.repeat(60));
    console.log('Example 2: Money Transfer Transaction (ACID Guarantee)');
    console.log('='.repeat(60));

    const db = client.db('transactions_lab');
    const session = client.startSession();
    const usersCollection = db.collection('users');

    try {
        // Step 1: Prepare - Create/Update accounts before transaction
        await usersCollection.updateOne(
            { userId: 'USER001' },
            { $set: { balance: 1000 } },
            { upsert: true }
        );

        await usersCollection.updateOne(
            { userId: 'USER002' },
            { $set: { balance: 500 } },
            { upsert: true }
        );

        console.log('Initial Balances:');
        console.log('  USER001: $1000');
        console.log('  USER002: $500');

        // Step 2: Transfer $100 from USER001 to USER002
        const transferAmount = 100;

        session.startTransaction();

        // Operation 1: Deduct from sender
        const deductResult = await usersCollection.updateOne(
            { userId: 'USER001', balance: { $gte: transferAmount } },
            { $inc: { balance: -transferAmount } },
            { session }
        );

        if (deductResult.modifiedCount === 0) {
            throw new Error('Insufficient balance in USER001');
        }
        console.log(`✓ Deducted $${transferAmount} from USER001`);

        // Operation 2: Add to receiver
        const addResult = await usersCollection.updateOne(
            { userId: 'USER002' },
            { $inc: { balance: transferAmount } },
            { session }
        );

        if (addResult.modifiedCount === 0) {
            throw new Error('Failed to update USER002');
        }
        console.log(`✓ Added $${transferAmount} to USER002`);

        // Commit transaction
        await session.commitTransaction();
        console.log('✓ Transfer transaction committed');

        // Step 3: Display final balances
        const finalUser1 = await usersCollection.findOne({ userId: 'USER001' });
        const finalUser2 = await usersCollection.findOne({ userId: 'USER002' });

        console.log('\nFinal Balances:');
        console.log(`  USER001: $${finalUser1.balance}`);
        console.log(`  USER002: $${finalUser2.balance}`);

    } catch (error) {
        console.error('✗ Transfer failed:', error.message);
        await session.abortTransaction();
        console.log('✓ Transaction aborted - balances unchanged (ACID guarantee)');
    } finally {
        await session.endSession();
    }
}

/**
 * Example 3: Transaction Read Concerns
 * 
 * Read concerns control the consistency and isolation properties of read operations:
 * - local: Read data that hasn't been committed (default for single-doc transactions)
 * - available: Equivalent to local for replica sets
 * - majority: Read data that is acknowledged by majority of replicas
 * - linearizable: Strongest consistency - all reads see latest committed data
 */
async function transactionReadConcerns(client) {
    console.log('\n' + '='.repeat(60));
    console.log('Example 3: Transaction Read Concerns');
    console.log('='.repeat(60));

    const db = client.db('transactions_lab');
    const session = client.startSession();

    try {
        // Different read concern options
        const readConcerns = [
            { level: 'local', description: 'Default - reads uncommitted data' },
            { level: 'majority', description: 'Reads data acknowledged by majority' },
            { level: 'linearizable', description: 'Strongest consistency level' }
        ];

        console.log('\nAvailable Read Concerns:');
        readConcerns.forEach((rc, index) => {
            console.log(`${index + 1}. ${rc.level.toUpperCase()}: ${rc.description}`);
        });

        // Example with majority read concern
        session.startTransaction({
            readConcern: { level: 'majority' }
        });

        const usersCollection = db.collection('users');
        const users = await usersCollection.find({}, { session }).toArray();

        console.log(`\n✓ Read ${users.length} documents with majority read concern`);

        await session.commitTransaction();

    } catch (error) {
        console.error('✗ Error:', error.message);
        await session.abortTransaction();
    } finally {
        await session.endSession();
    }
}

/**
 * Example 4: Transaction Write Concerns
 * 
 * Write concerns define the level of acknowledgment requested from MongoDB:
 * - { w: 1 }: Acknowledged by primary (default)
 * - { w: 'majority' }: Acknowledged by majority of replicas
 * - { j: true }: Journaled to disk
 */
async function transactionWriteConcerns(client) {
    console.log('\n' + '='.repeat(60));
    console.log('Example 4: Transaction Write Concerns');
    console.log('='.repeat(60));

    const db = client.db('transactions_lab');
    const session = client.startSession();

    try {
        session.startTransaction({
            writeConcern: { w: 'majority', j: true }
        });

        const usersCollection = db.collection('users');

        const result = await usersCollection.insertOne(
            {
                userId: 'USER003',
                name: 'Charlie Brown',
                email: 'charlie@example.com',
                balance: 750,
                transactionType: 'write_concern_demo',
                createdAt: new Date()
            },
            { session }
        );

        console.log('✓ Document inserted with write concern: { w: "majority", j: true }');
        console.log('  This ensures data is acknowledged by majority and journaled');

        await session.commitTransaction();
        console.log('✓ Transaction committed with strong durability guarantee');

    } catch (error) {
        console.error('✗ Error:', error.message);
        await session.abortTransaction();
    } finally {
        await session.endSession();
    }
}

/**
 * Example 5: Transaction Isolation Levels
 * 
 * MongoDB supports SNAPSHOT isolation for multi-document transactions:
 * - All reads within a transaction see consistent snapshot
 * - No dirty reads, non-repeatable reads, or phantom reads
 */
async function transactionIsolationLevels(client) {
    console.log('\n' + '='.repeat(60));
    console.log('Example 5: Transaction Isolation (SNAPSHOT)');
    console.log('='.repeat(60));

    const db = client.db('transactions_lab');
    const session = client.startSession();

    try {
        // Start transaction with explicit settings
        session.startTransaction({
            isolation: 'snapshot', // Default for MongoDB transactions
            readConcern: { level: 'majority' },
            writeConcern: { w: 'majority' }
        });

        const usersCollection = db.collection('users');

        // Read 1: Get all users
        const readFirst = await usersCollection.find({}, { session }).toArray();
        console.log(`✓ First read: Found ${readFirst.length} users`);

        // Update: Add a new user outside the transaction
        // (This won't be visible inside the transaction)
        const usersCollectionNoSession = db.collection('users');
        await usersCollectionNoSession.insertOne({
            userId: 'USER004',
            name: 'David Wilson',
            email: 'david@example.com',
            balance: 600,
            createdAt: new Date()
        });

        // Read 2: Get users again within same transaction
        const readSecond = await usersCollection.find({}, { session }).toArray();
        console.log(`✓ Second read: Found ${readSecond.length} users (same as first read)`);
        console.log('  Note: New user added outside transaction is NOT visible inside transaction');
        console.log('  This demonstrates SNAPSHOT isolation');

        await session.commitTransaction();

    } catch (error) {
        console.error('✗ Error:', error.message);
        await session.abortTransaction();
    } finally {
        await session.endSession();
    }
}

/**
 * Example 6: Multi-Document Transaction with Multiple Collections
 * 
 * Demonstrates transactions spanning multiple collections
 */
async function multiCollectionTransaction(client) {
    console.log('\n' + '='.repeat(60));
    console.log('Example 6: Multi-Collection Transaction');
    console.log('='.repeat(60));

    const db = client.db('transactions_lab');
    const session = client.startSession();

    try {
        session.startTransaction();

        const usersCollection = db.collection('users');
        const ordersCollection = db.collection('orders');
        const inventoryCollection = db.collection('inventory');

        // Operation 1: Update user balance (users collection)
        await usersCollection.updateOne(
            { userId: 'USER001' },
            { $inc: { balance: -50 } },
            { session }
        );
        console.log('✓ Updated user balance in users collection');

        // Operation 2: Create order (orders collection)
        const orderResult = await ordersCollection.insertOne(
            {
                orderId: 'ORDER001',
                userId: 'USER001',
                items: [{ productId: 'PROD001', quantity: 1, price: 50 }],
                totalAmount: 50,
                status: 'pending',
                createdAt: new Date()
            },
            { session }
        );
        console.log('✓ Created order in orders collection');

        // Operation 3: Reduce inventory (inventory collection)
        await inventoryCollection.updateOne(
            { productId: 'PROD001' },
            { $inc: { quantity: -1 } },
            { session }
        );
        console.log('✓ Updated inventory in inventory collection');

        await session.commitTransaction();
        console.log('✓ All operations across 3 collections committed atomically');

    } catch (error) {
        console.error('✗ Error:', error.message);
        await session.abortTransaction();
        console.log('✓ Transaction aborted - all 3 collections rolled back');
    } finally {
        await session.endSession();
    }
}

/**
 * Main execution function
 */
async function runExamples() {
    const client = new MongoClient('mongodb://localhost:27017', {
        useNewUrlParser: true,
        useUnifiedTopology: true
    });

    try {
        await client.connect();
        console.log('\n✓ Connected to MongoDB\n');

        // Clear collections before running examples
        const db = client.db('transactions_lab');
        await db.collection('users').deleteMany({});
        await db.collection('orders').deleteMany({});
        await db.collection('inventory').deleteMany({});
        console.log('✓ Collections cleared for fresh start\n');

        // Run all examples
        await basicTransactionExample(client);
        await moneyTransferTransaction(client);
        await transactionReadConcerns(client);
        await transactionWriteConcerns(client);
        await transactionIsolationLevels(client);
        await multiCollectionTransaction(client);

        console.log('\n' + '='.repeat(60));
        console.log('All examples completed successfully!');
        console.log('='.repeat(60) + '\n');

    } catch (error) {
        console.error('Error running examples:', error);
    } finally {
        await client.close();
    }
}

// Export functions for use in other modules
module.exports = {
    basicTransactionExample,
    moneyTransferTransaction,
    transactionReadConcerns,
    transactionWriteConcerns,
    transactionIsolationLevels,
    multiCollectionTransaction,
    runExamples
};

// Run examples if this file is executed directly
if (require.main === module) {
    runExamples();
}
