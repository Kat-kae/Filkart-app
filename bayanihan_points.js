// ══════════════════════════════════════════════════════════════════════════════
// BAYANIHAN POINTS ADMIN TAB
// ══════════════════════════════════════════════════════════════════════════════

function initBayanihanPointsTab(supabase) {
  return {
    label: 'Bayanihan Points',
    icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>',
    render: async (container) => {
      container.innerHTML = '<div class="tab-loading">Loading Bayanihan Points...</div>';

      const [
        { data: pointsLog },
        { data: wallets },
      ] = await Promise.all([
        supabase.from('bayanihan_points_log').select('*, buyer:buyer_user_id(full_name), recipient:recipient_user_id(full_name)').order('created_at', { ascending: false }).limit(200),
        supabase.from('wallets').select('user_id, unilevel_cash, unilevel_credits, filkart_credits, users(full_name)').order('unilevel_cash', { ascending: false }).limit(50),
      ]);

      const logs = pointsLog || [];
      const walletList = wallets || [];

      // Stats
      const totalPointsGenerated = logs.filter(l => l.upline_level === 0).reduce((sum, l) => sum + (l.points || 0), 0);
      const totalPointsDistributed = logs.filter(l => l.upline_level > 0).reduce((sum, l) => sum + (l.points || 0), 0);
      const uniqueBuyers = new Set(logs.map(l => l.buyer_user_id)).size;
      const uniqueRecipients = new Set(logs.filter(l => l.upline_level > 0).map(l => l.recipient_user_id)).size;

      container.innerHTML = `
        <div class="bp-admin">
          <h2 class="section-title"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg> Bayanihan Points Management</h2>

          <!-- Stats -->
          <div class="stats-grid">
            <div class="stat-card">
              <div class="stat-icon">🎉</div>
              <div class="stat-value">${totalPointsGenerated.toLocaleString()}</div>
              <div class="stat-label">Points Generated</div>
            </div>
            <div class="stat-card">
              <div class="stat-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg></div>
              <div class="stat-value">${totalPointsDistributed.toLocaleString()}</div>
              <div class="stat-label">Points Distributed (Upline)</div>
            </div>
            <div class="stat-card">
              <div class="stat-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><circle cx="9" cy="21" r="1"></circle><circle cx="20" cy="21" r="1"></circle><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path></svg></div>
              <div class="stat-value">${uniqueBuyers}</div>
              <div class="stat-label">Unique Buyers</div>
            </div>
            <div class="stat-card">
              <div class="stat-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg></div>
              <div class="stat-value">${uniqueRecipients}</div>
              <div class="stat-label">Upline Recipients</div>
            </div>
          </div>

          <!-- Points Formula -->
          <div class="admin-card info-card">
            <h3>📐 Points Formula</h3>
            <div class="formula-grid">
              <div class="formula-item"><strong>₱1,000</strong> = <strong>5 Points</strong></div>
              <div class="formula-item">Distribution: <strong>5 upline levels</strong></div>
              <div class="formula-item">Split: <strong>50% Cash / 50% FilKart Credits</strong></div>
              <div class="formula-item">Direct Limit: <strong>10 per user (Power of 10)</strong></div>
            </div>
          </div>

          <!-- Top Wallets -->
          <div class="admin-card">
            <h3><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg> Top Bayanihan Points Wallets</h3>
            <table class="admin-table">
              <thead><tr><th>Member</th><th>Cash</th><th>Credits</th><th>FK Credits</th><th>Total</th></tr></thead>
              <tbody>
                ${walletList.slice(0, 20).map(w => {
                  const cash = Number(w.unilevel_cash || 0);
                  const credits = Number(w.unilevel_credits || 0);
                  const fk = Number(w.filkart_credits || 0);
                  return `
                    <tr>
                      <td>${w.users?.full_name || 'Unknown'}</td>
                      <td class="amount">₱${cash.toFixed(2)}</td>
                      <td class="amount">₱${credits.toFixed(2)}</td>
                      <td class="amount">₱${fk.toFixed(2)}</td>
                      <td class="amount"><strong>₱${(cash + credits + fk).toFixed(2)}</strong></td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>

          <!-- Points Log -->
          <div class="admin-card">
            <h3><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg> Recent Points Activity (${logs.length})</h3>
            ${logs.length === 0 ? '<p class="empty-text">No points activity yet.</p>' : `
              <table class="admin-table">
                <thead><tr><th>Buyer</th><th>Recipient</th><th>Points</th><th>Level</th><th>Qualified Amt</th><th>Status</th><th>Date</th></tr></thead>
                <tbody>
                  ${logs.slice(0, 100).map(l => `
                    <tr>
                      <td>${l.buyer?.full_name || 'Unknown'}</td>
                      <td>${l.recipient?.full_name || 'Unknown'}</td>
                      <td><strong>${l.points}</strong></td>
                      <td>${l.upline_level === 0 ? '<span class="badge badge-green">Buyer</span>' : `L${l.upline_level}`}</td>
                      <td class="amount">${l.qualified_amount ? '₱' + Number(l.qualified_amount).toFixed(2) : '-'}</td>
                      <td><span class="badge badge-${l.status === 'credited' ? 'green' : 'yellow'}">${l.status}</span></td>
                      <td>${new Date(l.created_at).toLocaleDateString('en-PH')}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            `}
          </div>
        </div>
      `;
    }
  };
}
