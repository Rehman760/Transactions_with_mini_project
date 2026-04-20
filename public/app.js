/**
 * MongoDB Transactions Lab - Frontend JavaScript
 * 
 * This file handles all client-side interactions for the todo application
 * Demonstrates transaction logging and UI updates
 */

// ============ STATE MANAGEMENT ============

const appState = {
    currentUser: {
        userId: 'user1',
        name: 'Alice Johnson',
        email: 'alice@example.com',
        credits: 1000,
        stats: {
            totalTodos: 0,
            completedTodos: 0
        }
    },
    currentList: 'all',
    todos: [],
    lists: [
        { id: 'all', name: 'All Tasks' },
        { id: 'work', name: 'Work Tasks' },
        { id: 'personal', name: 'Personal' },
        { id: 'shopping', name: 'Shopping' }
    ],
    transactions: []
};

// ============ DOM ELEMENTS ============

const todoForm = document.getElementById('addTodoForm');
const todoTitle = document.getElementById('todoTitle');
const todoDescription = document.getElementById('todoDescription');
const todoPriority = document.getElementById('todoPriority');
const todoPremium = document.getElementById('todoPremium');
const todosContainer = document.getElementById('todosContainer');
const userName = document.getElementById('userName');
const userEmail = document.getElementById('userEmail');
const creditsBalance = document.getElementById('creditsBalance');
const completedCount = document.getElementById('completedCount');
const totalCount = document.getElementById('totalCount');
const transactionLog = document.getElementById('transactionLog');
const listItems = document.querySelectorAll('.list-item');
const addListBtn = document.getElementById('addListBtn');
const addListModal = document.getElementById('addListModal');
const todoDetailsModal = document.getElementById('todoDetailsModal');
const newListName = document.getElementById('newListName');
const createListBtn = document.getElementById('createListBtn');
const currentListTitle = document.getElementById('currentListTitle');

// ============ INITIALIZATION ============

document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
    setupEventListeners();
});

function initializeApp() {
    // Update UI with current user data
    updateUserInfo();
    addTransaction('Application initialized', 'info');

    // Generate sample todos
    generateSampleTodos();
    renderTodos();
}

function setupEventListeners() {
    // Form submission
    todoForm.addEventListener('submit', handleAddTodo);

    // List selection
    listItems.forEach(item => {
        item.addEventListener('click', handleListSelect);
    });

    // Add list button
    addListBtn.addEventListener('click', () => openModal('addListModal'));
    createListBtn.addEventListener('click', handleCreateList);

    // Premium checkbox
    todoPremium.addEventListener('change', (e) => {
        const creditsNeeded = 50;
        if (e.target.checked && appState.currentUser.credits < creditsNeeded) {
            e.target.checked = false;
            showToast(`Insufficient credits! You need ${creditsNeeded} credits`, 'error');
        }
    });
}

// ============ USER MANAGEMENT ============

function updateUserInfo() {
    userName.textContent = appState.currentUser.name;
    userEmail.textContent = appState.currentUser.email;
    creditsBalance.textContent = appState.currentUser.credits;
    completedCount.textContent = appState.currentUser.stats.completedTodos;
    totalCount.textContent = appState.currentUser.stats.totalTodos;
}

// ============ TODO MANAGEMENT ============

function generateSampleTodos() {
    appState.todos = [
        {
            id: generateId(),
            title: 'Complete project report',
            description: 'Submit quarterly report',
            priority: 'high',
            isPremium: true,
            completed: false,
            bonus: 50,
            createdAt: new Date(),
            list: 'work'
        },
        {
            id: generateId(),
            title: 'Review code changes',
            description: 'Review pull requests',
            priority: 'medium',
            isPremium: false,
            completed: false,
            bonus: 25,
            createdAt: new Date(),
            list: 'work'
        },
        {
            id: generateId(),
            title: 'Buy groceries',
            description: 'Milk, eggs, bread',
            priority: 'low',
            isPremium: false,
            completed: false,
            bonus: 10,
            createdAt: new Date(),
            list: 'shopping'
        },
        {
            id: generateId(),
            title: 'Call dentist',
            description: 'Schedule appointment',
            priority: 'high',
            isPremium: false,
            completed: false,
            bonus: 25,
            createdAt: new Date(),
            list: 'personal'
        }
    ];

    appState.currentUser.stats.totalTodos = appState.todos.length;
}

function handleAddTodo(e) {
    e.preventDefault();

    const title = todoTitle.value.trim();
    const description = todoDescription.value.trim();
    const priority = todoPriority.value;
    const isPremium = todoPremium.checked;

    // Validation
    if (!title) {
        showToast('Please enter a title', 'error');
        return;
    }

    // Check credits for premium
    if (isPremium && appState.currentUser.credits < 50) {
        showToast('Insufficient credits for premium todo', 'error');
        return;
    }

    // Start transaction simulation
    const transactionId = generateId();
    addTransaction(`START TRANSACTION: Create todo "${title}"`, 'info');

    // Simulate database operations
    try {
        // Create todo
        const newTodo = {
            id: generateId(),
            title,
            description,
            priority,
            isPremium,
            completed: false,
            bonus: getPriorityBonus(priority),
            createdAt: new Date(),
            list: appState.currentList === 'all' ? 'work' : appState.currentList
        };

        appState.todos.push(newTodo);
        addTransaction(`✓ Inserted todo document into collection`, 'success');

        // Deduct credits if premium
        if (isPremium) {
            appState.currentUser.credits -= 50;
            addTransaction(`✓ Deducted 50 credits from user account`, 'success');
        }

        // Update statistics
        appState.currentUser.stats.totalTodos++;
        addTransaction(`✓ Updated user statistics`, 'success');

        // Commit transaction
        addTransaction(`COMMIT TRANSACTION: All operations succeeded ✓`, 'success');

        // Clear form
        todoTitle.value = '';
        todoDescription.value = '';
        todoPriority.value = 'medium';
        todoPremium.checked = false;

        // Update UI
        updateUserInfo();
        renderTodos();
        showToast(`Todo "${title}" created successfully!`, 'success');

    } catch (error) {
        addTransaction(`ABORT TRANSACTION: ${error.message}`, 'error');
        showToast('Failed to create todo: ' + error.message, 'error');
    }
}

function handleCompleteTodo(todoId) {
    const todo = appState.todos.find(t => t.id === todoId);
    if (!todo) return;

    const transactionId = generateId();
    addTransaction(`START TRANSACTION: Complete todo "${todo.title}"`, 'info');

    try {
        // Mark as completed
        todo.completed = true;
        todo.completedAt = new Date();
        addTransaction(`✓ Updated todo status to completed`, 'success');

        // Award bonus credits
        const bonus = todo.bonus || 0;
        appState.currentUser.credits += bonus;
        addTransaction(`✓ Awarded ${bonus} bonus credits`, 'success');

        // Update statistics
        appState.currentUser.stats.completedTodos++;
        addTransaction(`✓ Updated completion statistics`, 'success');

        // Check for achievement
        if (appState.currentUser.stats.completedTodos === 5) {
            addTransaction(`🏆 ACHIEVEMENT UNLOCKED: Productive (completed 5 todos)`, 'success');
            showToast('🏆 Achievement Unlocked: Productive!', 'success');
        }

        // Commit
        addTransaction(`COMMIT TRANSACTION: All operations succeeded ✓`, 'success');

        // Update UI
        updateUserInfo();
        renderTodos();
        showToast(`✓ Todo completed! +${bonus} credits earned`, 'success');

    } catch (error) {
        addTransaction(`ABORT TRANSACTION: ${error.message}`, 'error');
        showToast('Failed to complete todo', 'error');
    }
}

function handleDeleteTodo(todoId) {
    const todo = appState.todos.find(t => t.id === todoId);
    if (!todo) return;

    const transactionId = generateId();
    addTransaction(`START TRANSACTION: Delete todo "${todo.title}"`, 'info');

    try {
        // Calculate refund
        const refundAmount = todo.isPremium ? 50 : 0;

        // Remove todo
        appState.todos = appState.todos.filter(t => t.id !== todoId);
        addTransaction(`✓ Deleted todo document from collection`, 'success');

        // Refund credits if premium
        if (refundAmount > 0) {
            appState.currentUser.credits += refundAmount;
            addTransaction(`✓ Refunded ${refundAmount} credits`, 'success');
        }

        // Update statistics
        appState.currentUser.stats.totalTodos--;
        addTransaction(`✓ Updated user statistics`, 'success');

        // Commit
        addTransaction(`COMMIT TRANSACTION: Deletion completed ✓`, 'success');

        // Update UI
        updateUserInfo();
        renderTodos();
        closeModal('todoDetailsModal');
        showToast('Todo deleted successfully!', 'success');

    } catch (error) {
        addTransaction(`ABORT TRANSACTION: ${error.message}`, 'error');
        showToast('Failed to delete todo', 'error');
    }
}

function handleListSelect(e) {
    // Update active state
    listItems.forEach(item => item.classList.remove('active'));
    e.currentTarget.classList.add('active');

    // Update current list
    const listId = e.currentTarget.dataset.listId;
    appState.currentList = listId;

    // Update title
    const listName = e.currentTarget.querySelector('.list-name').textContent;
    currentListTitle.textContent = listName;

    // Render todos
    renderTodos();

    addTransaction(`Switched to list: ${listName}`, 'info');
}

function handleCreateList() {
    const name = newListName.value.trim();
    if (!name) {
        showToast('Please enter a list name', 'error');
        return;
    }

    const newList = {
        id: generateId(),
        name: name
    };

    appState.lists.push(newList);
    newListName.value = '';
    closeModal('addListModal');

    // Render new list item in sidebar
    renderLists();
    addTransaction(`Created new list: "${name}"`, 'success');
    showToast(`List "${name}" created!`, 'success');
}

// ============ RENDERING ============

function renderTodos() {
    const filtered = filterTodos();

    if (filtered.length === 0) {
        todosContainer.innerHTML = '<div class="empty-state"><p>📭 No tasks here yet!</p></div>';
        return;
    }

    todosContainer.innerHTML = filtered.map(todo => `
        <div class="todo-item ${todo.completed ? 'completed' : ''}" data-todo-id="${todo.id}">
            <input 
                type="checkbox" 
                class="todo-checkbox" 
                ${todo.completed ? 'checked' : ''}
                onchange="handleCompleteTodo('${todo.id}')"
            >
            <div class="todo-content">
                <div class="todo-title">${escapeHtml(todo.title)}</div>
                ${todo.description ? `<div class="todo-description">${escapeHtml(todo.description)}</div>` : ''}
                <div class="todo-meta">
                    <span class="todo-badge badge-${todo.priority}">${todo.priority.toUpperCase()}</span>
                    ${todo.isPremium ? '<span class="todo-badge badge-premium">💎 PREMIUM</span>' : ''}
                    ${!todo.completed ? `<span class="todo-bonus">+${todo.bonus} credits</span>` : ''}
                </div>
            </div>
            <div class="todo-actions">
                <button class="todo-action-btn" onclick="showTodoDetails('${todo.id}')" title="Details">ℹ️</button>
                <button class="todo-action-btn" onclick="handleDeleteTodo('${todo.id}')" title="Delete">🗑️</button>
            </div>
        </div>
    `).join('');

    // Update list counts
    updateListCounts();
}

function renderLists() {
    // This would update sidebar with new lists
    // For now, we'll keep the static lists
}

function filterTodos() {
    let filtered = appState.todos;

    if (appState.currentList !== 'all') {
        filtered = filtered.filter(t => t.list === appState.currentList);
    }

    return filtered;
}

function updateListCounts() {
    listItems.forEach(item => {
        const listId = item.dataset.listId;
        let count = 0;

        if (listId === 'all') {
            count = appState.todos.length;
        } else {
            count = appState.todos.filter(t => t.list === listId).length;
        }

        const countEl = item.querySelector('.list-count');
        if (countEl) {
            countEl.textContent = count;
        }
    });
}

// ============ MODAL MANAGEMENT ============

function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('active');
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('active');
    }
}

function showTodoDetails(todoId) {
    const todo = appState.todos.find(t => t.id === todoId);
    if (!todo) return;

    document.getElementById('detailsTitle').textContent = todo.title;
    document.getElementById('detailsDescription').textContent = todo.description || 'N/A';
    document.getElementById('detailsPriority').textContent = todo.priority.toUpperCase();
    document.getElementById('detailsStatus').textContent = todo.completed ? 'Completed' : 'Pending';
    document.getElementById('detailsCreated').textContent = new Date(todo.createdAt).toLocaleDateString();
    document.getElementById('detailsPremium').textContent = todo.isPremium ? 'Yes (💎)' : 'No';

    const deleteBtn = document.getElementById('deleteTodoBtn');
    deleteBtn.onclick = () => handleDeleteTodo(todoId);

    openModal('todoDetailsModal');
}

// ============ TRANSACTION LOGGING ============

function addTransaction(message, type = 'info') {
    const transaction = {
        id: generateId(),
        message,
        type,
        timestamp: new Date()
    };

    appState.transactions.push(transaction);

    // Keep only last 20 transactions
    if (appState.transactions.length > 20) {
        appState.transactions.shift();
    }

    // Render transaction log
    if (transactionLog) {
        renderTransactionLog();
    }
}

function renderTransactionLog() {
    const html = appState.transactions.length === 0
        ? '<p class="empty-log">Transactions will appear here...</p>'
        : appState.transactions.map(tx => `
            <div class="transaction-item ${tx.type === 'error' ? 'error' : ''}">
                ${tx.message}
            </div>
        `).join('');

    transactionLog.innerHTML = html;

    // Auto-scroll to bottom
    transactionLog.scrollTop = transactionLog.scrollHeight;
}

// ============ UTILITY FUNCTIONS ============

function getPriorityBonus(priority) {
    const bonuses = {
        'high': 50,
        'medium': 25,
        'low': 10
    };
    return bonuses[priority] || 10;
}

function generateId() {
    return '_' + Math.random().toString(36).substr(2, 9);
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast show ${type}`;

    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// Close modals on outside click
document.querySelectorAll('.modal').forEach(modal => {
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.classList.remove('active');
        }
    });
});
