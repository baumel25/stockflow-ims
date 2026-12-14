const defaultItems = [
  { id: 1, name: 'Wireless Keyboard', sku: 'KB-1001', category: 'Electronics', stock: 48, price: 79.99 },
  { id: 2, name: 'Ergonomic Chair', sku: 'FC-2048', category: 'Furniture', stock: 12, price: 249.00 },
  { id: 3, name: 'USB-C Docking Station', sku: 'DS-3052', category: 'Accessories', stock: 5, price: 129.50 },
  { id: 4, name: 'A4 Printer Paper', sku: 'PP-4012', category: 'Office', stock: 0, price: 8.99 },
  { id: 5, name: '27-inch Monitor', sku: 'MN-5020', category: 'Electronics', stock: 23, price: 329.00 },
  { id: 6, name: 'Desk Organizer', sku: 'DO-6018', category: 'Office', stock: 36, price: 24.50 }
];

const defaultClients = [
  { id: 1, name: 'Amara Mensah', company: 'Mensah Supplies', email: 'amara@mensah.com', phone: '+233 20 123 4567' },
  { id: 2, name: 'Daniel Cole', company: 'Cole & Sons', email: 'daniel@cole.com', phone: '+1 555 819 2044' }
];

let items = JSON.parse(localStorage.getItem('stockflow-items')) || defaultItems;
let clients = JSON.parse(localStorage.getItem('stockflow-clients')) || defaultClients;
let editingId = null;

const body = document.getElementById('inventoryBody');
const searchInput = document.getElementById('searchInput');
const categoryFilter = document.getElementById('categoryFilter');
const statusFilter = document.getElementById('statusFilter');
const modal = document.getElementById('modal');
const clientModal = document.getElementById('clientModal');
const inventoryView = document.getElementById('inventoryView');
const clientsView = document.getElementById('clientsView');
const addItemBtn = document.getElementById('addItemBtn');

function getSettings() {
  try { return JSON.parse(localStorage.getItem('stockflow-settings')) || {}; }
  catch { return {}; }
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

function initialsFor(name) {
  return String(name || '').trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase() || '?';
}

function downloadCsv(filename, headers, rows) {
  const escapeCsv = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const csv = '\uFEFF' + [headers, ...rows].map(row => row.map(escapeCsv).join(',')).join('\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

function setTodayDate() {
  const label = document.getElementById('todayDate');
  if (label) label.textContent = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase();
}

function statusFor(stock) {
  if (stock === 0) return { label: 'Out of stock', className: 'out' };
  if (stock <= 10) return { label: 'Low stock', className: 'low' };
  return { label: 'In stock', className: 'in' };
}

function saveItems() {
  localStorage.setItem('stockflow-items', JSON.stringify(items));
}

function money(value) {
  const currency = getSettings().currency || 'USD';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(Number(value) || 0);
}

function updateCategoryOptions() {
  const current = categoryFilter.value || 'All';
  const categories = [...new Set(items.map(item => item.category).filter(Boolean))].sort();
  categoryFilter.innerHTML = '<option value="All">All categories</option>' + categories.map(category => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`).join('');
  categoryFilter.value = categories.includes(current) ? current : 'All';
}

function updateStats() {
  document.getElementById('totalItems').textContent = items.length;
  document.getElementById('lowStock').textContent = items.filter(item => item.stock > 0 && item.stock <= 10).length;
  document.getElementById('inStock').textContent = items.filter(item => item.stock > 10).length;
  document.getElementById('inventoryValue').textContent = money(items.reduce((sum, item) => sum + item.stock * item.price, 0));
}

function renderCharts() {
  const stockUnits = items.reduce((sum, item) => sum + item.stock, 0);
  const healthyUnits = items.filter(item => item.stock > 10).reduce((sum, item) => sum + item.stock, 0);
  const healthPercent = stockUnits ? Math.round(healthyUnits / stockUnits * 100) : 0;
  document.getElementById('stockHealthPercent').textContent = `${healthPercent}%`;
  document.getElementById('donutStock').textContent = healthyUnits;
  document.getElementById('stockDonut').style.background = `conic-gradient(#5b72d8 0 ${healthPercent}%, var(--line) ${healthPercent}% 100%)`;
  const topItems = [...items].sort((a, b) => b.stock - a.stock).slice(0, 6);
  const maxStock = Math.max(...topItems.map(item => item.stock), 1);
  document.getElementById('barChart').innerHTML = topItems.length
    ? topItems.map(item => `<div class="bar-column" title="${escapeHtml(item.name)}: ${item.stock} units"><i style="height:${Math.max(item.stock / maxStock * 150, 8)}px"></i><span>${escapeHtml(item.name)}</span></div>`).join('')
    : '<p class="report-empty">No items to chart yet.</p>';
}

function render() {
  const search = searchInput.value.trim().toLowerCase();
  const category = categoryFilter.value;
  const status = statusFilter.value;

  const filtered = items.filter(item => {
    const matchesSearch = [item.name, item.sku, item.category].some(value => String(value).toLowerCase().includes(search));
    const matchesCategory = category === 'All' || item.category === category;
    const matchesStatus = status === 'All' || statusFor(item.stock).label === status;
    return matchesSearch && matchesCategory && matchesStatus;
  });

  body.innerHTML = filtered.map(item => {
    const itemStatus = statusFor(item.stock);
    const barWidth = Math.min(item.stock * 2, 100);
    const restockButton = itemStatus.label !== 'In stock' ? `<button class="restock-button" onclick="openRestockRequest(${Number(item.id)})">Restock</button>` : '';
    return `<tr>
      <td><input type="checkbox" aria-label="Select ${escapeHtml(item.name)}"></td>
      <td><div class="item-cell"><div class="item-thumb">${escapeHtml(initialsFor(item.name))}</div><div class="item-name"><strong>${escapeHtml(item.name)}</strong><small>Updated today</small></div></div></td>
      <td><span class="sku">${escapeHtml(item.sku)}</span></td>
      <td><span class="sku">${escapeHtml(item.category)}</span></td>
      <td><div class="stock-bar"><span>${item.stock} units</span><div class="bar"><i style="width:${barWidth}%"></i></div></div></td>
      <td><strong style="font-size:12px">${money(item.price)}</strong></td>
      <td><span class="status ${itemStatus.className}">${itemStatus.label}</span></td>
      <td><div class="row-buttons">${restockButton}<button class="row-actions" onclick="editItem(${Number(item.id)})" aria-label="Edit ${escapeHtml(item.name)}" title="Edit">✎</button><button class="row-actions danger" onclick="deleteItem(${Number(item.id)})" aria-label="Delete ${escapeHtml(item.name)}" title="Delete">✕</button></div></td>
    </tr>`;
  }).join('');

  document.getElementById('itemCount').textContent = `${filtered.length} item${filtered.length === 1 ? '' : 's'}`;
  document.getElementById('showingCount').textContent = `Showing ${filtered.length} item${filtered.length === 1 ? '' : 's'}`;
  document.getElementById('emptyState').style.display = filtered.length ? 'none' : 'block';
  updateStats();
  updateCategoryOptions();
  renderCharts();
  if (typeof renderReports === 'function') renderReports();
  if (typeof renderNotifications === 'function') renderNotifications();
}

function renderClients() {
  const search = document.getElementById('clientSearch').value.trim().toLowerCase();
  const filtered = clients.filter(client =>
    [client.name, client.company, client.email, client.phone].some(value => String(value).toLowerCase().includes(search))
  );

  document.getElementById('clientBody').innerHTML = filtered.length ? filtered.map(client => {
    const id = Number(client.id);
    return `<tr>
      <td><div class="item-cell"><div class="item-thumb">${escapeHtml(initialsFor(client.name))}</div><div class="item-name"><strong>${escapeHtml(client.name)}</strong><small>Active client</small></div></div></td>
      <td><span class="sku">${escapeHtml(client.company)}</span></td>
      <td><span class="sku">${escapeHtml(client.email)}</span></td>
      <td><span class="sku">${escapeHtml(client.phone)}</span></td>
      <td><div class="row-buttons"><button class="row-actions" onclick="editClient(${id})" aria-label="Edit ${escapeHtml(client.name)}" title="Edit">✎</button><button class="row-actions danger" onclick="deleteClient(${id})" aria-label="Delete ${escapeHtml(client.name)}" title="Delete">✕</button></div></td>
    </tr>`;
  }).join('') : '<tr><td colspan="5"><div class="table-empty">No clients found.</div></td></tr>';

  document.getElementById('clientCount').textContent = `${filtered.length} client${filtered.length === 1 ? '' : 's'}`;
}

function openModal(item = null) {
  const section = document.querySelector('.nav-item.active')?.dataset.section;
  if (section === 'clients') { openClientModal(); return; }
  if (section === 'suppliers') {
    if (typeof currentRole !== 'undefined' && currentRole === 'supplier') openSupplyRequest();
    else openSupplierModal();
    return;
  }
  if (['shop', 'database', 'settings', 'reports'].includes(section)) return;

  editingId = item ? item.id : null;
  document.getElementById('modalTitle').textContent = item ? 'Edit item' : 'Add new item';
  const categorySelect = document.getElementById('itemCategory');
  const categories = [...new Set(['Electronics', 'Office', 'Furniture', 'Accessories', ...items.map(entry => entry.category).filter(Boolean)])];
  categorySelect.innerHTML = '<option value="">Select category</option>' + categories.map(category => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`).join('');
  document.getElementById('itemId').value = item ? item.id : '';
  document.getElementById('itemName').value = item ? item.name : '';
  document.getElementById('itemSku').value = item ? item.sku : '';
  categorySelect.value = item ? item.category : '';
  document.getElementById('itemStock').value = item ? item.stock : '';
  document.getElementById('itemPrice').value = item ? item.price : '';
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  setTimeout(() => document.getElementById('itemName').focus(), 100);
}

function closeModal() {
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  document.getElementById('itemForm').reset();
  editingId = null;
}

function openClientModal(client = null) {
  const form = document.getElementById('clientForm');
  form.reset();
  document.getElementById('clientId').value = client ? client.id : '';
  document.getElementById('clientModalTitle').textContent = client ? 'Edit client' : 'Add new client';
  document.getElementById('clientName').value = client ? client.name : '';
  document.getElementById('clientCompany').value = client ? client.company : '';
  document.getElementById('clientEmail').value = client ? client.email : '';
  document.getElementById('clientPhone').value = client ? client.phone : '';
  clientModal.classList.add('open');
  clientModal.setAttribute('aria-hidden', 'false');
  setTimeout(() => document.getElementById('clientName').focus(), 100);
}

function closeClientModal() {
  clientModal.classList.remove('open');
  clientModal.setAttribute('aria-hidden', 'true');
  document.getElementById('clientForm').reset();
  document.getElementById('clientId').value = '';
}

function editItem(id) {
  const item = items.find(entry => entry.id === Number(id));
  if (item) openModal(item);
}

function deleteItem(id) {
  const item = items.find(entry => entry.id === Number(id));
  if (!item) return;
  if (!confirm(`Delete "${item.name}" from inventory?`)) return;
  items = items.filter(entry => entry.id !== Number(id));
  saveItems();
  render();
  showToast('Item deleted');
}

function editClient(id) {
  const client = clients.find(entry => entry.id === Number(id));
  if (client) openClientModal(client);
}

function deleteClient(id) {
  const client = clients.find(entry => entry.id === Number(id));
  if (!client) return;
  if (!confirm(`Delete client "${client.name}"?`)) return;
  clients = clients.filter(entry => entry.id !== Number(id));
  localStorage.setItem('stockflow-clients', JSON.stringify(clients));
  renderClients();
  if (typeof renderDatabase === 'function') renderDatabase();
  showToast('Client deleted');
}

window.editItem = editItem;
window.deleteItem = deleteItem;
window.editClient = editClient;
window.deleteClient = deleteClient;

function showToast(message) {
  const toast = document.getElementById('toast');
  document.getElementById('toastText').textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2400);
}

document.getElementById('addItemBtn').addEventListener('click', () => openModal());
document.getElementById('closeModal').addEventListener('click', closeModal);
document.getElementById('cancelModal').addEventListener('click', closeModal);
modal.addEventListener('click', event => { if (event.target === modal) closeModal(); });

document.getElementById('itemForm').addEventListener('submit', event => {
  event.preventDefault();
  const itemData = {
    name: document.getElementById('itemName').value.trim(),
    sku: document.getElementById('itemSku').value.trim(),
    category: document.getElementById('itemCategory').value,
    stock: Number(document.getElementById('itemStock').value),
    price: Number(document.getElementById('itemPrice').value)
  };

  const duplicateSku = items.some(item => item.id !== editingId && String(item.sku).toLowerCase() === itemData.sku.toLowerCase());
  if (duplicateSku) {
    showToast('An item with this SKU already exists');
    return;
  }

  if (editingId) {
    items = items.map(item => item.id === editingId ? { ...item, ...itemData } : item);
    showToast('Item updated successfully');
  } else {
    items.unshift({ id: Date.now(), ...itemData });
    showToast('Item added successfully');
  }
  saveItems();
  closeModal();
  render();
});

document.getElementById('closeClientModal').addEventListener('click', closeClientModal);
document.getElementById('cancelClientModal').addEventListener('click', closeClientModal);
clientModal.addEventListener('click', event => { if (event.target === clientModal) closeClientModal(); });

document.getElementById('clientForm').addEventListener('submit', event => {
  event.preventDefault();
  const clientData = {
    name: document.getElementById('clientName').value.trim(),
    company: document.getElementById('clientCompany').value.trim(),
    email: document.getElementById('clientEmail').value.trim(),
    phone: document.getElementById('clientPhone').value.trim()
  };
  const clientId = document.getElementById('clientId').value;
  if (clientId) {
    clients = clients.map(client => client.id === Number(clientId) ? { ...client, ...clientData } : client);
    showToast('Client updated successfully');
  } else {
    clients.unshift({ id: Date.now(), ...clientData });
    showToast('Client added successfully');
  }
  localStorage.setItem('stockflow-clients', JSON.stringify(clients));
  closeClientModal();
  renderClients();
  if (typeof renderDatabase === 'function') renderDatabase();
});

searchInput.addEventListener('input', render);
categoryFilter.addEventListener('change', render);
statusFilter.addEventListener('change', render);
document.getElementById('filterBtn').addEventListener('click', () => document.getElementById('filterPanel').classList.toggle('open'));

document.getElementById('exportBtn').addEventListener('click', () => {
  downloadCsv('inventory.csv', ['Name', 'SKU', 'Category', 'Stock', 'Price'], items.map(item => [item.name, item.sku, item.category, item.stock, item.price]));
  showToast('Inventory exported');
});

document.getElementById('selectAll').addEventListener('change', event => {
  document.querySelectorAll('#inventoryBody input[type="checkbox"]').forEach(input => input.checked = event.target.checked);
});

document.addEventListener('keydown', event => { if (event.key === 'Escape') closeModal(); });

setTodayDate();
render();
renderClients();
