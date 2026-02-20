// API Configuration
const API_BASE_URL = 'http://localhost:5000/api';

// State Management
let currentProducts = [];
let currentOrders = [];
let currentInventory = [];
let selectedTable = 'man_PREMIUM';

// DOM Element Helpers
const getEl = (id) => document.getElementById(id);
const getAll = (selector) => document.querySelectorAll(selector);

// Initialize the application
document.addEventListener('DOMContentLoaded', async function () {
    console.log("DOM Content Loaded - Initializing App");
    await initializeApp();
    setupEventListeners();
    loadDashboardData();
});

// Initialize Application
async function initializeApp() {
    showPage('dashboard');

    try {
        await Promise.allSettled([
            loadProducts(),
            loadOrders(),
            loadInventory()
        ]);
    } catch (e) {
        console.error("Initial data load failed:", e);
    }

    setInterval(loadDashboardData, 30000);
    setupSearchFunctionality();
    setupImagePreview();
}

function setupImagePreview() {
    const imageInput = getEl('product-image');
    if (imageInput) {
        imageInput.addEventListener('change', function () {
            const file = this.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = function (e) {
                    getEl('image-preview').innerHTML = `<img src="${e.target.result}" style="width: 100%; border-radius: 8px;">`;
                };
                reader.readAsDataURL(file);
            }
        });
    }
}

function setupEventListeners() {
    // Navigation
    getAll('.nav-link').forEach(link => {
        link.addEventListener('click', function (e) {
            e.preventDefault();
            showPage(this.dataset.page);
        });
    });

    // Modal close buttons
    getAll('.close, .close-modal').forEach(button => {
        button.addEventListener('click', closeModal);
    });

    // Form submissions
    getEl('save-product')?.addEventListener('click', saveProduct);
    getEl('save-order')?.addEventListener('click', saveOrder);
    getEl('confirm-delete')?.addEventListener('click', confirmDelete);

    // Add buttons
    getEl('add-product-btn-bottom')?.addEventListener('click', () => window.openProductModal());
    getEl('add-order-btn')?.addEventListener('click', () => openOrderModal());

    // Category Tabs
    getAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', function () {
            getAll('.tab-btn').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            selectedTable = this.dataset.table;
            loadProducts();
        });
    });
}

function showPage(pageName) {
    getAll('.nav-link').forEach(link => {
        link.classList.toggle('active', link.dataset.page === pageName);
    });

    getAll('.page').forEach(page => {
        page.classList.toggle('active', page.id === `${pageName}-page`);
    });

    getEl('page-title').textContent = pageName.charAt(0).toUpperCase() + pageName.slice(1);

    if (pageName === 'products') renderProductsTable();
}

// API helper
async function apiRequest(endpoint, options = {}) {
    try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            headers: { 'Content-Type': 'application/json', ...options.headers },
            ...options
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return await response.json();
    } catch (error) {
        console.error('API Error:', error);
        throw error;
    }
}

// Data Loading
async function loadProducts() {
    try {
        currentProducts = await apiRequest(`/products/${selectedTable}`);
        renderProductsTable();
    } catch (error) {
        console.error('Load products failed:', error);
    }
}

async function loadOrders() {
    try {
        currentOrders = await apiRequest('/orders');
    } catch (error) {
        console.error('Load orders failed:', error);
    }
}

async function loadInventory() {
    try {
        currentInventory = await apiRequest('/inventory');
    } catch (error) {
        console.error('Load inventory failed:', error);
    }
}

async function loadDashboardData() {
    await Promise.allSettled([loadProducts(), loadOrders(), loadInventory()]);
    getEl('total-products').textContent = currentProducts.length;
    getEl('total-orders').textContent = currentOrders.length;
    getEl('total-revenue').textContent = `$${currentOrders.reduce((s, o) => s + (o.total_amount || 0), 0).toFixed(2)}`;
}

// Table Rendering
function renderProductsTable() {
    const tbody = document.querySelector('#products-table tbody');
    if (!tbody) return;

    if (currentProducts.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" class="empty-state" style="text-align: center; padding: 3rem;">
                    <i class="fas fa-box" style="font-size: 3rem; color: #cbd5e1; margin-bottom: 1rem;"></i>
                    <p>No products found in ${selectedTable.replace('_', ' ')}</p>
                    <button class="btn btn-primary" onclick="window.openProductModal()">
                        <i class="fas fa-plus"></i> Add First Product
                    </button>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = currentProducts.map(p => `
        <tr>
            <td>${p.id}</td>
            <td>${p.name}</td>
            <td>${p.image_data ? `<img src="data:image/jpeg;base64,${p.image_data}" style="width: 50px; height: 50px; object-fit: cover; border-radius: 4px;">` : 'No Image'}</td>
            <td>${selectedTable.replace('_', ' ')}</td>
            <td>$${parseFloat(p.price).toFixed(2)}</td>
            <td>${p.stock_quantity || 0}</td>
            <td>${new Date(p.created_at).toLocaleDateString()}</td>
            <td>
                <button class="btn btn-sm btn-secondary" onclick="window.openProductModal(${p.id})"><i class="fas fa-edit"></i></button>
                <button class="btn btn-sm btn-danger" onclick="window.deleteProduct(${p.id})"><i class="fas fa-trash"></i></button>
            </td>
        </tr>
    `).join('');
}

// Global functions for inline onclicks
window.openProductModal = function (productId = null) {
    const modal = getEl('product-modal');
    const title = getEl('product-modal-title');
    const form = getEl('product-form');

    if (productId) {
        title.textContent = 'Edit Product';
        const p = currentProducts.find(x => x.id === productId);
        if (p) {
            getEl('product-id').value = p.id;
            getEl('product-name').value = p.name;
            getEl('product-description').value = p.description || '';
            getEl('product-price').value = p.price;
            getEl('product-stock').value = p.stock_quantity || 0;
            getEl('image-preview').innerHTML = p.image_data ? `<img src="data:image/jpeg;base64,${p.image_data}" style="width: 100%;">` : '';
        }
    } else {
        title.textContent = 'Add Product';
        form.reset();
        getEl('product-id').value = '';
        getEl('image-preview').innerHTML = '';
    }
    modal.classList.add('active');
}

window.deleteProduct = function (id) {
    window.deleteTarget = { type: 'product', id };
    getEl('confirm-modal').classList.add('active');
}

async function saveProduct() {
    const id = getEl('product-id').value;
    const imageFile = getEl('product-image').files[0];

    let image_data = null;
    if (imageFile) {
        image_data = await new Promise(r => {
            const reader = new FileReader();
            reader.onload = (e) => r(e.target.result.split(',')[1]);
            reader.readAsDataURL(imageFile);
        });
    }

    const data = {
        name: getEl('product-name').value,
        description: getEl('product-description').value,
        price: parseFloat(getEl('product-price').value),
        stock_quantity: parseInt(getEl('product-stock').value),
        image_data: image_data || (id ? currentProducts.find(p => p.id == id).image_data : null)
    };

    try {
        const method = id ? 'PUT' : 'POST';
        const url = id ? `/products/${selectedTable}/${id}` : `/products/${selectedTable}`;
        await apiRequest(url, { method, body: JSON.stringify(data) });
        closeModal();
        loadProducts();
    } catch (e) {
        alert("Failed to save product");
    }
}

async function confirmDelete() {
    if (!window.deleteTarget) return;
    const { type, id } = window.deleteTarget;
    try {
        const url = type === 'product' ? `/products/${selectedTable}/${id}` : `/${type}s/${id}`;
        await apiRequest(url, { method: 'DELETE' });
        closeModal();
        if (type === 'product') loadProducts();
    } catch (e) {
        alert("Delete failed");
    }
}

function closeModal() {
    getAll('.modal').forEach(m => m.classList.remove('active'));
}

// Stubs for remaining functions
function saveOrder() { }
function openOrderModal() { }
function setupSearchFunctionality() { }