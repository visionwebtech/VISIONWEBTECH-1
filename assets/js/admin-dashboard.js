import { supabase, ORDER_STATUSES, requireAdminUser, signOutUser, formatDateTime, getOrderDisplay } from './supabase-client.js';

const loadingState = document.querySelector('[data-dashboard-loading]');
const dashboardApp = document.querySelector('[data-dashboard-app]');
const ordersTableBody = document.querySelector('[data-orders-body]');
const ordersMessage = document.querySelector('[data-orders-message]');
const adminEmailTarget = document.querySelector('[data-admin-email]');
const logoutButtons = document.querySelectorAll('[data-dashboard-logout]');
const totalOrdersEl = document.querySelector('[data-total-orders]');
const pendingOrdersEl = document.querySelector('[data-pending-orders]');
const activeOrdersEl = document.querySelector('[data-active-orders]');
const completedOrdersEl = document.querySelector('[data-completed-orders]');

function setOrdersMessage(message, type = 'info') {
  if (!ordersMessage) return;
  ordersMessage.textContent = message;
  ordersMessage.className = `form-status ${type}`;
}

function createStatusBadge(status) {
  const normalized = (status || 'Pending').trim();
  const slug = normalized.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return `<span class="status-badge status-${slug}">${normalized}</span>`;
}

function createStatusSelect(currentStatus, id) {
  const safeId = String(id || '');
  const options = ORDER_STATUSES.map((status) => `<option value="${status}" ${status === currentStatus ? 'selected' : ''}>${status}</option>`).join('');
  return `
    <label class="sr-only" for="status-${safeId}">Update status</label>
    <select class="status-select" id="status-${safeId}" data-order-status-select data-order-id="${safeId}">
      ${options}
    </select>
  `;
}

function renderOrderRows(orders) {
  if (!ordersTableBody) return;
  if (!orders.length) {
    ordersTableBody.innerHTML = '<tr><td colspan="8">No website orders found yet.</td></tr>';
    return;
  }

  ordersTableBody.innerHTML = orders.map((entry) => {
    const order = getOrderDisplay(entry);
    return `
      <tr>
        <td>${order.fullName}</td>
        <td>${order.email}<br><span class="muted">${order.phone}</span></td>
        <td>${order.businessName}</td>
        <td>${order.service}</td>
        <td>${order.packageName}</td>
        <td class="requirements-cell">${order.requirements}</td>
        <td>${createStatusBadge(order.status)}${createStatusSelect(order.status, order.id)}</td>
        <td>${formatDateTime(order.createdAt)}</td>
      </tr>
    `;
  }).join('');
}

function updateOverview(orders) {
  const normalized = orders.map((order) => getOrderDisplay(order));
  const pending = normalized.filter((item) => item.status === 'Pending').length;
  const active = normalized.filter((item) => ['In Review', 'Confirmed', 'In Progress'].includes(item.status)).length;
  const completed = normalized.filter((item) => item.status === 'Completed').length;

  if (totalOrdersEl) totalOrdersEl.textContent = String(normalized.length);
  if (pendingOrdersEl) pendingOrdersEl.textContent = String(pending);
  if (activeOrdersEl) activeOrdersEl.textContent = String(active);
  if (completedOrdersEl) completedOrdersEl.textContent = String(completed);
}

async function fetchOrders() {
  setOrdersMessage('Loading website orders...', 'loading');
  const { data, error } = await supabase.from('orders').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  renderOrderRows(data || []);
  updateOverview(data || []);
  setOrdersMessage('Orders synced with Supabase.', 'success');
}

async function updateOrderStatus(orderId, status, selectElement) {
  selectElement.disabled = true;
  setOrdersMessage('Updating order status...', 'loading');

  try {
    const { error } = await supabase.from('orders').update({ status }).eq('id', orderId);
    if (error) throw error;
    await fetchOrders();
  } catch (error) {
    console.error(error);
    setOrdersMessage('Could not update the order status. Check your table schema and RLS policies.', 'error');
  } finally {
    selectElement.disabled = false;
  }
}

async function initializeDashboard() {
  try {
    const user = await requireAdminUser();
    if (!user) return;
    if (adminEmailTarget) adminEmailTarget.textContent = user.email || 'Authorized admin';
    loadingState?.classList.add('hidden');
    dashboardApp?.classList.remove('hidden');
    await fetchOrders();
  } catch (error) {
    console.error(error);
    setOrdersMessage('The admin dashboard could not load. Verify your Supabase setup and login state.', 'error');
    loadingState?.classList.add('hidden');
    dashboardApp?.classList.remove('hidden');
  }
}

ordersTableBody?.addEventListener('change', async (event) => {
  const target = event.target;
  if (!(target instanceof HTMLSelectElement) || !target.matches('[data-order-status-select]')) return;
  const orderId = target.dataset.orderId;
  if (!orderId) {
    setOrdersMessage('This order cannot be updated because no order id was found.', 'error');
    return;
  }
  await updateOrderStatus(orderId, target.value, target);
});

logoutButtons.forEach((button) => {
  button.addEventListener('click', async () => {
    try {
      button.disabled = true;
      await signOutUser();
      window.location.replace('admin-login.html');
    } catch (error) {
      console.error(error);
      setOrdersMessage('Could not log out right now. Please try again.', 'error');
      button.disabled = false;
    }
  });
});

initializeDashboard();
