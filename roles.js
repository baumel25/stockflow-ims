const defaultSuppliers = [
  { id: 1, supplierId: 'SUP-001', name: 'Global Parts Ltd', product: 'Wireless Keyboard', quantity: 50, unitPrice: 79.99, contact: 'Jane Doe', email: 'sales@globalparts.com', phone: '+1 555 987 6543', status: 'Delivered' },
  { id: 2, supplierId: 'SUP-002', name: 'Office Direct', product: 'A4 Printer Paper', quantity: 100, unitPrice: 8.99, contact: 'Peter Smith', email: 'peter@officedirect.com', phone: '+44 20 7946 0958', status: 'Pending' }
];

let suppliers = JSON.parse(localStorage.getItem('stockflow-suppliers')) || defaultSuppliers;
let currentRole = 'admin';
let currentUser = null;

function roleToast(message) {
  if (typeof showToast === 'function') showToast(message);
}

function renderSuppliers() {
  const search = document.getElementById('supplierSearch').value.trim().toLowerCase();
  const visibleSuppliers = currentRole === 'supplier'
    ? suppliers.filter(supplier => supplier.submittedBy
        ? supplier.submittedBy === currentUser?.email
        : supplier.name.toLowerCase() === (currentUser?.name || '').toLowerCase())
    : suppliers;
  const filtered = visibleSuppliers.filter(supplier => [supplier.name, supplier.supplierId, supplier.product, supplier.contact, String(supplier.quantity)].some(value => String(value ?? '').toLowerCase().includes(search)));

  document.getElementById('supplierBody').innerHTML = filtered.length ? filtered.map(supplier => {
    const id = Number(supplier.id);
    const statusClass = supplier.status === 'Delivered' ? 'in' : supplier.status === 'Rejected' ? 'rejected' : 'pending';
    let actions = '<span class="sku">—</span>';
    if (currentRole === 'admin') {
      if (supplier.status === 'Pending') {
        actions = `<div class="request-actions"><button class="approve-button" onclick="acceptSupplyRequest(${id})">Accept</button><button class="reject-button" onclick="rejectSupplyRequest(${id})">Reject</button></div>`;
      } else {
        actions = `<div class="row-buttons"><button class="row-actions" onclick="editSupplier(${id})" aria-label="Edit ${escapeHtml(supplier.name)}" title="Edit">✎</button><button class="row-actions danger" onclick="deleteSupplier(${id})" aria-label="Delete ${escapeHtml(supplier.name)}" title="Delete">✕</button></div>`;
      }
    }
    const unitPrice = Number(supplier.unitPrice || 0);
    const totalPrice = unitPrice * Number(supplier.quantity || 0);
    return `<tr><td><div class="item-cell"><div class="item-thumb">${escapeHtml(initialsFor(supplier.name))}</div><div class="item-name"><strong>${escapeHtml(supplier.name)}</strong><small>${escapeHtml(supplier.email || '')}</small></div></div></td><td><span class="sku">${escapeHtml(supplier.supplierId)}</span></td><td><span class="sku">${escapeHtml(supplier.product)}</span></td><td><strong style="font-size:12px">${Number(supplier.quantity || 0)} units</strong></td><td><span class="sku">${escapeHtml(supplier.contact || '')}<br>${escapeHtml(supplier.phone || '')}</span></td><td><strong style="font-size:12px">${money(unitPrice)}</strong></td><td><strong style="font-size:12px">${money(totalPrice)}</strong></td><td><span class="status ${statusClass}">${escapeHtml(supplier.status || 'Pending')}</span></td><td>${actions}</td></tr>`;
  }).join('') : '<tr><td colspan="9"><div class="table-empty">No supplier records found.</div></td></tr>';
  document.getElementById('supplierCount').textContent = `${filtered.length} supplier record${filtered.length === 1 ? '' : 's'}`;
  if (typeof renderNotifications === 'function') renderNotifications();
}

function renderShop() {
  const search = document.getElementById('shopSearch').value.trim().toLowerCase();
  const filtered = items.filter(item => [item.name, item.sku, item.category].some(value => String(value).toLowerCase().includes(search)));
  document.getElementById('shopCount').textContent = `${filtered.length} product${filtered.length === 1 ? '' : 's'}`;
  document.getElementById('productGrid').innerHTML = filtered.length ? filtered.map(item => {
    const id = Number(item.id);
    const out = item.stock === 0;
    return `<article class="product-card ${out ? 'out' : ''}"><div class="item-thumb">${escapeHtml(initialsFor(item.name))}</div><h3>${escapeHtml(item.name)}</h3><p>${escapeHtml(item.category)} · ${item.stock} available</p><div class="product-price">${money(item.price)}</div><div class="purchase-control"><input id="qty-${id}" type="number" min="1" max="${item.stock}" value="1" ${out ? 'disabled' : ''}><button class="primary-button" onclick="purchaseItem(${id})" ${out ? 'disabled' : ''}>Purchase</button></div></article>`;
  }).join('') : '<div class="shop-empty">No products available right now.</div>';
}

window.purchaseItem = function(id) {
  const quantityInput = document.getElementById(`qty-${id}`);
  const quantity = Number(quantityInput?.value);
  const item = items.find(entry => entry.id === Number(id));
  if (!item || !Number.isInteger(quantity) || quantity < 1 || quantity > item.stock) {
    roleToast('Please enter a valid quantity');
    return;
  }
  item.stock -= quantity;
  saveItems();
  const purchases = JSON.parse(localStorage.getItem('stockflow-purchases')) || [];
  purchases.unshift({ id: Date.now(), client: currentUser?.name || 'Client', item: item.name, quantity, total: quantity * item.price, date: new Date().toLocaleString() });
  localStorage.setItem('stockflow-purchases', JSON.stringify(purchases));
  render();
  renderShop();
  roleToast(`Purchased ${quantity} × ${item.name}`);
};

function openSupplierModal(supplier = null) {
  const form = document.getElementById('supplierForm');
  form.reset();
  document.getElementById('supplierEditId').value = supplier ? supplier.id : '';
  document.getElementById('supplierModalTitle').textContent = supplier ? 'Edit supplier record' : 'Add new supplier';
  document.getElementById('supplierName').value = supplier ? supplier.name : '';
  document.getElementById('supplierId').value = supplier ? supplier.supplierId : '';
  document.getElementById('supplierProduct').value = supplier ? supplier.product : '';
  document.getElementById('supplierQuantity').value = supplier ? supplier.quantity : '';
  document.getElementById('supplierUnitPrice').value = supplier ? supplier.unitPrice : '';
  document.getElementById('supplierContact').value = supplier ? supplier.contact : '';
  document.getElementById('supplierEmail').value = supplier ? supplier.email : '';
  document.getElementById('supplierPhone').value = supplier ? supplier.phone : '';
  document.getElementById('supplierModal').classList.add('open');
  document.getElementById('supplierModal').setAttribute('aria-hidden', 'false');
  setTimeout(() => document.getElementById('supplierName').focus(), 100);
}

function closeSupplierModal() {
  document.getElementById('supplierModal').classList.remove('open');
  document.getElementById('supplierModal').setAttribute('aria-hidden', 'true');
  document.getElementById('supplierForm').reset();
  document.getElementById('supplierEditId').value = '';
}

function editSupplier(id) {
  if (currentRole !== 'admin') return;
  const supplier = suppliers.find(entry => entry.id === Number(id));
  if (supplier) openSupplierModal(supplier);
}

function deleteSupplier(id) {
  if (currentRole !== 'admin') return;
  const supplier = suppliers.find(entry => entry.id === Number(id));
  if (!supplier) return;
  if (!confirm(`Delete supplier record from ${supplier.name}?`)) return;
  suppliers = suppliers.filter(entry => entry.id !== Number(id));
  localStorage.setItem('stockflow-suppliers', JSON.stringify(suppliers));
  renderSuppliers();
  if (typeof renderDatabase === 'function') renderDatabase();
  roleToast('Supplier record deleted');
}

window.editSupplier = editSupplier;
window.deleteSupplier = deleteSupplier;

function openSupplyRequest() {
  document.getElementById('supplyRequestForm').reset();
  document.getElementById('requestSupplierName').value = currentUser?.name || '';
  document.getElementById('supplyRequestModal').classList.add('open');
  document.getElementById('supplyRequestModal').setAttribute('aria-hidden', 'false');
}

function closeSupplyRequest() {
  document.getElementById('supplyRequestModal').classList.remove('open');
  document.getElementById('supplyRequestModal').setAttribute('aria-hidden', 'true');
}

function showSection(section) {
  document.querySelectorAll('.nav-item[data-section]').forEach(item => item.classList.toggle('active', item.dataset.section === section));
  const inventoryView = document.getElementById('inventoryView');
  const reportsView = document.getElementById('reportsView');
  const clientsView = document.getElementById('clientsView');
  const suppliersView = document.getElementById('suppliersView');
  const shopView = document.getElementById('clientShopView');
  const databaseView = document.getElementById('databaseView');
  const settingsView = document.getElementById('settingsView');
  inventoryView.hidden = !['overview', 'inventory'].includes(section);
  reportsView.hidden = section !== 'reports';
  clientsView.hidden = section !== 'clients';
  suppliersView.hidden = section !== 'suppliers';
  shopView.hidden = section !== 'shop';
  databaseView.hidden = section !== 'database';
  settingsView.hidden = section !== 'settings';

  const titles = { overview: 'Inventory overview', inventory: 'Inventory', clients: 'Clients', suppliers: 'Suppliers', reports: 'Reports', shop: 'Client shop', database: 'Database', settings: 'Settings' };
  document.getElementById('pageTitle').textContent = titles[section] || 'StockFlow';

  const overviewMode = section === 'overview';
  const inventoryMode = section === 'inventory';
  document.getElementById('shopOverview').hidden = !overviewMode;
  document.getElementById('overviewCharts').hidden = !overviewMode;
  document.getElementById('overviewStats').hidden = !overviewMode;
  document.getElementById('inventoryTableCard').hidden = !inventoryMode;

  const addButton = document.getElementById('addItemBtn');
  if (section === 'suppliers') {
    addButton.style.display = '';
    addButton.innerHTML = currentRole === 'supplier' ? '<span>＋</span> Request supply' : '<span>＋</span> Add supplier';
    renderSuppliers();
  } else if (section === 'shop') {
    renderShop();
    addButton.style.display = 'none';
  } else if (section === 'database') {
    renderDatabase();
    addButton.style.display = 'none';
  } else if (section === 'settings') {
    addButton.style.display = 'none';
    loadSettings();
  } else if (section === 'reports') {
    renderReports();
    addButton.style.display = 'none';
  } else {
    addButton.style.display = '';
    addButton.innerHTML = section === 'clients' ? '<span>＋</span> Add client' : '<span>＋</span> Add item';
  }
}

document.querySelectorAll('.nav-item[data-section]').forEach(button => {
  button.addEventListener('click', () => showSection(button.dataset.section));
});

document.getElementById('supplierForm').addEventListener('submit', event => {
  event.preventDefault();
  const supplierData = {
    supplierId: document.getElementById('supplierId').value.trim(),
    name: document.getElementById('supplierName').value.trim(),
    product: document.getElementById('supplierProduct').value.trim(),
    quantity: Number(document.getElementById('supplierQuantity').value),
    unitPrice: Number(document.getElementById('supplierUnitPrice').value),
    contact: document.getElementById('supplierContact').value.trim(),
    email: document.getElementById('supplierEmail').value.trim(),
    phone: document.getElementById('supplierPhone').value.trim()
  };
  const editId = document.getElementById('supplierEditId').value;
  if (editId) {
    suppliers = suppliers.map(supplier => supplier.id === Number(editId) ? { ...supplier, ...supplierData } : supplier);
    roleToast('Supplier record updated');
  } else {
    suppliers.unshift({ id: Date.now(), ...supplierData, status: 'Delivered' });
    roleToast('Supplier record added');
  }
  localStorage.setItem('stockflow-suppliers', JSON.stringify(suppliers));
  closeSupplierModal();
  renderSuppliers();
  if (typeof renderDatabase === 'function') renderDatabase();
});

document.getElementById('supplyRequestForm').addEventListener('submit', event => {
  event.preventDefault();
  suppliers.unshift({
    id: Date.now(),
    supplierId: document.getElementById('requestSupplierId').value.trim(),
    name: document.getElementById('requestSupplierName').value.trim(),
    product: document.getElementById('requestProduct').value.trim(),
    quantity: Number(document.getElementById('requestQuantity').value),
    unitPrice: Number(document.getElementById('requestUnitPrice').value),
    contact: currentUser?.name || 'Supplier',
    email: currentUser?.email || '',
    phone: 'Not provided',
    status: 'Pending',
    requestType: 'Supply offer',
    submittedBy: currentUser?.email || ''
  });
  localStorage.setItem('stockflow-suppliers', JSON.stringify(suppliers));
  closeSupplyRequest();
  renderSuppliers();
  if (typeof renderDatabase === 'function') renderDatabase();
  roleToast('Supply request submitted');
});

document.getElementById('supplierSearch').addEventListener('input', renderSuppliers);
document.getElementById('shopSearch').addEventListener('input', renderShop);
document.getElementById('closeSupplierModal').addEventListener('click', closeSupplierModal);
document.getElementById('cancelSupplierModal').addEventListener('click', closeSupplierModal);
document.getElementById('closeSupplyRequest').addEventListener('click', closeSupplyRequest);
document.getElementById('cancelSupplyRequest').addEventListener('click', closeSupplyRequest);
document.getElementById('supplierModal').addEventListener('click', event => { if (event.target === event.currentTarget) closeSupplierModal(); });
document.getElementById('supplyRequestModal').addEventListener('click', event => { if (event.target === event.currentTarget) closeSupplyRequest(); });

document.getElementById('loginForm').addEventListener('submit', event => {
  event.preventDefault();
  currentUser = { name: document.getElementById('loginName').value.trim(), email: document.getElementById('loginEmail').value.trim() };
  currentRole = document.querySelector('input[name="role"]:checked').value;
  document.getElementById('loginScreen').classList.add('hidden');
  document.getElementById('appShell').hidden = false;
  document.getElementById('profileName').textContent = currentUser.name;
  document.getElementById('profileRole').textContent = currentRole.charAt(0).toUpperCase() + currentRole.slice(1);
  document.getElementById('profileAvatar').textContent = currentUser.name.charAt(0).toUpperCase();

  document.querySelectorAll('.nav-item[data-section]').forEach(button => {
    const section = button.dataset.section;
    if (currentRole === 'client') button.hidden = !['shop', 'settings'].includes(section);
    else if (currentRole === 'supplier') button.hidden = !['suppliers', 'settings'].includes(section);
    else button.hidden = section === 'shop';
  });

  const savedSettings = getSettings();
  applyTheme(savedSettings.theme || 'bright');
  const shopTitle = document.querySelector('.shop-overview h2');
  if (shopTitle) shopTitle.textContent = savedSettings.shopName || 'T²J² TECHNOLOGIES';

  if (currentRole === 'client') showSection('shop');
  else if (currentRole === 'supplier') showSection('suppliers');
  else showSection('overview');
  renderNotifications();
  if (typeof updateAssistantVisibility === 'function') updateAssistantVisibility();
});

document.getElementById('logoutButton').addEventListener('click', () => {
  document.getElementById('appShell').hidden = true;
  document.getElementById('loginScreen').classList.remove('hidden');
  document.getElementById('loginForm').reset();
  document.getElementById('notificationPanel').hidden = true;
  document.querySelectorAll('.modal-backdrop.open').forEach(backdrop => {
    backdrop.classList.remove('open');
    backdrop.setAttribute('aria-hidden', 'true');
  });
  currentUser = null;
  currentRole = 'admin';
  if (typeof updateAssistantVisibility === 'function') updateAssistantVisibility();
});

document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  closeModal();
  closeClientModal();
  closeSupplierModal();
  closeSupplyRequest();
  closeRestockModal();
  closeIssueModal();
  document.getElementById('notificationPanel').hidden = true;
});

window.acceptSupplyRequest = function(id) {
  if (currentRole !== 'admin') return;
  const supplier = suppliers.find(entry => entry.id === Number(id));
  if (!supplier || supplier.status !== 'Pending') return;

  supplier.status = 'Delivered';
  supplier.acceptedBy = currentUser?.name || 'Administrator';
  supplier.acceptedAt = new Date().toLocaleString();

  const matchingItem = items.find(item => String(item.name).toLowerCase() === String(supplier.product).toLowerCase());
  if (matchingItem) {
    matchingItem.stock += Number(supplier.quantity);
  } else {
    items.unshift({ id: Date.now(), name: supplier.product, sku: `SUP-${supplier.supplierId}`, category: 'Supplied', stock: Number(supplier.quantity), price: 0 });
  }

  const supplyRecords = JSON.parse(localStorage.getItem('stockflow-supply-records')) || [];
  supplyRecords.unshift({ id: supplier.id, supplierId: supplier.supplierId, supplier: supplier.name, product: supplier.product, quantity: supplier.quantity, status: 'Delivered', date: supplier.acceptedAt });

  localStorage.setItem('stockflow-suppliers', JSON.stringify(suppliers));
  localStorage.setItem('stockflow-items', JSON.stringify(items));
  localStorage.setItem('stockflow-supply-records', JSON.stringify(supplyRecords));
  if (typeof render === 'function') render();
  renderSuppliers();
  if (typeof renderDatabase === 'function') renderDatabase();
  roleToast(`Accepted supply: ${supplier.quantity} × ${supplier.product}`);
};

window.rejectSupplyRequest = function(id) {
  if (currentRole !== 'admin') return;
  const supplier = suppliers.find(entry => entry.id === Number(id));
  if (!supplier || supplier.status !== 'Pending') return;
  supplier.status = 'Rejected';
  supplier.rejectedBy = currentUser?.name || 'Administrator';
  supplier.rejectedAt = new Date().toLocaleString();
  localStorage.setItem('stockflow-suppliers', JSON.stringify(suppliers));
  renderSuppliers();
  if (typeof renderDatabase === 'function') renderDatabase();
  roleToast(`Supply request rejected: ${supplier.product}`);
};

function getDatabaseRecords() {
  const records = [];
  items.forEach(item => records.push({ type: 'Inventory', name: item.name, id: item.sku, quantity: item.stock, details: item.category, status: statusFor(item.stock).label, date: 'Current' }));
  suppliers.forEach(supplier => records.push({ type: 'Supplier', name: supplier.name, id: supplier.supplierId, quantity: supplier.quantity, details: `${supplier.product} | Unit: ${money(Number(supplier.unitPrice || 0))} | Total: ${money(Number(supplier.unitPrice || 0) * Number(supplier.quantity || 0))} | Contact: ${supplier.contact || ''} | ${supplier.phone || ''}`, status: supplier.status, date: supplier.acceptedAt || supplier.rejectedAt || 'Pending' }));
  clients.forEach(client => records.push({ type: 'Client', name: client.name, id: client.email, quantity: '', details: client.company, status: 'Active', date: 'Registered' }));
  const purchases = JSON.parse(localStorage.getItem('stockflow-purchases')) || [];
  purchases.forEach(purchase => records.push({ type: 'Purchase', name: purchase.item, id: purchase.client, quantity: purchase.quantity, details: money(purchase.total), status: 'Completed', date: purchase.date }));
  return records;
}

function renderDatabase() {
  const databaseBody = document.getElementById('databaseBody');
  if (!databaseBody) return;
  const search = document.getElementById('databaseSearch').value.trim().toLowerCase();
  const records = getDatabaseRecords().filter(record => Object.values(record).some(value => String(value ?? '').toLowerCase().includes(search)));
  databaseBody.innerHTML = records.length ? records.map(record => `<tr><td><span class="status in">${escapeHtml(record.type)}</span></td><td><strong style="font-size:12px">${escapeHtml(record.name)}</strong></td><td><span class="sku">${escapeHtml(record.id || '—')}</span></td><td><span class="sku">${escapeHtml(record.quantity ?? '—')}</span></td><td><span class="sku">${escapeHtml(record.details || '—')}</span></td><td><span class="sku">${escapeHtml(record.status || '—')}</span></td><td><span class="sku">${escapeHtml(record.date || '—')}</span></td></tr>`).join('') : '<tr><td colspan="7"><div class="table-empty">No database records found.</div></td></tr>';
  document.getElementById('databaseCount').textContent = `${records.length} record${records.length === 1 ? '' : 's'}`;
}

function exportDatabase() {
  const records = getDatabaseRecords();
  const headers = ['Record Type', 'Name / Item', 'ID', 'Quantity', 'Details', 'Status', 'Date'];
  downloadCsv('my_database.csv', headers, records.map(record => [record.type, record.name, record.id, record.quantity, record.details, record.status, record.date]));
  roleToast('Database exported for Excel');
}

function exportSuppliersDatabase() {
  const headers = ['Supplier Name', 'Supplier ID', 'Product Delivered', 'Quantity', 'Contact Person', 'Email', 'Phone', 'Unit Price', 'Total Price', 'Status'];
  const rows = suppliers.map(supplier => [supplier.name, supplier.supplierId, supplier.product, supplier.quantity, supplier.contact, supplier.email, supplier.phone, Number(supplier.unitPrice || 0), Number(supplier.unitPrice || 0) * Number(supplier.quantity || 0), supplier.status]);
  downloadCsv('suppliers.csv', headers, rows);
  roleToast('Supplier CSV exported for Excel');
}

document.getElementById('exportSuppliersBtn').addEventListener('click', exportSuppliersDatabase);

function openRestockRequest(itemId) {
  const item = items.find(entry => entry.id === Number(itemId));
  if (!item) return;
  const supplierSelect = document.getElementById('restockSupplier');
  const matches = suppliers.filter(supplier => supplier.product && String(supplier.product).toLowerCase() === String(item.name).toLowerCase());
  const choices = matches.length ? matches : suppliers;
  supplierSelect.innerHTML = choices.length
    ? '<option value="">Select supplier</option>' + choices.map(supplier => `<option value="${Number(supplier.id)}">${escapeHtml(supplier.name)} — ${escapeHtml(supplier.product || 'General supplier')}</option>`).join('')
    : '<option value="">No suppliers available</option>';
  document.getElementById('restockItem').value = `${item.name} (currently ${item.stock} units)`;
  document.getElementById('restockQuantity').value = '';
  document.getElementById('supplierProductList').textContent = matches.length ? matches.map(supplier => supplier.product).join(', ') : choices.length ? 'No exact match; all suppliers are listed' : 'Add a supplier record first';
  document.getElementById('restockModal').classList.add('open');
  document.getElementById('restockModal').setAttribute('aria-hidden', 'false');
}
window.openRestockRequest = openRestockRequest;

function closeRestockModal() {
  document.getElementById('restockModal').classList.remove('open');
  document.getElementById('restockModal').setAttribute('aria-hidden', 'true');
}

document.getElementById('restockSupplier').addEventListener('change', event => {
  const supplier = suppliers.find(entry => String(entry.id) === event.target.value);
  document.getElementById('supplierProductList').textContent = supplier ? `${supplier.product || 'General supply'} — Supplier ID: ${supplier.supplierId}` : 'Select a supplier';
});

document.getElementById('restockForm').addEventListener('submit', event => {
  event.preventDefault();
  const supplierId = document.getElementById('restockSupplier').value;
  const supplier = suppliers.find(entry => String(entry.id) === supplierId);
  if (!supplier) return;
  const itemName = document.getElementById('restockItem').value.split(' (currently')[0];
  suppliers.unshift({
    id: Date.now(),
    supplierId: supplier.supplierId,
    name: supplier.name,
    product: itemName,
    quantity: Number(document.getElementById('restockQuantity').value),
    unitPrice: Number(supplier.unitPrice || 0),
    contact: supplier.contact,
    email: supplier.email,
    phone: supplier.phone,
    status: 'Pending',
    requestType: 'Restock',
    submittedBy: currentUser?.email || 'admin'
  });
  localStorage.setItem('stockflow-suppliers', JSON.stringify(suppliers));
  closeRestockModal();
  renderSuppliers();
  if (typeof renderDatabase === 'function') renderDatabase();
  roleToast(`Restock request sent to ${supplier.name}`);
});

document.getElementById('closeRestockModal').addEventListener('click', closeRestockModal);
document.getElementById('cancelRestockModal').addEventListener('click', closeRestockModal);
document.getElementById('restockModal').addEventListener('click', event => { if (event.target === event.currentTarget) closeRestockModal(); });

document.getElementById('databaseSearch').addEventListener('input', renderDatabase);
document.getElementById('exportDatabaseBtn').addEventListener('click', exportDatabase);

function applyTheme(theme) {
  document.body.classList.toggle('dark-mode', theme === 'dark' || theme === true);
}

function renderReports() {
  const reportBody = document.getElementById('reportBody');
  if (!reportBody) return;
  const totalUnits = items.reduce((sum, item) => sum + item.stock, 0);
  const totalValue = items.reduce((sum, item) => sum + item.stock * item.price, 0);
  const lowCount = items.filter(item => item.stock > 0 && item.stock <= 10).length;
  const outCount = items.filter(item => item.stock === 0).length;
  document.getElementById('reportUnits').textContent = totalUnits.toLocaleString();
  document.getElementById('reportValue').textContent = money(totalValue);
  document.getElementById('reportLow').textContent = lowCount;
  document.getElementById('reportOut').textContent = outCount;

  const categories = {};
  items.forEach(item => {
    const key = item.category || 'Uncategorised';
    if (!categories[key]) categories[key] = { units: 0, value: 0, count: 0 };
    categories[key].units += item.stock;
    categories[key].value += item.stock * item.price;
    categories[key].count += 1;
  });
  const categoryRows = Object.entries(categories).sort((a, b) => b[1].value - a[1].value);
  const topValue = categoryRows[0]?.[1].value || 1;
  document.getElementById('reportCategoryList').innerHTML = categoryRows.length ? categoryRows.map(([name, data]) => `
    <div class="report-row">
      <div class="report-row-head"><strong>${escapeHtml(name)}</strong><b>${money(data.value)}</b></div>
      <div class="report-bar"><i style="width:${Math.max(data.value / topValue * 100, 2)}%"></i></div>
      <small>${data.count} item${data.count === 1 ? '' : 's'} · ${data.units} units</small>
    </div>`).join('') : '<p class="report-empty">No inventory data yet.</p>';

  const attention = items.filter(item => item.stock <= 10).sort((a, b) => a.stock - b.stock);
  document.getElementById('reportAttentionList').innerHTML = attention.length ? attention.map(item => {
    const status = statusFor(item.stock);
    return `<div class="report-row compact"><div class="report-row-head"><strong>${escapeHtml(item.name)}</strong><span class="status ${status.className}">${status.label}</span></div><small>${item.stock} units left · ${escapeHtml(item.category)}</small></div>`;
  }).join('') : '<p class="report-empty">All items are above the restock level.</p>';

  const sorted = [...items].sort((a, b) => b.stock * b.price - a.stock * a.price);
  reportBody.innerHTML = sorted.length ? sorted.map(item => {
    const status = statusFor(item.stock);
    return `<tr>
      <td><strong style="font-size:12px">${escapeHtml(item.name)}</strong></td>
      <td><span class="sku">${escapeHtml(item.sku)}</span></td>
      <td><span class="sku">${escapeHtml(item.category)}</span></td>
      <td><span class="sku">${item.stock} units</span></td>
      <td><span class="sku">${money(item.price)}</span></td>
      <td><strong style="font-size:12px">${money(item.stock * item.price)}</strong></td>
      <td><span class="status ${status.className}">${status.label}</span></td>
    </tr>`;
  }).join('') : '<tr><td colspan="7"><div class="table-empty">No inventory data available.</div></td></tr>';
  document.getElementById('reportCount').textContent = `${sorted.length} item${sorted.length === 1 ? '' : 's'} · ${money(totalValue)} total value`;
}

function exportReport() {
  const headers = ['Item', 'SKU', 'Category', 'Stock', 'Unit Price', 'Stock Value', 'Status'];
  const rows = [...items].sort((a, b) => b.stock * b.price - a.stock * a.price).map(item => [item.name, item.sku, item.category, item.stock, item.price, Number((item.stock * item.price).toFixed(2)), statusFor(item.stock).label]);
  downloadCsv('inventory-report.csv', headers, rows);
  roleToast('Report exported for Excel');
}

document.getElementById('exportReportBtn').addEventListener('click', exportReport);

function renderNotifications() {
  const list = document.getElementById('notificationList');
  const dot = document.getElementById('notificationDot');
  if (!list || !dot) return;
  const settings = getSettings();
  const alerts = [];
  if (currentRole === 'admin') {
    if (settings.lowStockNotifications !== false) {
      items.filter(item => item.stock <= 10).sort((a, b) => a.stock - b.stock).forEach(item => {
        alerts.push({ kind: 'stock', title: item.stock === 0 ? `${item.name} is out of stock` : `${item.name} is low on stock`, detail: item.stock === 0 ? 'Restock this item to resume sales' : `Only ${item.stock} units remaining` });
      });
    }
    if (settings.supplierNotifications !== false) {
      suppliers.filter(supplier => supplier.status === 'Pending').forEach(supplier => {
        alerts.push({ kind: 'supplier', title: 'Pending supply request', detail: `${supplier.name} — ${supplier.product} (${supplier.quantity} units)` });
      });
    }
  } else if (currentRole === 'supplier') {
    suppliers.filter(supplier => currentUser && supplier.submittedBy === currentUser.email && supplier.status !== 'Rejected').slice(0, 5).forEach(supplier => {
      alerts.push({ kind: 'supplier', title: supplier.status === 'Delivered' ? 'Supply request accepted' : 'Supply request pending', detail: `${supplier.product} × ${supplier.quantity}` });
    });
  }
  dot.hidden = alerts.length === 0;
  list.innerHTML = alerts.length
    ? alerts.slice(0, 12).map(alert => `<div class="notification-item"><span class="${alert.kind}"></span><div><strong>${escapeHtml(alert.title)}</strong><small>${escapeHtml(alert.detail)}</small></div></div>`).join('')
    : '<p class="notification-empty">You are all caught up.</p>';
}

document.getElementById('notificationBtn').addEventListener('click', event => {
  event.stopPropagation();
  const panel = document.getElementById('notificationPanel');
  renderNotifications();
  panel.hidden = !panel.hidden;
});

document.addEventListener('click', event => {
  const panel = document.getElementById('notificationPanel');
  if (!panel.hidden && !event.target.closest('.notification-wrap')) panel.hidden = true;
});

function loadSettings() {
  const settings = getSettings();
  document.getElementById('settingsName').value = settings.name || currentUser?.name || '';
  document.getElementById('settingsEmail').value = settings.email || currentUser?.email || '';
  document.getElementById('settingsShopName').value = settings.shopName || 'T²J² TECHNOLOGIES';
  document.getElementById('settingsCurrency').value = settings.currency || 'USD';
  document.getElementById('lowStockNotifications').checked = settings.lowStockNotifications !== false;
  document.getElementById('supplierNotifications').checked = settings.supplierNotifications !== false;

  const theme = settings.theme || 'bright';
  document.querySelector(`input[name="theme"][value="${theme}"]`).checked = true;
  applyTheme(theme);
  document.getElementById('openIssueModal').textContent = currentRole === 'admin' ? 'View messages from users' : 'Send message to admin';
  renderIssueInbox();
}

document.getElementById('settingsForm').addEventListener('submit', event => {
  event.preventDefault();
  const settings = {
    name: document.getElementById('settingsName').value.trim(),
    email: document.getElementById('settingsEmail').value.trim(),
    shopName: document.getElementById('settingsShopName').value.trim(),
    currency: document.getElementById('settingsCurrency').value,
    lowStockNotifications: document.getElementById('lowStockNotifications').checked,
    supplierNotifications: document.getElementById('supplierNotifications').checked,
    theme: document.querySelector('input[name="theme"]:checked').value
  };
  localStorage.setItem('stockflow-settings', JSON.stringify(settings));
  currentUser = { name: settings.name, email: settings.email };
  document.getElementById('profileName').textContent = settings.name;
  document.getElementById('profileAvatar').textContent = settings.name.charAt(0).toUpperCase();
  const shopTitle = document.querySelector('.shop-overview h2');
  if (shopTitle) shopTitle.textContent = settings.shopName || 'T²J² TECHNOLOGIES';
  applyTheme(settings.theme);
  render();
  renderSuppliers();
  renderShop();
  renderReports();
  renderDatabase();
  roleToast('Settings saved successfully');
});

function renderIssueInbox() {
  const inbox = document.getElementById('issueInbox');
  if (!inbox) return;
  const issues = JSON.parse(localStorage.getItem('stockflow-issues')) || [];
  if (currentRole !== 'admin') { inbox.hidden = true; return; }
  inbox.hidden = false;
  inbox.innerHTML = issues.length ? issues.map(issue => `<div class="issue-message"><strong>${escapeHtml(issue.subject)}</strong><small>${escapeHtml(issue.role)} · ${escapeHtml(issue.sender)} · ${escapeHtml(issue.date)}</small><p>${escapeHtml(issue.message)}</p></div>`).join('') : '<div class="issue-message"><strong>No issues reported</strong><small>Messages from clients and suppliers will appear here</small></div>';
}

function openIssueModal() {
  if (currentRole === 'admin') {
    renderIssueInbox();
    document.getElementById('issueInbox')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    return;
  }
  document.getElementById('issueForm').reset();
  document.getElementById('issueModal').classList.add('open');
  document.getElementById('issueModal').setAttribute('aria-hidden', 'false');
}

function closeIssueModal() {
  document.getElementById('issueModal').classList.remove('open');
  document.getElementById('issueModal').setAttribute('aria-hidden', 'true');
}

document.getElementById('openIssueModal').addEventListener('click', openIssueModal);
document.getElementById('closeIssueModal').addEventListener('click', closeIssueModal);
document.getElementById('cancelIssueModal').addEventListener('click', closeIssueModal);
document.getElementById('issueModal').addEventListener('click', event => { if (event.target === document.getElementById('issueModal')) closeIssueModal(); });

document.getElementById('issueForm').addEventListener('submit', event => {
  event.preventDefault();
  const issues = JSON.parse(localStorage.getItem('stockflow-issues')) || [];
  issues.unshift({ id: Date.now(), sender: currentUser?.name || 'User', role: currentRole, subject: document.getElementById('issueSubject').value.trim(), message: document.getElementById('issueMessage').value.trim(), date: new Date().toLocaleString() });
  localStorage.setItem('stockflow-issues', JSON.stringify(issues));
  closeIssueModal();
  roleToast('Message sent to the administrator');
});

document.querySelectorAll('input[name="theme"]').forEach(input => input.addEventListener('change', () => applyTheme(input.value === 'dark')));

const startupSettings = getSettings();
applyTheme(startupSettings.theme || 'bright');
const startupShopTitle = document.querySelector('.shop-overview h2');
if (startupShopTitle) startupShopTitle.textContent = startupSettings.shopName || 'T²J² TECHNOLOGIES';
renderSuppliers();
renderReports();
renderNotifications();
renderDatabase();
