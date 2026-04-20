/**
 * MongoDB Transactions - Error Handling & Advanced Scenarios
 * 
 * This file demonstrates:
 * 1. Error handling in transactions
 * 2. Retry logic for transient failures
 * 3. Rollback scenarios
 * 4. Connection failure handling
 * 5. Transaction timeout handling
 */

const { MongoClient } = require('mongodb');

/**
 * Example 1: Basic Error Handling
 * 
 * Demonstrates try-catch-finally pattern with transactions
 */
async function basicErrorHandling(client) {
    console.log('\n' + '='.repeat(60));
    console.log('Example 1: Basic Error Handling in Transactions');
    console.log('='.repeat(60));

    const db = client.db('transactions_lab');
    const session = client.startSession();

    try {
        session.startTransaction();

        const usersCollection = db.collection('users');

        // Initialize user balances
        await usersCollection.updateOne(
            { userId: 'TRANSFER_USER_1' },
            { $set: { balance: 100 } },
            { session, upsert: true }
        );

        await usersCollection.updateOne(
            { userId: 'TRANSFER_USER_2' },
            { $set: { balance: 0 } },
            { session, upsert: true }
        );

        console.log('✓ Initialized user accounts');

        // Simulate operation that requires validation
        const sourceBalance = 100;
        const transferAmount = 150; // More than available

        if (sourceBalance < transferAmount) {
            // Throw custom error before any database operation
            throw new Error(`Insufficient funds: ${sourceBalance} < ${transferAmount}`);
        }

        // This won't execute because of the error
        await usersCollection.updateOne(
            { userId: 'TRANSFER_USER_1' },
            { $inc: { balance: -transferAmount } },
            { session }
        );

        await session.commitTransaction();

    } catch (error) {
        console.error('✗ Transaction failed:', error.message);

        // Attempt to abort transaction
        try {
            await session.abortTransaction();
            console.log('✓ Transaction aborted successfully');
        } catch (abortError) {
            console.error('✗ Error during abort:', abortError.message);
        }

    } finally {
        // Always end session
        await session.endSession();
        console.log('✓ Session ended');
    }
}

/**
 * Example 2: Handling Transient Errors with Retry Logic
 * 
 * Some errors are transient and operations can be retried:
 * - Network timeouts
 * - Temporary connection issues
 * - Write conflicts
 */
async function retryTransactionLogic(client) {
    console.log('\n' + '='.repeat(60));
    console.log('Example 2: Retry Logic for Transient Failures');
    console.log('='.repeat(60));

    const db = client.db('transactions_lab');
    const maxRetries = 3;
    const retryDelayMs = 1000;

    /**
     * Transient error types that warrant retry
     */
    function isTransientError(error) {
        const transientErrorCodes = [
            50, // ExceededTimeLimit
            11601, // InterruptedAtShutdown
            11602, // InterruptedDueToReplSetReconfiguration
            13435, // NotMaster
            13436, // NotMasterNoSlaveOk
        ];

        return transientErrorCodes.includes(error.code) ||
            error.message.includes('ECONNREFUSED') ||
            error.message.includes('timeout');
    }

    /**
     * Helper function to retry transaction
     */
    async function executeWithRetry(operation, retryCount = 0) {
        const session = client.startSession();

        try {
            session.startTransaction();
            const result = await operation(session);
            await session.commitTransaction();
            console.log(`✓ Operation succeeded on attempt ${retryCount + 1}`);
            return result;

        } catch (error) {
            await session.abortTransaction();

            // Check if error is transient and retries remain
            if (isTransientError(error) && retryCount < maxRetries) {
                console.warn(`⚠ Transient error: ${error.message}`);
                console.log(`  Retrying... (${retryCount + 1}/${maxRetries})`);

                // Wait before retry
                await new Promise(resolve => setTimeout(resolve, retryDelayMs));

                // Recursive retry
                return executeWithRetry(operation, retryCount + 1);

            } else if (retryCount >= maxRetries) {
                console.error('✗ Max retries exceeded');
                throw error;
            } else {
                console.error('✗ Non-transient error:', error.message);
                throw error;
            }

        } finally {
            await session.endSession();
        }
    }

    // Example operation to retry
    const operation = async (session) => {
        const usersCollection = db.collection('users');

        // Simulate some database work
        const result = await usersCollection.insertOne(
            {
                userId: 'RETRY_USER_' + Date.now(),
                name: 'Test User',
                email: `retry_${Date.now()}@example.com`,
                balance: 500,
                createdAt: new Date()
            },
            { session }
        );

        return result;
    };

    try {
        await executeWithRetry(operation);
        console.log('✓ Transaction completed with retry logic');
    } catch (error) {
        console.error('✗ Operation failed after all retries:', error.message);
    }
}

/**
 * Example 3: Rollback on Specific Conditions
 * 
 * Demonstrates intentional rollback based on business logic
 */
async function conditionalRollback(client) {
    console.log('\n' + '='.repeat(60));
    console.log('Example 3: Conditional Rollback');
    console.log('='.repeat(60));

    const db = client.db('transactions_lab');
    const session = client.startSession();

    try {
        // Prepare initial data
        const usersCollection = db.collection('users');
        const ordersCollection = db.collection('orders');

        await usersCollection.updateOne(
            { userId: 'CONDITION_USER_1' },
            { $set: { balance: 1000, accountStatus: 'active' } },
            { upsert: true }
        );

        session.startTransaction();

        // Operation 1: Deduct from balance
        const deductResult = await usersCollection.updateOne(
            { userId: 'CONDITION_USER_1' },
            { $inc: { balance: -500 } },
            { session }
        );
        console.log('✓ Deducted $500 from account');

        // Operation 2: Check business condition
        const userDoc = await usersCollection.findOne(
            { userId: 'CONDITION_USER_1' },
            { session }
        );

        // Business rule: Account balance cannot go below $100
        if (userDoc.balance < 100) {
            throw new Error(
                `Business rule violation: Balance (${userDoc.balance}) ` +
                `cannot go below minimum ($100). Rolling back.`
            );
        }

        // Operation 3: Create order
        await ordersCollection.insertOne(
            {
                orderId: 'COND_ORDER_' + Date.now(),
                userId: 'CONDITION_USER_1',
                amount: 500,
                status: 'confirmed',
                createdAt: new Date()
            },
            { session }
        );
        console.log('✓ Order created');

        await session.commitTransaction();
        console.log('✓ All conditions met - transaction committed');

    } catch (error) {
        console.error('✗ Condition failed:', error.message);
        try {
            await session.abortTransaction();
            console.log('✓ Transaction rolled back - balance restored');
        } catch (abortError) {
            console.error('✗ Error during rollback:', abortError.message);
        }
    } finally {
        await session.endSession();
    }
}

/**
 * Example 4: Handling Duplicate Key Errors
 * 
 * Demonstrates handling unique constraint violations
 */
async function handleDuplicateKeyError(client) {
    console.log('\n' + '='.repeat(60));
    console.log('Example 4: Handling Duplicate Key Errors');
    console.log('='.repeat(60));

    const db = client.db('transactions_lab');
    const session = client.startSession();

    try {
        const usersCollection = db.collection('users');

        // Ensure unique index on email
        await usersCollection.createIndex({ email: 1 }, { unique: true });

        // Insert initial user
        await usersCollection.deleteOne({ email: 'duplicate@example.com' });
        await usersCollection.insertOne({
            userId: 'EXISTING_USER',
            name: 'Existing User',
            email: 'duplicate@example.com',
            balance: 100
        });

        console.log('✓ Initial user created with email: duplicate@example.com');

        // Try to insert duplicate
        session.startTransaction();

        try {
            await usersCollection.insertOne(
                {
                    userId: 'NEW_USER',
                    name: 'New User',
                    email: 'duplicate@example.com', // Duplicate!
                    balance: 100
                },
                { session }
            );

            await session.commitTransaction();

        } catch (transactionError) {
            // Check if error is duplicate key error
            if (transactionError.code === 11000 || transactionError.message.includes('duplicate')) {
                console.error('✗ Duplicate key error:', transactionError.message);
                console.log('  Field: email (must be unique)');

                await session.abortTransaction();
                console.log('✓ Transaction rolled back');

                // Business logic: Try with different email
                console.log('  Attempting with different email...');

                const retrySession = client.startSession();
                try {
                    retrySession.startTransaction();

                    await usersCollection.insertOne(
                        {
                            userId: 'NEW_USER',
                            name: 'New User',
                            email: `newuser_${Date.now()}@example.com`,
                            balance: 100
                        },
                        { session: retrySession }
                    );

                    await retrySession.commitTransaction();
                    console.log('✓ Successfully inserted with unique email');

                } catch (retryError) {
                    await retrySession.abortTransaction();
                    throw retryError;
                } finally {
                    await retrySession.endSession();
                }

            } else {
                throw transactionError;
            }
        }

    } catch (error) {
        console.error('✗ Unexpected error:', error.message);
    } finally {
        await session.endSession();
    }
}

/**
 * Example 5: Transaction State Monitoring
 * 
 * Demonstrates how to check and monitor transaction state
 */
async function monitorTransactionState(client) {
    console.log('\n' + '='.repeat(60));
    console.log('Example 5: Transaction State Monitoring');
    console.log('='.repeat(60));

    const db = client.db('transactions_lab');
    const session = client.startSession();

    try {
        // Check session state before transaction
        console.log('Session state before transaction:');
        console.log(`  In transaction: ${session.inTransaction()}`);
        console.log(`  Has ended: ${session.hasEnded}`);

        session.startTransaction();
        console.log('\n✓ Transaction started');
        console.log('Session state during transaction:');
        console.log(`  In transaction: ${session.inTransaction()}`);

        // Perform some operations
        const usersCollection = db.collection('users');
        await usersCollection.insertOne(
            {
                userId: 'MONITOR_USER',
                name: 'Monitor Test',
                email: `monitor_${Date.now()}@example.com`,
                balance: 999,
                createdAt: new Date()
            },
            { session }
        );

        console.log('\n✓ Operation performed within transaction');

        // Check state before commit
        console.log('Session state before commit:');
        console.log(`  In transaction: ${session.inTransaction()}`);

        await session.commitTransaction();
        console.log('\n✓ Transaction committed');

        // Check state after commit
        console.log('Session state after commit:');
        console.log(`  In transaction: ${session.inTransaction()}`);
        console.log(`  Has ended: ${session.hasEnded}`);

    } catch (error) {
        console.error('✗ Error:', error.message);
        if (session.inTransaction()) {
            await session.abortTransaction();
            console.log('✓ Transaction aborted');
        }
    } finally {
        await session.endSession();
        console.log('\n✓ Session ended');
        console.log(`Final state - Has ended: ${session.hasEnded}`);
    }
}

/**
 * Example 6: Timeout Handling
 * 
 * Demonstrates transaction timeout configuration
 */
async function transactionTimeout(client) {
    console.log('\n' + '='.repeat(60));
    console.log('Example 6: Transaction Timeout');
    console.log('='.repeat(60));

    const db = client.db('transactions_lab');
    const session = client.startSession({
        // Default transaction timeout is 30 seconds
        // Can be configured per deployment
    });

    try {
        session.startTransaction({
            readConcern: { level: 'majority' },
            writeConcern: { w: 'majority' },
            // Timeout is managed at the server level
        });

        console.log('✓ Transaction started');
        console.log('  Transaction timeout: 30 seconds (server default)');

        const usersCollection = db.collection('users');

        // Perform operations quickly to avoid timeout
        const operations = [];
        for (let i = 0; i < 3; i++) {
            operations.push(
                usersCollection.insertOne(
                    {
                        userId: `TIMEOUT_USER_${i}`,
                        name: `User ${i}`,
                        email: `timeout_user_${i}_${Date.now()}@example.com`,
                        balance: 100 + i * 10,
                        createdAt: new Date()
                    },
                    { session }
                )
            );
        }

        await Promise.all(operations);
        console.log('✓ All operations completed within timeout');

        await session.commitTransaction();
        console.log('✓ Transaction committed before timeout');

    } catch (error) {
        console.error('✗ Error:', error.message);

        // Timeout errors typically have specific error messages
        if (error.message.includes('timeout') || error.message.includes('exceeded')) {
            console.log('  Hint: Consider breaking large transactions into smaller ones');
        }

        try {
            await session.abortTransaction();
        } catch (abortError) {
            console.log('✓ Transaction already aborted due to timeout');
        }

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
        console.log('✓ Connected to MongoDB\n');

        // Clear collections
        const db = client.db('transactions_lab');
        await db.collection('users').deleteMany({});
        await db.collection('orders').deleteMany({});
        console.log('✓ Collections cleared\n');

        // Run all error handling examples
        await basicErrorHandling(client);
        await retryTransactionLogic(client);
        await conditionalRollback(client);
        await handleDuplicateKeyError(client);
        await monitorTransactionState(client);
        await transactionTimeout(client);

        console.log('\n' + '='.repeat(60));
        console.log('All error handling examples completed!');
        console.log('='.repeat(60) + '\n');

    } catch (error) {
        console.error('Error running examples:', error);
    } finally {
        await client.close();
    }
}

// Export functions
module.exports = {
    basicErrorHandling,
    retryTransactionLogic,
    conditionalRollback,
    handleDuplicateKeyError,
    monitorTransactionState,
    transactionTimeout,
    runExamples
};

// Run examples if executed directly
if (require.main === module) {
    runExamples();
}
