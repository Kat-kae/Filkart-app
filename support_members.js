// ── support_members.js — Support + Members admin tabs ────────────────────────
let supportFilter = 'all', supportSearch = '';
let membersTab = 'all', membersSearch = '';

function supportMessageBlockHtml(m) {
  const isAdmin = m.sender_type === 'admin';
  const who = isAdmin ? 'Admin' : 'User';
  const align = isAdmin ? 'right' : 'left';
  const bg = isAdmin ? 'var(--green-bg)' : 'var(--card2)';
  return `<div style="margin-bottom:12px;text-align:${align}">
    <div style="display:inline-block;max-width:80%;padding:10px 14px;border-radius:12px;background:${bg};font-size:13px">${esc(m.message || '')}</div>
    <div style="font-size:10px;color:var(--muted);margin-top:2px">${who} · ${new Date(m.created_at).toLocaleTimeString()}</div>
  </div>`;
}

async function refreshSupportMessages(ticketId) {
  const chatEl = document.getElementById('chatMessages');
  if (!chatEl || !ticketId) return;
  const { data: messages } = await sb
    .from('support_messages')
    .select('*')
    .eq('ticket_id', ticketId)
    .order('created_at', { ascending: true });
  const nextHtml = (messages || []).map(supportMessageBlockHtml).join('');
  if (chatEl.innerHTML !== nextHtml) {
    chatEl.innerHTML = nextHtml;
    chatEl.scrollTop = chatEl.scrollHeight;
  }
}

// ── SUPPORT TAB ──────────────────────────────────────────────────────────────
async function renderSupportTab(area) {
  area.innerHTML = '<div class="loading-spinner">Loading tickets...</div>';
  const { data: tickets } = await sb.from('support_tickets').select('*, support_messages(*)').order('created_at', { ascending: false });
  // Fetch user details separately since the FK join may not work with anon key
  const userIds = [...new Set((tickets||[]).map(t => t.user_id))];
  let usersMap = {};
  if (userIds.length) {
    const { data: usersData } = await sb.from('users').select('id, full_name, email, mobile_number').in('id', userIds);
    (usersData||[]).forEach(u => { usersMap[u.id] = u; });
  }
  const ticketsWithUsers = (tickets||[]).map(t => ({ ...t, user: usersMap[t.user_id] || {} }));
  const list = ticketsWithUsers.filter(t => {
    if (supportFilter !== 'all' && t.status !== supportFilter) return false;
    if (supportSearch && !t.user?.full_name?.toLowerCase().includes(supportSearch.toLowerCase()) && !t.category?.toLowerCase().includes(supportSearch.toLowerCase())) return false;
    return true;
  });
  const statusCounts = { new: 0, open: 0, replied: 0, resolved: 0, closed: 0 };
  (tickets || []).forEach(t => { if (statusCounts[t.status] !== undefined) statusCounts[t.status]++; });

  area.innerHTML = `
    <div style="display:flex;gap:8px;margin-bottom:16px;flex-wrap:wrap">
      ${['all','new','open','replied','resolved','closed'].map(s => `<button class="cs-tab ${supportFilter===s?'active':''}" onclick="supportFilter='${s}';renderTab()">${s==='all'?'All':s.charAt(0).toUpperCase()+s.slice(1)} ${s!=='all'?'('+((statusCounts[s])||0)+')':''}</button>`).join('')}
    </div>
    <div style="display:flex;gap:10px;margin-bottom:16px">
      <input style="flex:1;padding:10px 14px;border-radius:10px;background:var(--bg);color:var(--text);border:1px solid var(--border)" placeholder="Search by name or category..." value="${esc(supportSearch)}" oninput="supportSearch=this.value">
    </div>
    ${list.length === 0 ? '<div class="empty-state"><div class="emoji"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg></div><h3>No support tickets</h3></div>' :
    `<table class="preview-table"><thead><tr><th>User</th><th>Category</th><th>Last Message</th><th>Status</th><th>Date</th><th>Actions</th></tr></thead><tbody>
    ${list.map(t => {
      const msgs = t.support_messages || [];
      const last = msgs.length ? msgs[msgs.length - 1] : null;
      const statusColors = { new: 'var(--orange)', open: 'var(--blue)', replied: 'var(--green)', resolved: 'var(--purple)', closed: 'var(--muted)' };
      return `<tr>
        <td><strong>${esc(t.user?.full_name || 'Unknown')}</strong><br><span style="font-size:11px;color:var(--muted)">${esc(t.user?.email || t.user?.mobile_number || '')}</span></td>
        <td>${esc(t.category)}</td>
        <td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${last ? esc(last.message.substring(0, 60)) : '—'}</td>
        <td><span style="color:${statusColors[t.status] || 'var(--muted)'};font-weight:700;text-transform:uppercase;font-size:11px">${t.status}</span></td>
        <td style="font-size:12px">${new Date(t.created_at).toLocaleDateString()}</td>
        <td><button class="btn btn-view" style="padding:6px 12px;font-size:11px" onclick="openTicketModal('${t.id}')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg> View</button></td>
      </tr>`;
    }).join('')}</tbody></table>`}`;
}

async function openTicketModal(ticketId) {
  // Clean up any previous real-time subscription
  if (window._supportChannel) { sb.removeChannel(window._supportChannel); window._supportChannel = null; }
  if (window._supportPoller) { clearInterval(window._supportPoller); window._supportPoller = null; }

  const { data: ticket } = await sb.from('support_tickets').select('*').eq('id', ticketId).single();
  const { data: messages } = await sb.from('support_messages').select('*').eq('ticket_id', ticketId).order('created_at', { ascending: true });
  if (!ticket) return;
  let ticketUser = {};
  if (ticket.user_id) { const { data: u } = await sb.from('users').select('full_name, email, mobile_number').eq('id', ticket.user_id).single(); ticketUser = u || {}; }
  document.getElementById('modalBody').innerHTML = `
    <h2 style="margin-bottom:4px"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg> ${esc(ticket.category)}</h2>
    <p style="color:var(--muted);font-size:12px;margin-bottom:16px">From: <strong>${esc(ticketUser.full_name || 'User')}</strong> · ${esc(ticketUser.email || ticketUser.mobile_number || '')} · ${new Date(ticket.created_at).toLocaleString()}</p>
    <div id="chatMessages" style="max-height:300px;overflow-y:auto;margin-bottom:16px;padding:12px;background:var(--bg);border-radius:12px;border:1px solid var(--border)">
      ${(messages || []).map(m => `<div style="margin-bottom:12px;text-align:${m.sender_type === 'admin' ? 'right' : 'left'}">
        <div style="display:inline-block;max-width:80%;padding:10px 14px;border-radius:12px;background:${m.sender_type === 'admin' ? 'var(--green-bg)' : 'var(--card2)'};font-size:13px">${esc(m.message)}</div>
        <div style="font-size:10px;color:var(--muted);margin-top:2px">${m.sender_type === 'admin' ? 'Admin' : 'User'} · ${new Date(m.created_at).toLocaleTimeString()}</div>
      </div>`).join('')}
    </div>
    <div class="modal-field"><label>Reply</label><textarea id="replyMsg" placeholder="Type your reply..."></textarea></div>
    <div style="display:flex;gap:10px;margin-top:12px;flex-wrap:wrap">
      <button id="sendReplyBtn" class="btn btn-approve" onclick="sendReply('${ticketId}')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg> Send Reply</button>
      <button class="btn btn-done" onclick="updateTicketStatus('${ticketId}','resolved')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg> Resolved</button>
      <button class="btn btn-view" onclick="updateTicketStatus('${ticketId}','closed')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg> Close</button>
      <button class="btn btn-view" onclick="closeSupportModal()">Cancel</button>
    </div>`;
  document.getElementById('productModal').classList.remove('hidden');
  setTimeout(() => { const el = document.getElementById('chatMessages'); if (el) el.scrollTop = el.scrollHeight; }, 100);

  // Subscribe to real-time messages for this ticket
  window._supportChannel = sb.channel('support-chat-' + ticketId)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'support_messages', filter: 'ticket_id=eq.' + ticketId }, () => {
      refreshSupportMessages(ticketId);
    })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'support_tickets', filter: 'id=eq.' + ticketId }, () => {
      renderTab();
    })
    .subscribe();

  // Fallback polling in case websocket delivery is delayed on some clients.
  window._supportPoller = setInterval(() => refreshSupportMessages(ticketId), 3000);
}

function closeSupportModal() {
  if (window._supportChannel) { sb.removeChannel(window._supportChannel); window._supportChannel = null; }
  if (window._supportPoller) { clearInterval(window._supportPoller); window._supportPoller = null; }
  closeModal();
}

async function sendReply(ticketId) {
  const replyEl = document.getElementById('replyMsg');
  const msg = replyEl.value.trim();
  if (!msg) { alert('Type a reply.'); return; }

  const btn = document.getElementById('sendReplyBtn');
  if (btn) { btn.disabled = true; btn.textContent = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg> Sending...'; }

  try {
    const { error } = await sb.from('support_messages').insert({ ticket_id: ticketId, sender_type: 'admin', message: msg });
    if (error) throw error;

    await sb.from('support_tickets').update({ status: 'replied', updated_at: new Date().toISOString() }).eq('id', ticketId);

    // Send notification to user (non-blocking for chat flow)
    const { data: ticket } = await sb.from('support_tickets').select('user_id').eq('id', ticketId).single();
    if (ticket?.user_id) {
      const { error: notifErr } = await sb.from('notifications').insert({ user_id: ticket.user_id, type: 'system', title: 'Support Reply', message: 'FilKart Support replied to your concern.' });
      if (notifErr) console.warn('support reply notification insert failed:', notifErr.message);
    }

    // Add message to chat immediately
    const chatEl = document.getElementById('chatMessages');
    if (chatEl) {
      const newMsg = document.createElement('div');
      newMsg.style.cssText = 'margin-bottom:12px;text-align:right';
      newMsg.innerHTML = `<div style="display:inline-block;max-width:80%;padding:10px 14px;border-radius:12px;background:var(--green-bg);font-size:13px">${esc(msg)}</div>
        <div style="font-size:10px;color:var(--muted);margin-top:2px">Admin · ${new Date().toLocaleTimeString()}</div>`;
      chatEl.appendChild(newMsg);
      chatEl.scrollTop = chatEl.scrollHeight;
    }

    // Clear input and reset button
    replyEl.value = '';
    if (btn) { btn.disabled = false; btn.textContent = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg> Send Reply'; }
    toast('Reply sent!');
  } catch (err) {
    alert('Failed to send: ' + err.message);
    if (btn) { btn.disabled = false; btn.textContent = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg> Send Reply'; }
  }
}

async function updateTicketStatus(ticketId, status) {
  await sb.from('support_tickets').update({ status, updated_at: new Date().toISOString() }).eq('id', ticketId);
  toast(`Ticket ${status}.`); closeSupportModal(); renderTab();
}

// ── MEMBERS TAB ──────────────────────────────────────────────────────────────
async function renderMembersTab(area) {
  area.innerHTML = '<div class="loading-spinner">Loading members...</div>';
  const { data: users } = await sb.from('users').select('*, payments(*)').order('created_at', { ascending: false });
  const all = users || [];
  const now = new Date();
  let filtered = all.filter(u => {
    if (membersTab === 'affiliate' && u.plan_id !== 'affiliate') return false;
    if (membersTab === 'partner' && u.plan_id !== 'partner') return false;
    if (membersTab === 'expired') {
      const exp = u.plan_expires_at ? new Date(u.plan_expires_at) : null;
      if (!exp || exp > now) return false;
    }
    if (membersTab === 'expiring') {
      const exp = u.plan_expires_at ? new Date(u.plan_expires_at) : null;
      if (!exp) return false;
      const daysLeft = (exp - now) / (1000 * 60 * 60 * 24);
      if (daysLeft < 0 || daysLeft > 30) return false;
    }
    if (membersSearch && !u.full_name?.toLowerCase().includes(membersSearch.toLowerCase()) && !u.email?.toLowerCase().includes(membersSearch.toLowerCase())) return false;
    return true;
  });
  const affiliates = all.filter(u => u.plan_id === 'affiliate').length;
  const partners = all.filter(u => u.plan_id === 'partner').length;
  const activePartners = all.filter(u => u.plan_id === 'partner' && u.status === 'Active' && (!u.plan_expires_at || new Date(u.plan_expires_at) > now)).length;

  // Partner access status helper
  function partnerAccessStatus(u) {
    if (u.plan_id !== 'partner') return '';
    const exp = u.plan_expires_at ? new Date(u.plan_expires_at) : null;
    if (u.status !== 'Active') return '<span style="color:var(--orange);font-weight:700;font-size:11px"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg> PENDING</span>';
    if (exp && exp < now) return '<span style="color:var(--red);font-weight:700;font-size:11px"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg> EXPIRED</span>';
    return '<span style="color:var(--green);font-weight:700;font-size:11px"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg> ACTIVE</span>';
  }

  area.innerHTML = `
    <div class="cs-tabs" style="margin-bottom:16px">
      ${['all','affiliate','partner','expiring','expired'].map(t => `<button class="cs-tab ${membersTab===t?'active':''}" onclick="membersTab='${t}';renderTab()">${t==='all'?'All Members':t==='affiliate'?'Affiliate ('+affiliates+')':t==='partner'?'Kart Partner ('+partners+') · '+activePartners+' active':t==='expiring'?'⚠ Expiring Soon':t==='expired'?'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg> Expired':t}</button>`).join('')}
    </div>
    <div style="margin-bottom:16px">
      <input style="width:100%;max-width:400px;padding:10px 14px;border-radius:10px;background:var(--bg);color:var(--text);border:1px solid var(--border)" placeholder="Search by name or email..." value="${esc(membersSearch)}" oninput="membersSearch=this.value">
    </div>
    ${filtered.length === 0 ? '<div class="empty-state"><div class="emoji"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg></div><h3>No members found</h3></div>' :
    `<table class="preview-table"><thead><tr><th>Name</th><th>ID</th><th>Contact</th><th>Plan</th><th>Amount</th><th>Status</th><th>Partner Access</th><th>Joined</th><th>Expires</th><th>Actions</th></tr></thead><tbody>
    ${filtered.map(u => {
      const payment = (u.payments || []).find(p => p.status === 'paid');
      const exp = u.plan_expires_at ? new Date(u.plan_expires_at) : null;
      const isExpired = exp && exp < now;
      const daysLeft = exp ? Math.ceil((exp - now) / (1000 * 60 * 60 * 24)) : null;
      const expLabel = !exp ? '—' : isExpired ? '<span style="color:var(--red)">Expired</span>' : daysLeft <= 30 ? `<span style="color:var(--orange)">${daysLeft}d left</span>` : exp.toLocaleDateString();
      const planColor = u.plan_id === 'partner' ? 'var(--purple)' : 'var(--blue)';
      const planIcon = u.plan_id === 'partner' ? '✦' : '●';
      return `<tr>
        <td><strong>${esc(u.full_name)}</strong></td>
        <td style="font-size:10px;color:var(--muted);font-family:monospace">${(u.id || '').substring(0, 8)}</td>
        <td style="font-size:12px">${esc(u.email || '')}<br>${esc(u.mobile_number || '')}</td>
        <td><span style="color:${planColor};font-weight:700;text-transform:uppercase;font-size:11px">${planIcon} ${u.plan_id || '—'}</span></td>
        <td>₱${Number(u.plan_amount || 0).toLocaleString()}</td>
        <td><span style="color:${u.status==='Active'?'var(--green)':'var(--orange)'};font-weight:700;font-size:11px">${u.status}</span></td>
        <td>${partnerAccessStatus(u)}</td>
        <td style="font-size:12px">${new Date(u.created_at).toLocaleDateString()}</td>
        <td style="font-size:12px">${expLabel}</td>
        <td><button class="btn btn-view" style="padding:6px 10px;font-size:11px" onclick="sendReminder('${u.id}','${esc(u.full_name)}')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg> Remind</button></td>
      </tr>`;
    }).join('')}</tbody></table>`}`;
}

async function sendReminder(userId, name) {
  if (!confirm(`Send renewal reminder to ${name}?`)) return;
  const { error } = await sb.from('notifications').insert({ user_id: userId, type: 'system', title: 'Plan Renewal Reminder', message: 'Your FilKart plan is expiring soon. Please renew your plan to continue enjoying your benefits.' });
  if (error) console.warn('renewal reminder notification insert failed:', error.message);
  toast(`Reminder sent to ${name}!`);
}
