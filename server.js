/**
 * MongoDB Transactions Lab - Server Setup
 * 
 * This file initializes the Express server and establishes MongoDB connection.
 * MongoDB Transactions require a MongoDB replica set (version 4.0+)
 * 
 * Features:
 * - MongoDB client initialization with proper connection pooling
 * - Express middleware setup
 * - Database initialization with collections
 * - Error handling for database operations
 */

const express = require('express');
const { MongoClient } = require('mongodb');
const path = require('path');

// Initialize Express app
const app = express();
const PORT = process.env.PORT || 3000;

// MongoDB Connection Configuration
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017';
const DB_NAME = 'transactions_lab';

// Global variables for MongoDB client and database
let client;
let db;
let transactionsCollection;
let usersCollection;
let inventoryCollection;
let ordersCollection;

// MongoDB Client Options
const mongoOptions = {
    useNewUrlParser: true,
    useUnifiedTopology: true,
    maxPoolSize: 10,          // Connection pool size
    minPoolSize: 2,           // Minimum connections
    connectTimeoutMS: 5000,   // Connection timeout
    serverSelectionTimeoutMS: 5000
};

/**
 * Initialize MongoDB Connection and Collections
 * 
 * This function:
 * 1. Connects to MongoDB
 * 2. Selects or creates database
 * 3. Creates required collections if they don't exist
 * 4. Sets up collection indexes
 */
async function initializeDatabase() {
    try {
        // Connect to MongoDB
        client = new MongoClient(MONGO_URI, mongoOptions);
        await client.connect();
        console.log('✓ Connected to MongoDB');

        // Get database reference
        db = client.db(DB_NAME);

        // Create collections if they don't exist
        const collections = await db.listCollections().toArray();
        const collectionNames = collections.map(c => c.name);

        // Create 'transactions' collection
        if (!collectionNames.includes('transactions')) {
            await db.createCollection('transactions');
            console.log('✓ Created transactions collection');
        }

        // Create 'users' collection
        if (!collectionNames.includes('users')) {
            await db.createCollection('users');
            console.log('✓ Created users collection');
        }

        // Create 'inventory' collection
        if (!collectionNames.includes('inventory')) {
            await db.createCollection('inventory');
            console.log('✓ Created inventory collection');
        }

        // Create 'orders' collection
        if (!collectionNames.includes('orders')) {
            await db.createCollection('orders');
            console.log('✓ Created orders collection');
        }

        // Get collection references
        transactionsCollection = db.collection('transactions');
        usersCollection = db.collection('users');
        inventoryCollection = db.collection('inventory');
        ordersCollection = db.collection('orders');

        // Create indexes for better query performance
        await usersCollection.createIndex({ email: 1 }, { unique: true });
        await inventoryCollection.createIndex({ productId: 1 }, { unique: true });
        await ordersCollection.createIndex({ userId: 1 });

        console.log('✓ Database initialized successfully');

        return true;
    } catch (error) {
        console.error('✗ Database initialization error:', error.message);
        process.exit(1);
    }
}

/**
 * Middleware Setup
 */

// Body parser middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static files
app.use(express.static(path.join(__dirname, 'public')));

/**
 * GET / - Serve main page
 */
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

/**
 * API Routes
 */

// Route exports (will be implemented in separate route files)
app.use('/api/transactions', require('./routes/transactionRoutes'));

/**
 * Error Handling Middleware
 */
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: process.env.NODE_ENV === 'development' ? err.message : ''
    });
});

/**
 * 404 Handler
 */
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: 'Route not found'
    });
});

/**
 * Graceful Shutdown
 * 
 * Closes database connection and server gracefully
 */
async function shutdown() {
    console.log('\nShutting down gracefully...');

    if (client) {
        try {
            await client.close();
            console.log('✓ MongoDB connection closed');
        } catch (error) {
            console.error('Error closing MongoDB connection:', error);
        }
    }

    process.exit(0);
}

// Handle shutdown signals
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

/**
 * Start Server
 */
async function startServer() {
    try {
        // Initialize database first
        await initializeDatabase();

        // Start Express server
        app.listen(PORT, () => {
            console.log(`\n${'='.repeat(50)}`);
            console.log(`Server running on http://localhost:${PORT}`);
            console.log(`Database: ${DB_NAME}`);
            console.log(`${'='.repeat(50)}\n`);
        });
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
}

/**
 * Export functions for use in other modules
 */
module.exports = {
    app,
    startServer,
    db,
    client,
    getTransactionsCollection: () => transactionsCollection,
    getUsersCollection: () => usersCollection,
    getInventoryCollection: () => inventoryCollection,
    getOrdersCollection: () => ordersCollection,
    getClient: () => client,
    getDb: () => db
};

// Start server if this file is run directly
if (require.main === module) {
    startServer();
}
