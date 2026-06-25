// ══════════════════════════════════════════════════════════════════════════════
// SHARE & EARN ADMIN TAB
// ══════════════════════════════════════════════════════════════════════════════

function initShareEarnTab(supabase) {
  return {
    label: 'Share & Earn',
    icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><polyline points="16 11 18 13 22 9"></polyline></svg>',
    render: async (container) => {
      container.innerHTML = '<div class="tab-loading">Loading Share & Earn...</div>';

      // Fetch data
      const [
        { data: categories },
        { data: commissions },
        { data: shares },
        { data: products },
      ] = await Promise.all([
        supabase.from('share_earn_categories').select('*').order('sort_order'),
        supabase.from('affiliate_commissions').select('*, products(name, is_active), users:affiliate_user_id(full_name, email)').order('created_at', { ascending: false }).limit(100),
        supabase.from('affiliate_shares').select('*, products(name, is_active), users:affiliate_user_id(full_name)').order('created_at', { ascending: false }).limit(100),
        supabase.from('products').select('id, name, source, share_earn_eligible, share_earn_commission, share_earn_category_id, catalog_surface, is_active').eq('catalog_surface', 'share_earn').eq('source', 'partner').neq('is_active', false),
      ]);

      const mainCats = (categories || []).filter(c => !c.parent_id);
      const commissionList = commissions || [];
      const sharesList = shares || [];
      const eligibleProducts = products || [];

      // Detect orphaned products (exist in products table but no linked partner_products entry)
      const { data: partnerProducts } = await supabase.from('partner_products').select('published_product_id').not('published_product_id', 'is', null);
      const linkedIds = new Set((partnerProducts || []).map(pp => pp.published_product_id));
      const orphanedProducts = eligibleProducts.filter(p => !linkedIds.has(p.id));
      const activeProducts = eligibleProducts.filter(p => linkedIds.has(p.id));

      // Detect orphaned share links (products are deleted or inactive)
      const orphanedShares = sharesList.filter(s => !s.products || s.products.is_active === false);
      const validSharesList = sharesList.filter(s => s.products && s.products.is_active !== false);

      // Stats
      const totalCommissions = commissionList.reduce((sum, c) => sum + Number(c.commission_amount || 0), 0);
      const pendingCommissions = commissionList.filter(c => c.status === 'pending');
      const totalClicks = validSharesList.reduce((sum, s) => sum + (s.clicks || 0), 0);

      container.innerHTML = `
        <div class="se-admin">
          <h2 class="section-title"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><polyline points="16 11 18 13 22 9"></polyline></svg> Share & Earn Management</h2>

          <!-- Stats Cards -->
          <div class="stats-grid">
            <div class="stat-card">
              <div class="stat-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path><line x1="3" y1="6" x2="21" y2="6"></line><path d="M16 10a4 4 0 0 1-8 0"></path></svg></div>
              <div class="stat-value">${activeProducts.length}</div>
              <div class="stat-label">Eligible Products</div>
            </div>
            <div class="stat-card">
              <div class="stat-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg></div>
              <div class="stat-value">${validSharesList.length}</div>
              <div class="stat-label">Share Links</div>
            </div>
            <div class="stat-card">
              <div class="stat-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M15.536 8.464a5 5 0 0 1 0 7.072l-5.657 5.657a5 5 0 0 1-7.071-7.071l5.657-5.657a5 5 0 0 1 7.071 0z"></path><line x1="14" y1="10" x2="21" y2="3"></line></svg></div>
              <div class="stat-value">${totalClicks.toLocaleString()}</div>
              <div class="stat-label">Total Clicks</div>
            </div>
            <div class="stat-card">
              <div class="stat-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg></div>
              <div class="stat-value">₱${totalCommissions.toLocaleString('en-PH', { minimumFractionDigits: 2 })}</div>
              <div class="stat-label">Total Commissions</div>
            </div>
          </div>

          ${orphanedProducts.length > 0 || orphanedShares.length > 0 ? `
          <div class="admin-card" style="border-left:3px solid #EF4444;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <div>
                <h3 style="color:#EF4444;margin:0 0 4px;"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg> Orphaned Data Found</h3>
                <p class="empty-text" style="margin:0;">
                  ${orphanedProducts.length > 0 ? `${orphanedProducts.length} product(s) missing partner records. ` : ''}
                  ${orphanedShares.length > 0 ? `${orphanedShares.length} share link(s) for deleted/inactive products.` : ''}
                </p>
              </div>
              <button class="btn-sm btn-red" onclick="window._seCleanOrphans()" style="white-space:nowrap;padding:8px 16px;font-size:13px;"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg> Clean Up Invalid Data</button>
            </div>
          </div>
          ` : ''}

          <!-- Categories -->
          <div class="admin-card">
            <h3><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect></svg> Share & Earn Categories</h3>
            <table class="admin-table">
              <thead><tr><th>Icon</th><th>Name</th><th>Type</th><th>Status</th></tr></thead>
              <tbody>
                ${(categories || []).map(c => `
                  <tr>
                    <td>${c.icon || ''}</td>
                    <td>${c.name}</td>
                    <td>${c.parent_id ? 'Subcategory' : '<strong>Main Category</strong>'}</td>
                    <td><span class="badge ${c.is_active ? 'badge-green' : 'badge-gray'}">${c.is_active ? 'Active' : 'Inactive'}</span></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>

          <!-- Pending Commissions -->
          <div class="admin-card">
            <h3><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg> Pending Commissions (${pendingCommissions.length})</h3>
            ${pendingCommissions.length === 0 ? '<p class="empty-text">No pending commissions.</p>' : `
              <table class="admin-table">
                <thead><tr><th>Affiliate</th><th>Product</th><th>Amount</th><th>Date</th><th>Actions</th></tr></thead>
                <tbody>
                  ${pendingCommissions.map(c => `
                    <tr>
                      <td>${c.users?.full_name || c.users?.email || 'Unknown'}</td>
                      <td>${c.products?.name || 'N/A'}</td>
                      <td class="amount">₱${Number(c.commission_amount).toFixed(2)}</td>
                      <td>${new Date(c.created_at).toLocaleDateString('en-PH')}</td>
                      <td>
                        <button class="btn-sm btn-green" onclick="window._seApproveCommission('${c.id}')">Approve</button>
                        <button class="btn-sm btn-red" onclick="window._seRejectCommission('${c.id}')">Reject</button>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            `}
          </div>

          <!-- All Commissions -->
          <div class="admin-card">
            <h3><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg> All Commissions (${commissionList.length})</h3>
            ${commissionList.length === 0 ? '<p class="empty-text">No commissions yet.</p>' : `
              <table class="admin-table">
                <thead><tr><th>Affiliate</th><th>Product</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead>
                <tbody>
                  ${commissionList.slice(0, 50).map(c => `
                    <tr>
                      <td>${c.users?.full_name || 'Unknown'}</td>
                      <td>${c.products?.name || 'N/A'}</td>
                      <td class="amount">₱${Number(c.commission_amount).toFixed(2)}</td>
                      <td><span class="badge badge-${c.status === 'released' ? 'green' : c.status === 'pending' ? 'yellow' : c.status === 'rejected' ? 'red' : 'blue'}">${c.status}</span></td>
                      <td>${new Date(c.created_at).toLocaleDateString('en-PH')}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            `}
          </div>

          <!-- Share Links -->
          <div class="admin-card">
            <h3><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg> Recent Share Links</h3>
            ${validSharesList.length === 0 ? '<p class="empty-text">No share links yet.</p>' : `
              <table class="admin-table">
                <thead><tr><th>Affiliate</th><th>Product</th><th>Code</th><th>Clicks</th><th>Created</th></tr></thead>
                <tbody>
                  ${validSharesList.slice(0, 30).map(s => `
                    <tr>
                      <td>${s.users?.full_name || 'Unknown'}</td>
                      <td>${s.products?.name || 'N/A'}</td>
                      <td><code>${s.share_code}</code></td>
                      <td>${s.clicks || 0}</td>
                      <td>${new Date(s.created_at).toLocaleDateString('en-PH')}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            `}
          </div>
        </div>
      `;

      // Commission action handlers
      window._seApproveCommission = async (id) => {
        if (!confirm('Approve this commission?')) return;
        await supabase.from('affiliate_commissions').update({ status: 'approved' }).eq('id', id);
        if (window.renderTab) window.renderTab();
        alert('Commission approved!');
      };
      window._seRejectCommission = async (id) => {
        if (!confirm('Reject this commission?')) return;
        await supabase.from('affiliate_commissions').update({ status: 'rejected' }).eq('id', id);
        if (window.renderTab) window.renderTab();
        alert('Commission rejected.');
      };

      // Orphan cleanup handler
      window._seCleanOrphans = async () => {
        if (!confirm('Delete invalid/orphaned data? This cannot be undone.')) return;
        try {
          // Clean orphaned products
          for (const p of orphanedProducts) {
            await supabase.from('affiliate_shares').delete().eq('product_id', p.id);
            await supabase.from('affiliate_commissions').delete().eq('product_id', p.id);
            const { error } = await supabase.from('products').delete().eq('id', p.id);
            if (error) await supabase.from('products').update({ is_active: false }).eq('id', p.id);
          }
          // Clean orphaned shares
          for (const s of orphanedShares) {
            await supabase.from('affiliate_shares').delete().eq('id', s.id);
          }
          alert('<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg> Invalid data cleaned up successfully!');
          if (window.renderTab) window.renderTab();
        } catch (e) {
          alert('Failed to clean up: ' + (e.message || e));
        }
      };
    }
  };
}
