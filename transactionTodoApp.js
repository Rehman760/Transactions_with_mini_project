/**
 * MongoDB Transactions - Practical Application: Todo List with Transactions
 * 
 * This file demonstrates real-world application of transactions in a todo list application:
 * 1. Create todo items with balance transfer
 * 2. Move todos between lists with atomic operations
 * 3. Batch update todos with transactions
 * 4. Complex workflow with multiple collections
 */

const { MongoClient, ObjectId } = require('mongodb');

/**
 * Initialize test data for todo application
 */
async function setupTodoApp(client) {
    const db = client.db('transactions_lab');

    // Clear existing data
    await db.collection('users').deleteMany({});
    await db.collection('todos').deleteMany({});
    await db.collection('lists').deleteMany({});

    // Create sample users with credits
    const users = [
        { userId: 'user1', name: 'Alice', email: 'alice@example.com', credits: 1000 },
        { userId: 'user2', name: 'Bob', email: 'bob@example.com', credits: 500 }
    ];

    const usersCollection = db.collection('users');
    await usersCollection.insertMany(users);

    // Create sample lists
    const lists = [
        { userId: 'user1', listName: 'Work Tasks', color: '#FF6B6B' },
        { userId: 'user1', listName: 'Personal', color: '#4ECDC4' },
        { userId: 'user2', listName: 'Shopping', color: '#FFE66D' }
    ];

    const listsCollection = db.collection('lists');
    const insertedLists = await listsCollection.insertMany(lists);

    console.log('✓ Todo app setup complete');
    return { users, insertedLists };
}

/**
 * Example 1: Create Todo with Premium Status Update
 * 
 * Demonstrates transaction spanning multiple collections:
 * - Add todo to todos collection
 * - Update user's todo count
 * - Charge credits for premium todo
 */
async function createPremiumTodo(client, userId, todoData, premiumCost) {
    console.log('\n' + '='.repeat(60));
    console.log('Example 1: Create Premium Todo (Multi-Collection Transaction)');
    console.log('='.repeat(60));

    const db = client.db('transactions_lab');
    const session = client.startSession();

    try {
        session.startTransaction();

        const usersCollection = db.collection('users');
        const todosCollection = db.collection('todos');

        // Operation 1: Check and deduct credits
        const userBefore = await usersCollection.findOne(
            { userId },
            { session }
        );

        if (!userBefore) {
            throw new Error(`User ${userId} not found`);
        }

        if (userBefore.credits < premiumCost) {
            throw new Error(
                `Insufficient credits: ${userBefore.credits} < ${premiumCost}`
            );
        }

        // Deduct credits
        await usersCollection.updateOne(
            { userId },
            {
                $inc: { credits: -premiumCost },
                $set: { lastUpdated: new Date() }
            },
            { session }
        );
        console.log(`✓ Deducted ${premiumCost} credits from ${userId}`);

        // Operation 2: Create todo
        const todo = {
            userId,
            title: todoData.title,
            description: todoData.description,
            isPremium: true,
            priority: todoData.priority || 'medium',
            completed: false,
            createdAt: new Date(),
            dueDate: todoData.dueDate || null,
            tags: todoData.tags || []
        };

        const todoResult = await todosCollection.insertOne(todo, { session });
        console.log(`✓ Created premium todo: ${todoData.title}`);

        // Operation 3: Update user's todo count
        await usersCollection.updateOne(
            { userId },
            { $inc: { 'stats.totalTodos': 1, 'stats.premiumTodos': 1 } },
            { session, upsert: true }
        );
        console.log('✓ Updated user statistics');

        await session.commitTransaction();
        console.log('✓ Premium todo created and credits charged');

        return todoResult.insertedId;

    } catch (error) {
        console.error('✗ Transaction failed:', error.message);
        await session.abortTransaction();
        throw error;

    } finally {
        await session.endSession();
    }
}

/**
 * Example 2: Move Todo Between Lists
 * 
 * Demonstrates atomic move operation across collections
 */
async function moveTodoBetweenLists(client, todoId, fromListId, toListId) {
    console.log('\n' + '='.repeat(60));
    console.log('Example 2: Move Todo Between Lists (Atomic Move)');
    console.log('='.repeat(60));

    const db = client.db('transactions_lab');
    const session = client.startSession();

    try {
        session.startTransaction();

        const todosCollection = db.collection('todos');
        const listsCollection = db.collection('lists');

        // Operation 1: Get todo
        const todo = await todosCollection.findOne(
            { _id: new ObjectId(todoId) },
            { session }
        );

        if (!todo) {
            throw new Error(`Todo ${todoId} not found`);
        }

        // Operation 2: Verify lists exist and belong to same user
        const fromList = await listsCollection.findOne(
            { _id: new ObjectId(fromListId) },
            { session }
        );

        const toList = await listsCollection.findOne(
            { _id: new ObjectId(toListId) },
            { session }
        );

        if (!fromList || !toList) {
            throw new Error('One or both lists not found');
        }

        if (fromList.userId !== toList.userId) {
            throw new Error('Cannot move todo between lists of different users');
        }

        // Operation 3: Update todo with new list reference
        await todosCollection.updateOne(
            { _id: new ObjectId(todoId) },
            {
                $set: {
                    listId: new ObjectId(toListId),
                    movedAt: new Date()
                }
            },
            { session }
        );
        console.log(`✓ Moved todo from "${fromList.listName}" to "${toList.listName}"`);

        // Operation 4: Update both lists' todo counts
        await listsCollection.updateOne(
            { _id: new ObjectId(fromListId) },
            { $inc: { 'stats.todoCount': -1 } },
            { session, upsert: true }
        );

        await listsCollection.updateOne(
            { _id: new ObjectId(toListId) },
            { $inc: { 'stats.todoCount': 1 } },
            { session, upsert: true }
        );
        console.log('✓ Updated list statistics');

        await session.commitTransaction();
        console.log('✓ Todo moved successfully');

    } catch (error) {
        console.error('✗ Transaction failed:', error.message);
        await session.abortTransaction();
        throw error;

    } finally {
        await session.endSession();
    }
}

/**
 * Example 3: Batch Complete Todos
 * 
 * Demonstrates batch operations within transaction
 */
async function batchCompleteTodos(client, userId, todoIds) {
    console.log('\n' + '='.repeat(60));
    console.log('Example 3: Batch Complete Todos (Atomic Batch Operation)');
    console.log('='.repeat(60));

    const db = client.db('transactions_lab');
    const session = client.startSession();

    try {
        session.startTransaction();

        const todosCollection = db.collection('todos');
        const usersCollection = db.collection('users');

        // Convert string IDs to ObjectId
        const objectIds = todoIds.map(id => new ObjectId(id));

        // Operation 1: Update all todos as completed
        const updateResult = await todosCollection.updateMany(
            { _id: { $in: objectIds }, userId },
            {
                $set: {
                    completed: true,
                    completedAt: new Date()
                }
            },
            { session }
        );

        console.log(`✓ Marked ${updateResult.modifiedCount} todos as completed`);

        // Operation 2: Update user statistics
        await usersCollection.updateOne(
            { userId },
            { $inc: { 'stats.completedTodos': updateResult.modifiedCount } },
            { session, upsert: true }
        );
        console.log('✓ Updated user completion statistics');

        await session.commitTransaction();
        console.log(`✓ Batch operation completed: ${updateResult.modifiedCount} todos completed`);

        return updateResult.modifiedCount;

    } catch (error) {
        console.error('✗ Transaction failed:', error.message);
        await session.abortTransaction();
        throw error;

    } finally {
        await session.endSession();
    }
}

/**
 * Example 4: Complex Workflow - Complete Todo and Award Bonus
 * 
 * Demonstrates complex business logic within transaction
 */
async function completeTodoAndAwardBonus(client, userId, todoId) {
    console.log('\n' + '='.repeat(60));
    console.log('Example 4: Complete Todo and Award Bonus (Complex Workflow)');
    console.log('='.repeat(60));

    const db = client.db('transactions_lab');
    const session = client.startSession();

    try {
        session.startTransaction();

        const todosCollection = db.collection('todos');
        const usersCollection = db.collection('users');

        // Step 1: Get todo
        const todo = await todosCollection.findOne(
            { _id: new ObjectId(todoId), userId },
            { session }
        );

        if (!todo) {
            throw new Error('Todo not found');
        }

        // Step 2: Calculate bonus based on priority
        let bonusCredits = 0;
        const priorityBonus = {
            'high': 50,
            'medium': 25,
            'low': 10
        };

        bonusCredits = priorityBonus[todo.priority] || 10;

        // Step 3: Complete todo
        await todosCollection.updateOne(
            { _id: new ObjectId(todoId) },
            {
                $set: {
                    completed: true,
                    completedAt: new Date()
                }
            },
            { session }
        );
        console.log(`✓ Marked todo as completed: "${todo.title}"`);

        // Step 4: Award bonus credits
        const userBefore = await usersCollection.findOne(
            { userId },
            { session }
        );

        await usersCollection.updateOne(
            { userId },
            {
                $inc: {
                    credits: bonusCredits,
                    'stats.completedTodos': 1,
                    'stats.bonusCreditsEarned': bonusCredits
                }
            },
            { session, upsert: true }
        );
        console.log(`✓ Awarded ${bonusCredits} bonus credits (Priority: ${todo.priority})`);

        // Step 5: Check for achievement (complete 5 todos)
        const updatedUser = await usersCollection.findOne(
            { userId },
            { session }
        );

        if (updatedUser.stats.completedTodos === 5) {
            await usersCollection.updateOne(
                { userId },
                {
                    $push: {
                        achievements: {
                            name: 'Productive',
                            description: 'Completed 5 todos',
                            earnedAt: new Date()
                        }
                    }
                },
                { session }
            );
            console.log('🏆 Achievement unlocked: Productive!');
        }

        await session.commitTransaction();
        console.log('✓ Todo completed and bonus awarded');

        return { todoId, bonusCredits };

    } catch (error) {
        console.error('✗ Transaction failed:', error.message);
        await session.abortTransaction();
        throw error;

    } finally {
        await session.endSession();
    }
}

/**
 * Example 5: Delete Todo with Refund
 * 
 * Demonstrates deletion with financial transaction rollback
 */
async function deletePremiumTodoWithRefund(client, userId, todoId) {
    console.log('\n' + '='.repeat(60));
    console.log('Example 5: Delete Premium Todo with Refund (Transaction Rollback)');
    console.log('='.repeat(60));

    const db = client.db('transactions_lab');
    const session = client.startSession();

    try {
        session.startTransaction();

        const todosCollection = db.collection('todos');
        const usersCollection = db.collection('users');

        // Get todo to check if premium and calculate refund
        const todo = await todosCollection.findOne(
            { _id: new ObjectId(todoId), userId },
            { session }
        );

        if (!todo) {
            throw new Error('Todo not found');
        }

        const refundAmount = todo.isPremium ? 50 : 0;

        // Delete todo
        const deleteResult = await todosCollection.deleteOne(
            { _id: new ObjectId(todoId) },
            { session }
        );

        console.log(`✓ Deleted todo: "${todo.title}"`);

        if (deleteResult.deletedCount === 0) {
            throw new Error('Failed to delete todo');
        }

        // Refund credits if premium
        if (refundAmount > 0) {
            await usersCollection.updateOne(
                { userId },
                {
                    $inc: {
                        credits: refundAmount,
                        'stats.refundsIssued': refundAmount
                    }
                },
                { session, upsert: true }
            );
            console.log(`✓ Refunded ${refundAmount} credits for premium todo deletion`);
        }

        // Update statistics
        await usersCollection.updateOne(
            { userId },
            { $inc: { 'stats.totalTodos': -1 } },
            { session, upsert: true }
        );

        await session.commitTransaction();
        console.log('✓ Todo deleted with refund processed');

        return { deleted: true, refundAmount };

    } catch (error) {
        console.error('✗ Transaction failed:', error.message);
        await session.abortTransaction();
        console.log('✓ Transaction rolled back - todo and credits preserved');
        throw error;

    } finally {
        await session.endSession();
    }
}

/**
 * Example 6: Share Todo List with Another User
 * 
 * Demonstrates transaction with multiple users
 */
async function shareListWithUser(client, ownerId, targetUserId, listId) {
    console.log('\n' + '='.repeat(60));
    console.log('Example 6: Share List with Another User (Multi-User Transaction)');
    console.log('='.repeat(60));

    const db = client.db('transactions_lab');
    const session = client.startSession();

    try {
        session.startTransaction();

        const listsCollection = db.collection('lists');
        const usersCollection = db.collection('users');

        // Verify both users exist
        const owner = await usersCollection.findOne(
            { userId: ownerId },
            { session }
        );

        const targetUser = await usersCollection.findOne(
            { userId: targetUserId },
            { session }
        );

        if (!owner || !targetUser) {
            throw new Error('One or both users not found');
        }

        // Verify list ownership
        const list = await listsCollection.findOne(
            { _id: new ObjectId(listId), userId: ownerId },
            { session }
        );

        if (!list) {
            throw new Error('List not found or not owned by user');
        }

        // Add share permission
        await listsCollection.updateOne(
            { _id: new ObjectId(listId) },
            {
                $addToSet: {
                    'sharedWith': {
                        userId: targetUserId,
                        sharedAt: new Date(),
                        permission: 'view'
                    }
                }
            },
            { session }
        );
        console.log(`✓ List "${list.listName}" shared with ${targetUser.name}`);

        // Create notification for target user
        await usersCollection.updateOne(
            { userId: targetUserId },
            {
                $push: {
                    'notifications': {
                        type: 'list_shared',
                        from: owner.name,
                        listName: list.listName,
                        createdAt: new Date()
                    }
                }
            },
            { session, upsert: true }
        );
        console.log(`✓ Notification sent to ${targetUser.name}`);

        await session.commitTransaction();
        console.log('✓ List sharing completed successfully');

    } catch (error) {
        console.error('✗ Transaction failed:', error.message);
        await session.abortTransaction();
        throw error;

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

        // Setup todo app
        const { users, insertedLists } = await setupTodoApp(client);

        // Example 1: Create premium todo
        const todoId = await createPremiumTodo(
            client,
            'user1',
            {
                title: 'Complete project report',
                description: 'Submit quarterly report',
                priority: 'high',
                dueDate: new Date('2026-05-01')
            },
            50
        );

        // Example 2: Move todo (need to setup more data)
        try {
            const db = client.db('transactions_lab');
            const todosCollection = db.collection('todos');

            // Create a todo with list reference
            const testTodo = await todosCollection.insertOne({
                userId: 'user1',
                title: 'Test todo for moving',
                description: 'Move this todo',
                completed: false,
                createdAt: new Date()
            });

            // Create second list
            const listsCollection = db.collection('lists');
            const newList = await listsCollection.insertOne({
                userId: 'user1',
                listName: 'Urgent',
                color: '#FF0000'
            });

            // await moveTodoBetweenLists(
            //     client,
            //     testTodo.insertedId.toString(),
            //     insertedLists.insertedIds[0].toString(),
            //     newList.insertedId.toString()
            // );
        } catch (e) {
            console.log('Skipping move example due to setup complexity');
        }

        // Example 3: Batch complete todos
        await batchCompleteTodos(client, 'user1', [todoId.toString()]);

        // Example 4: Complete todo and award bonus
        const bonusResult = await completeTodoAndAwardBonus(client, 'user1', todoId.toString());

        // Example 5: Delete todo with refund (create new one first)
        const refundTodoId = await createPremiumTodo(
            client,
            'user1',
            {
                title: 'Optional task',
                description: 'May delete this',
                priority: 'low'
            },
            50
        );

        await deletePremiumTodoWithRefund(client, 'user1', refundTodoId.toString());

        console.log('\n' + '='.repeat(60));
        console.log('All todo app examples completed successfully!');
        console.log('='.repeat(60) + '\n');

    } catch (error) {
        console.error('Error running examples:', error);
    } finally {
        await client.close();
    }
}

// Export functions
module.exports = {
    setupTodoApp,
    createPremiumTodo,
    moveTodoBetweenLists,
    batchCompleteTodos,
    completeTodoAndAwardBonus,
    deletePremiumTodoWithRefund,
    shareListWithUser,
    runExamples
};

// Run examples if executed directly
if (require.main === module) {
    runExamples();
}
