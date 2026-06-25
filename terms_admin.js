// ══════════════════════════════════════════════════════════════════════════════
// TERMS & AGREEMENTS ADMIN TAB
// ══════════════════════════════════════════════════════════════════════════════

function initTermsAdminTab(supabase) {
  return {
    label: 'Terms & Agreements',
    icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect></svg>',
    render: async (container) => {
      container.innerHTML = '<div class="tab-loading">Loading Terms & Agreements...</div>';

      const [
        { data: agreements },
        { data: usersWithTerms },
        { data: usersWithoutTerms },
      ] = await Promise.all([
        supabase.from('terms_agreements').select('*, users(full_name, email)').order('agreed_at', { ascending: false }).limit(100),
        supabase.from('users').select('id', { count: 'exact', head: true }).eq('terms_agreed', true),
        supabase.from('users').select('id', { count: 'exact', head: true }).or('terms_agreed.is.null,terms_agreed.eq.false'),
      ]);

      const agreementList = agreements || [];
      const acceptedCount = usersWithTerms?.length ?? 0;
      const pendingCount = usersWithoutTerms?.length ?? 0;

      container.innerHTML = `
        <div class="terms-admin">
          <h2 class="section-title"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect></svg> Terms & Agreements</h2>

          <!-- Stats -->
          <div class="stats-grid">
            <div class="stat-card">
              <div class="stat-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg></div>
              <div class="stat-value">${acceptedCount}</div>
              <div class="stat-label">Users Accepted</div>
            </div>
            <div class="stat-card">
              <div class="stat-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg></div>
              <div class="stat-value">${pendingCount}</div>
              <div class="stat-label">Users Pending</div>
            </div>
            <div class="stat-card">
              <div class="stat-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg></div>
              <div class="stat-value">v1.0</div>
              <div class="stat-label">Current Version</div>
            </div>
          </div>

          <!-- Agreements List -->
          <div class="admin-card">
            <h3><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg> Recent Agreements (${agreementList.length})</h3>
            ${agreementList.length === 0 ? '<p class="empty-text">No agreements recorded yet.</p>' : `
              <table class="admin-table">
                <thead><tr><th>User</th><th>Email</th><th>Version</th><th>Agreed At</th></tr></thead>
                <tbody>
                  ${agreementList.map(a => `
                    <tr>
                      <td>${a.users?.full_name || 'Unknown'}</td>
                      <td>${a.users?.email || 'N/A'}</td>
                      <td><span class="badge badge-blue">v${a.terms_version}</span></td>
                      <td>${new Date(a.agreed_at).toLocaleString('en-PH')}</td>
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
