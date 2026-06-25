// ── FilKart Admin Dashboard — Main ───────────────────────────────────────────
const SUPABASE_URL = 'https://hktiibwedhlcvcknmwmq.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhrdGlpYndlZGhsY3Zja25td21xIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY3ODIxNjgsImV4cCI6MjA5MjM1ODE2OH0.dr_aZfnsAH2fgsmJdLW7CWSTuAqRFDtxNtH1Ud6Gg3o';
const ADMIN_PW_HASH = '39c1557f91547ba461c16490751a7b1fb564888207649cd80a918c30299e09c8';
const CREATIVE_PW_HASH = '78c661d23b8618bbd80b5dec5667a4720244d46581140627058566d5cb80bd6b';

const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
let currentTab = 'admin';
let allProducts = [];
let creativeUnlocked = false;
let realtimeChannel = null;
let productsChannel = null;
let refreshTimer = null;
let autoRefreshInterval = null;
let autoRefreshBusy = false;

function isProductModalOpen() {
  const modal = document.getElementById('productModal');
  return !!modal && !modal.classList.contains('hidden');
}

// Debounced reload — avoids rapid re-renders when multiple changes happen at once
function scheduleRefresh() {
  if (refreshTimer) clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    const statefulTabs = ['orders', 'shareEarn', 'bayanihanPoints', 'termsAdmin', 'latestUpdates'];
    const shouldRender = !statefulTabs.includes(currentTab) && !isProductModalOpen();
    if (currentTab === 'orders' && typeof loadOrders === 'function') {
      loadOrders();
    } else {
      loadProducts({ render: shouldRender });
    }
  }, 1500);
}

// Category trees loaded from Supabase via categories_api.js (run migration 028 first)

// ── Helpers ───────────────────────────────────────────────────────────────────
function closeModal(){document.getElementById('productModal').classList.add('hidden')}
function parseJSON(v){if(!v)return[];try{return typeof v==='string'?JSON.parse(v):v}catch{return[]}}
function esc(s){const d=document.createElement('div');d.textContent=s||'';return d.innerHTML}
function toast(msg, type){const t=document.createElement('div');t.className='toast'+(type==='error'?' toast-error':type==='warn'?' toast-warn':'');t.textContent=msg;document.body.appendChild(t);setTimeout(()=>t.remove(),3500)}
async function sha256(msg){const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(msg));return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,'0')).join('')}

// ── Theme Toggle ────────────────────────────────────────────────────────────
function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('filkart_admin_theme', next);
  updateThemeIcons(next);
}
function updateThemeIcons(theme) {
  const sun = document.getElementById('themeIconSun');
  const moon = document.getElementById('themeIconMoon');
  if (sun && moon) {
    sun.style.display = theme === 'dark' ? 'block' : 'none';
    moon.style.display = theme === 'dark' ? 'none' : 'block';
  }
}
function restoreTheme() {
  const saved = localStorage.getItem('filkart_admin_theme') || 'dark';
  document.documentElement.setAttribute('data-theme', saved);
  updateThemeIcons(saved);
}

// ── Login ────────────────────────────────────────────────────────────────────
async function handleLogin() {
  const inputPw = document.getElementById('passwordInput').value || '';
  if (!inputPw) {
    document.getElementById('loginError').textContent = 'Please enter a password.';
    return;
  }
  
  document.getElementById('loginError').textContent = 'Authenticating...';
  
  // Real Supabase Auth login
  const { data, error } = await sb.auth.signInWithPassword({
    email: 'admin@filkart.ph',
    password: inputPw
  });

  if (error) {
    console.error('Login error:', error.message);
    document.getElementById('loginError').textContent = 'Invalid password. Please try again.';
  } else {
    // Auth successful — session token is now automatically attached to all sb requests
    localStorage.setItem('filkart_admin_logged_in', 'true');
    localStorage.setItem('filkart_admin_tab', currentTab);
    document.getElementById('loginError').textContent = '';
    document.getElementById('loginPage').classList.add('hidden');
    document.getElementById('dashboard').classList.remove('hidden');
    loadCategoryTrees().then(() => loadProducts());
  }
}

// ── Auto-login on page load (survives refresh) ──────────────────────────────
document.addEventListener('DOMContentLoaded', function() {
  restoreTheme();
  if(localStorage.getItem('filkart_admin_logged_in')==='true'){
    document.getElementById('loginPage').classList.add('hidden');
    document.getElementById('dashboard').classList.remove('hidden');
    
    // Restore saved tab
    const savedTab = localStorage.getItem('filkart_admin_tab') || 'admin';
    currentTab = savedTab;

    // Restore Creative Studio access if it was unlocked in this session
    if(sessionStorage.getItem('filkart_creative_unlocked')==='true'){
      creativeUnlocked = true;
    }

    loadCategoryTrees().then(() => loadProducts());

    // Restore tab highlight after a tick (DOM needs to be ready)
    setTimeout(() => {
      document.querySelectorAll('.nav-btn').forEach(b=>b.classList.toggle('active',b.dataset.tab===savedTab));
      const titles={admin:'Admin Review',creative:'Creative Studio',published:'Published Products',support:'Customer Support',members:'Members',orders:'Orders Management',latestUpdates:'Latest Updates'};
      document.getElementById('pageTitle').textContent=titles[savedTab]||'';
    }, 50);
  }

  // Attach keyboard listeners
  document.getElementById('passwordInput')?.addEventListener('keydown',e=>{if(e.key==='Enter')handleLogin()});
  document.getElementById('creativePasswordInput')?.addEventListener('keydown',e=>{if(e.key==='Enter')verifyCreativePassword()});
});

async function handleLogout(){
  await sb.auth.signOut();
  localStorage.removeItem('filkart_admin_logged_in');
  localStorage.removeItem('filkart_admin_tab');
  sessionStorage.removeItem('filkart_creative_unlocked');
  if (autoRefreshInterval) {
    clearInterval(autoRefreshInterval);
    autoRefreshInterval = null;
  }
  document.getElementById('dashboard').classList.add('hidden');
  document.getElementById('loginPage').classList.remove('hidden');
  document.getElementById('passwordInput').value='';
  creativeUnlocked=false;
}

// ── Creative Studio Password ─────────────────────────────────────────────────
function closeCreativePassword(){document.getElementById('creativePasswordModal').classList.add('hidden')}
async function verifyCreativePassword(){
  const pw = document.getElementById('creativePasswordInput').value;
  if (!pw) return;

  document.getElementById('creativePasswordError').textContent = 'Authenticating...';

  // Real Supabase Auth login for creative
  const { data, error } = await sb.auth.signInWithPassword({
    email: 'creative@filkart.ph',
    password: pw
  });

  if (error) {
    console.error('Creative login error:', error.message);
    document.getElementById('creativePasswordError').textContent = 'Incorrect password. Please try again.';
  } else {
    creativeUnlocked=true;
    sessionStorage.setItem('filkart_creative_unlocked','true');
    closeCreativePassword();
    document.getElementById('creativePasswordInput').value='';
    document.getElementById('creativePasswordError').textContent='';
    switchTabDirect('creative');
  }
}

// ── Data Loading ─────────────────────────────────────────────────────────────
async function loadProducts(options = {}){
  const render = options.render !== false;
  const {data}=await sb.from('partner_products').select('*, users!partner_products_user_id_fkey(full_name, email)').order('created_at',{ascending:false});
  allProducts=data||[];

  // Fallback: if users join returned null, fetch names separately
  const unknowns = allProducts.filter(p => !p.users?.full_name && p.user_id);
  if (unknowns.length) {
    const userIds = [...new Set(unknowns.map(p => p.user_id))];
    const {data: usersData} = await sb.from('users').select('id, full_name, email').in('id', userIds);
    if (usersData) {
      const userMap = Object.fromEntries(usersData.map(u => [u.id, u]));
      allProducts.forEach(p => {
        if (!p.users?.full_name && userMap[p.user_id]) {
          p.users = userMap[p.user_id];
        }
      });
    }
  }

  if (render) renderTab();
  setupRealtimeSubscriptions();
  setupAutoRefreshFallback();
}

// ── Real-time Auto-Refresh ───────────────────────────────────────────────────
function setupRealtimeSubscriptions() {
  if (realtimeChannel) return;

  // Subscribe to all relevant tables for admin dashboard
  const tables = ['partner_products', 'products', 'support_tickets', 'support_messages', 'users', 'wallets', 'affiliate_commissions', 'latest_updates'];
  
  let channel = sb.channel('admin-global');
  tables.forEach(t => {
    channel = channel.on('postgres_changes', { event: '*', schema: 'public', table: t }, () => scheduleRefresh());
  });
  
  realtimeChannel = channel.subscribe();
  console.log('<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg> Real-time subscriptions active — dashboard will auto-refresh');
}

function setupAutoRefreshFallback() {
  if (autoRefreshInterval) return;
  autoRefreshInterval = setInterval(async () => {
    if (autoRefreshBusy) return;
    if (document.hidden) return;
    if (localStorage.getItem('filkart_admin_logged_in') !== 'true') return;

    autoRefreshBusy = true;
    try {
      if (currentTab === 'orders' && typeof loadOrders === 'function') {
        await loadOrders();
      } else {
        const statefulTabs = ['orders', 'shareEarn', 'bayanihanPoints', 'termsAdmin', 'latestUpdates'];
        const shouldRender = !statefulTabs.includes(currentTab) && !isProductModalOpen();
        await loadProducts({ render: shouldRender });
      }
    } catch (e) {
      console.warn('Auto-refresh fallback error:', e?.message || e);
    } finally {
      autoRefreshBusy = false;
    }
  }, 30000);
}

// ── Tab Switching ────────────────────────────────────────────────────────────
function switchTab(tab){
  if(tab==='creative'&&!creativeUnlocked){
    document.getElementById('creativePasswordModal').classList.remove('hidden');
    document.getElementById('creativePasswordInput').focus();
    return;
  }
  switchTabDirect(tab);
}
function switchTabDirect(tab){
  currentTab=tab;
  localStorage.setItem('filkart_admin_tab', tab);
  document.querySelectorAll('.nav-btn').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));
  const titles={admin:'Admin Review',creative:'Creative Studio',published:'Published Products',support:'Customer Support',members:'Members',orders:'Orders Management',shareEarn:'Share & Earn',bayanihanPoints:'Bayanihan Points',termsAdmin:'Terms & Agreements',latestUpdates:'Latest Updates'};
  document.getElementById('pageTitle').textContent=titles[tab]||'';
  renderTab();
}

function renderTab(){
  const area=document.getElementById('contentArea');
  const pending=allProducts.filter(p=>p.status==='pending').length;
  document.getElementById('pendingCount').textContent=pending;

  if(currentTab==='admin'){renderAdminTab(area)}
  else if(currentTab==='creative'){renderCreativeTab(area)}
  else if(currentTab==='support'){renderSupportTab(area)}
  else if(currentTab==='members'){renderMembersTab(area)}
  else if(currentTab==='orders'){area.innerHTML='<div id="orders-content"></div>';initOrdersTab()}
  else if(currentTab==='shareEarn'){area.innerHTML='';const t=initShareEarnTab(sb);t.render(area)}
  else if(currentTab==='bayanihanPoints'){area.innerHTML='';const t=initBayanihanPointsTab(sb);t.render(area)}
  else if(currentTab==='termsAdmin'){area.innerHTML='';const t=initTermsAdminTab(sb);t.render(area)}
  else if(currentTab==='latestUpdates'){area.innerHTML='';const t=initLatestUpdatesTab(sb);t.render(area)}
  else{renderPublishedTab(area)}
}
