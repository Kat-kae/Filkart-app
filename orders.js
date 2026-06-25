// ── Admin Orders Dashboard ─────────────────────────────────────────────────────
// Manages order viewing, status updates, delivery tracking, and buyer confirmations

const GOOGLE_MAPS_KEY = (() => {
  const mapsScript = Array.from(document.scripts || []).find(s => (s.src || '').includes('maps.googleapis.com/maps/api/js'));
  if (!mapsScript?.src) return '';
  try {
    return new URL(mapsScript.src).searchParams.get('key') || '';
  } catch {
    return '';
  }
})();

const ORDER_STATUSES = {
  placed:    { label: 'Order Placed',    color: '#FFA726', icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect></svg>' },
  packed:    { label: 'Packed',          color: '#42A5F5', icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><line x1="16.5" y1="9.4" x2="7.5" y2="4.21"></line><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>' },
  out_for_delivery: { label: 'Out for Delivery', color: '#FF7043', icon: '🚚' },
  delivered: { label: 'Delivered',       color: '#66BB6A', icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>' },
  completed: { label: 'Completed',       color: '#2E7D32', icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M8 21h8"></path><path d="M12 17v4"></path><path d="M7 4h10"></path><path d="M17 4v8a5 5 0 0 1-10 0V4"></path><path d="M7 6H4a2 2 0 0 0-2 2v2a5 5 0 0 0 5 5h0"></path><path d="M17 6h3a2 2 0 0 1 2 2v2a5 5 0 0 1-5 5h0"></path></svg>' },
  cancelled: { label: 'Cancelled',       color: '#EF5350', icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>' },
  rescheduled: { label: 'Rescheduled',   color: '#AB47BC', icon: '📅' },
};

let allOrders = [];
let ordersSubscription = null;

// ── Initialize Orders Tab ───────────────────────────────────────────────────
function initOrdersTab() {
  loadOrders();
  subscribeToOrders();
}

async function loadOrders() {
  const container = document.getElementById('orders-content');
  if (!container) return;
  container.innerHTML = '<div class="orders-loading"><div class="spinner"></div><p>Loading orders...</p></div>';

  try {
    const { data, error } = await sb
      .from('orders')
      .select('*, order_items(*)')
      .order('created_at', { ascending: false });

    if (error) throw error;
    allOrders = data || [];
    renderOrdersDashboard();
  } catch (err) {
    container.innerHTML = `<div class="orders-error"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg> Error loading orders: ${err.message}</div>`;
  }
}

function subscribeToOrders() {
  if (ordersSubscription) {
    sb.removeChannel(ordersSubscription);
    ordersSubscription = null;
  }
  ordersSubscription = sb
    .channel('admin-orders')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => {
      loadOrders();
    })
    .subscribe();
}

// ── Render Dashboard ────────────────────────────────────────────────────────
function renderOrdersDashboard() {
  const container = document.getElementById('orders-content');
  if (!container) return;

  // Categorize orders
  const pending = allOrders.filter(o => ['placed', 'packed', 'out_for_delivery'].includes(o.status) || (o.status === 'delivered' && o.rescheduled_date && !o.confirmed_at));
  const waitingConfirmation = allOrders.filter(o => o.status === 'delivered' && !o.confirmed_at);
  const history = allOrders.filter(o => o.status === 'completed' || o.status === 'cancelled');
  const rescheduled = allOrders.filter(o => o.rescheduled_date && o.status !== 'completed' && o.status !== 'cancelled');

  container.innerHTML = `
    <div class="orders-header">
      <h2><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><line x1="16.5" y1="9.4" x2="7.5" y2="4.21"></line><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg> Orders Management</h2>
      <div class="orders-stats">
        <div class="stat-card stat-pending"><span class="stat-num">${pending.length}</span><span class="stat-label">Pending</span></div>
        <div class="stat-card stat-waiting"><span class="stat-num">${waitingConfirmation.length}</span><span class="stat-label">Awaiting Confirm</span></div>
        <div class="stat-card stat-completed"><span class="stat-num">${history.filter(o=>o.status==='completed').length}</span><span class="stat-label">Completed</span></div>
        <div class="stat-card stat-total"><span class="stat-num">${allOrders.length}</span><span class="stat-label">Total</span></div>
      </div>
    </div>
    <div class="orders-subtabs">
      <button class="orders-subtab active" data-tab="pending" onclick="switchOrderSubtab('pending')">
        🕐 Pending Orders <span class="badge">${pending.length}</span>
      </button>
      <button class="orders-subtab" data-tab="waiting" onclick="switchOrderSubtab('waiting')">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg> Waiting Confirmation <span class="badge">${waitingConfirmation.length}</span>
      </button>
      <button class="orders-subtab" data-tab="history" onclick="switchOrderSubtab('history')">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg> Order History <span class="badge">${history.length}</span>
      </button>
    </div>
    <div id="orders-subtab-content"></div>
  `;

  switchOrderSubtab('pending');
}

function switchOrderSubtab(tab) {
  document.querySelectorAll('.orders-subtab').forEach(b => b.classList.remove('active'));
  document.querySelector(`.orders-subtab[data-tab="${tab}"]`)?.classList.add('active');

  const content = document.getElementById('orders-subtab-content');
  if (!content) return;

  let orders;
  switch (tab) {
    case 'pending':
      orders = allOrders.filter(o => ['placed', 'packed', 'out_for_delivery'].includes(o.status));
      break;
    case 'waiting':
      orders = allOrders.filter(o => o.status === 'delivered' && !o.confirmed_at);
      break;
    case 'history':
      orders = allOrders.filter(o => o.status === 'completed' || o.status === 'cancelled');
      break;
    default:
      orders = [];
  }

  if (orders.length === 0) {
    content.innerHTML = `<div class="orders-empty"><p>📭 No orders in this category</p></div>`;
    return;
  }

  content.innerHTML = orders.map(order => renderOrderCard(order, tab)).join('');
}

// ── Render Single Order Card ────────────────────────────────────────────────
function renderOrderCard(order, tab) {
  const addr = order.delivery_address_snapshot || {};
  const status = ORDER_STATUSES[order.status] || { label: order.status, color: '#999', icon: '❓' };
  const items = order.order_items || [];
  const date = new Date(order.created_at).toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

  // Build formatted address
  const addrParts = [
    addr.complete_address || addr.address_line1,
    addr.street, addr.barangay,
    addr.municipality || addr.city,
    addr.province,
  ].filter(Boolean);
  const fullAddress = addrParts.join(', ');

  // Waiting confirmation countdown
  let countdownHtml = '';
  if (tab === 'waiting' && order.delivered_at) {
    const deliveredTime = new Date(order.delivered_at).getTime();
    const autoConfirmTime = deliveredTime + (3 * 24 * 60 * 60 * 1000);
    const remaining = autoConfirmTime - Date.now();
    if (remaining > 0) {
      const hours = Math.floor(remaining / (1000 * 60 * 60));
      const days = Math.floor(hours / 24);
      const remHours = hours % 24;
      countdownHtml = `<div class="countdown-badge">⏰ Auto-confirms in ${days}d ${remHours}h</div>`;
    } else {
      countdownHtml = `<div class="countdown-badge overdue">⏰ Auto-confirmation pending...</div>`;
    }
  }

  // Confirmation info for history
  let confirmInfo = '';
  if (order.confirmed_at) {
    const confirmDate = new Date(order.confirmed_at).toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    const confirmType = order.confirmed_by === 'buyer' ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg> Buyer Confirmed' : '🕐 Auto-confirmed (3 days)';
    confirmInfo = `<div class="confirm-info">${confirmType} — ${confirmDate}</div>`;
  }

  return `
    <div class="order-card" id="order-${order.id}">
      <div class="order-card-header">
        <div class="order-id-row">
          <span class="order-number">${order.order_number || 'N/A'}</span>
          <span class="order-date">${date}</span>
        </div>
        <span class="status-badge" style="background:${status.color}">${status.icon} ${status.label}</span>
      </div>

      ${countdownHtml}
      ${confirmInfo}

      <div class="order-buyer-info">
        <div class="buyer-row">
          <span class="buyer-name">👤 ${addr.receiver_name || addr.recipient_name || 'N/A'}</span>
          <span class="buyer-phone">📱 ${addr.mobile_number || addr.phone || 'N/A'}</span>
        </div>
        <div class="buyer-address"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg> ${fullAddress || 'No address'}</div>
        ${(addr.latitude && addr.longitude) ? `
          <button class="view-map-btn" onclick="viewOrderOnMap('${order.id}', ${addr.latitude}, ${addr.longitude}, '${(addr.receiver_name || addr.recipient_name || '').replace(/'/g, "\\'")}')">
            🗺️ View on Map
          </button>
        ` : ''}
      </div>

      <div class="order-items-list">
        ${items.map(item => `
          <div class="order-item-row">
            <img src="${item.product_image || ''}" class="item-thumb" onerror="this.style.display='none'" />
            <div class="item-details">
              <span class="item-name">${item.product_name || 'Product'}</span>
              ${item.size ? `<span class="item-variant">${item.size}</span>` : ''}
            </div>
            <span class="item-qty">×${item.quantity}</span>
            <span class="item-price">₱${Number(item.price || 0).toLocaleString()}</span>
          </div>
        `).join('')}
      </div>

      <div class="order-totals">
        <div class="total-row"><span>Subtotal</span><span>₱${Number(order.subtotal || 0).toLocaleString()}</span></div>
        <div class="total-row"><span>Shipping</span><span>₱${Number(order.shipping_fee || 0).toLocaleString()}</span></div>
        <div class="total-row total-final"><span>Total</span><span>₱${Number(order.total || 0).toLocaleString()}</span></div>
        <div class="total-row"><span>Payment</span><span>${order.payment_method === 'cod' ? '💵 Cash on Delivery' : '💳 ' + (order.payment_method || 'N/A')}</span></div>
      </div>

      ${tab !== 'history' ? renderOrderActions(order) : ''}

      ${order.rescheduled_date ? `<div class="reschedule-info">📅 Rescheduled for: ${new Date(order.rescheduled_date).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })} (Attempt #${(order.reschedule_count || 0) + 1})</div>` : ''}
    </div>
  `;
}

// ── Order Action Buttons ────────────────────────────────────────────────────
function renderOrderActions(order) {
  const actions = [];

  switch (order.status) {
    case 'placed':
      actions.push(`<button class="action-btn action-pack" onclick="updateOrderStatusAdmin('${order.id}', 'packed', '${order.user_id}')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><line x1="16.5" y1="9.4" x2="7.5" y2="4.21"></line><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg> Mark as Packed</button>`);
      break;
    case 'packed':
      actions.push(`<button class="action-btn action-ship" onclick="updateOrderStatusAdmin('${order.id}', 'out_for_delivery', '${order.user_id}')">🚚 Out for Delivery</button>`);
      break;
    case 'out_for_delivery':
      actions.push(`<button class="action-btn action-deliver" onclick="updateOrderStatusAdmin('${order.id}', 'delivered', '${order.user_id}')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg> Mark as Delivered</button>`);
      actions.push(`<button class="action-btn action-location" onclick="updateDeliveryLocation('${order.id}')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg> Update Location</button>`);
      actions.push(`<button class="action-btn action-reschedule" onclick="rescheduleOrder('${order.id}', '${order.user_id}')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg> Not Delivered / Reschedule</button>`);
      break;
    case 'delivered':
      if (!order.confirmed_at) {
        actions.push(`<span class="waiting-text"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg> Waiting for buyer to confirm receipt...</span>`);
      }
      break;
  }

  if (actions.length === 0) return '';
  return `<div class="order-actions">${actions.join('')}</div>`;
}

// ── Status Update ───────────────────────────────────────────────────────────
async function updateOrderStatusAdmin(orderId, newStatus, userId) {
  const statusInfo = ORDER_STATUSES[newStatus];
  if (!confirm(`Update order status to "${statusInfo?.label || newStatus}"?`)) return;

  try {
    const updates = { status: newStatus };
    if (newStatus === 'delivered') updates.delivered_at = new Date().toISOString();

    const { error } = await sb.from('orders').update(updates).eq('id', orderId);
    if (error) throw error;

    // Insert status history
    await sb.from('order_status_history').insert({
      order_id: orderId, status: newStatus, updated_by: 'admin',
    });

    // Send notification to buyer
    const notifMessages = {
      packed: { title: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><line x1="16.5" y1="9.4" x2="7.5" y2="4.21"></line><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg> Order Packed', message: 'Your order has been packed and is being prepared for delivery.' },
      out_for_delivery: { title: '🚚 Out for Delivery', message: 'Your order is out for delivery! Please prepare to receive it.' },
      delivered: { title: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg> Order Delivered', message: 'Your order has been marked as delivered. Please confirm if you have received your order.' },
    };

    const notif = notifMessages[newStatus];
    if (notif && userId) {
      await sb.from('notifications').insert({
        user_id: userId, type: 'order', title: notif.title, message: notif.message,
        metadata: { order_id: orderId, status: newStatus },
      });
    }

    alert(`<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg> Order updated to: ${statusInfo?.label || newStatus}`);
    loadOrders();
  } catch (err) {
    alert(`<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg> Error: ${err.message}`);
  }
}

// ── Reschedule Order ────────────────────────────────────────────────────────
async function rescheduleOrder(orderId, userId) {
  const dateStr = prompt('Enter new delivery date (YYYY-MM-DD):');
  if (!dateStr) return;

  const newDate = new Date(dateStr);
  if (isNaN(newDate.getTime())) {
    alert('Invalid date format. Please use YYYY-MM-DD.');
    return;
  }

  try {
    const { data: order } = await sb.from('orders').select('reschedule_count').eq('id', orderId).single();
    const attempt = (order?.reschedule_count || 0) + 1;

    const { error } = await sb.from('orders').update({
      status: 'placed',
      rescheduled_date: dateStr,
      reschedule_count: attempt,
      delivered_at: null,
    }).eq('id', orderId);
    if (error) throw error;

    await sb.from('order_status_history').insert({
      order_id: orderId, status: 'rescheduled',
      notes: `Not delivered. Rescheduled for attempt #${attempt} on ${dateStr}`,
      updated_by: 'admin',
    });

    if (userId) {
      const formattedDate = newDate.toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' });
      await sb.from('notifications').insert({
        user_id: userId, type: 'order',
        title: '📅 Delivery Rescheduled',
        message: `Your order was not delivered and has been rescheduled for ${formattedDate} (Attempt #${attempt}).`,
        metadata: { order_id: orderId, rescheduled_date: dateStr },
      });
    }

    alert('<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg> Order rescheduled successfully');
    loadOrders();
  } catch (err) {
    alert(`<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg> Error: ${err.message}`);
  }
}

// ── Update Delivery Location ────────────────────────────────────────────────
async function updateDeliveryLocation(orderId) {
  // Try to get admin's current GPS
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { error } = await sb.from('orders').update({
            current_delivery_lat: position.coords.latitude,
            current_delivery_lng: position.coords.longitude,
          }).eq('id', orderId);
          if (error) throw error;

          // Get order user_id for notification
          const { data: order } = await sb.from('orders').select('user_id').eq('id', orderId).single();
          if (order?.user_id) {
            await sb.from('notifications').insert({
              user_id: order.user_id, type: 'order',
              title: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg> Delivery Location Updated',
              message: 'Your delivery person has updated their current location.',
              metadata: { order_id: orderId, lat: position.coords.latitude, lng: position.coords.longitude },
            });
          }

          alert('<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg> Delivery location updated');
          loadOrders();
        } catch (err) {
          alert(`<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg> Error: ${err.message}`);
        }
      },
      () => { alert('Could not get GPS location. Please enable location services.'); },
      { enableHighAccuracy: true }
    );
  } else {
    alert('GPS not supported in this browser.');
  }
}

// ── View Order on Map ───────────────────────────────────────────────────────
function viewOrderOnMap(orderId, lat, lng, name) {
  const modal = document.createElement('div');
  modal.className = 'map-modal-overlay';
  modal.innerHTML = `
    <div class="map-modal">
      <div class="map-modal-header">
        <h3><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg> Delivery Location — ${name || 'Buyer'}</h3>
        <button class="map-modal-close" onclick="this.closest('.map-modal-overlay').remove()">✕</button>
      </div>
      <div class="map-modal-body">
        <iframe
          width="100%" height="400" frameborder="0" style="border:0; border-radius:8px;"
          src="https://www.google.com/maps/embed/v1/place?key=${GOOGLE_MAPS_KEY}&q=${lat},${lng}&zoom=16"
          allowfullscreen>
        </iframe>
        <div class="map-modal-actions">
          <a href="https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}" target="_blank" class="map-directions-btn">
            🧭 Get Directions
          </a>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
}

// Make functions globally accessible
window.switchOrderSubtab = switchOrderSubtab;
window.updateOrderStatusAdmin = updateOrderStatusAdmin;
window.rescheduleOrder = rescheduleOrder;
window.updateDeliveryLocation = updateDeliveryLocation;
window.viewOrderOnMap = viewOrderOnMap;
window.initOrdersTab = initOrdersTab;
