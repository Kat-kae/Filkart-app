// ── admin_tabs.js — Tab rendering for Admin, Creative, Published ─────────────

// Robust JSON parser — handles double-encoded strings like '"[\"url\"]"'
function parseImgUrls(v) {
  if (!v) return [];
  try {
    let parsed = typeof v === 'string' ? JSON.parse(v) : v;
    // Handle double-encoded: if result is a string, parse again
    if (typeof parsed === 'string') parsed = JSON.parse(parsed);
    if (Array.isArray(parsed)) return parsed.filter(u => u && typeof u === 'string');
    return [];
  } catch { return []; }
}

function parseVariantPrices(v) {
  if (!v) return [];
  try {
    let parsed = v;
    if (typeof parsed === 'string') parsed = JSON.parse(parsed);
    if (typeof parsed === 'string') parsed = JSON.parse(parsed);
    return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
  } catch {
    return [];
  }
}

function getVariantPreferredImages(v) {
  const variants = parseVariantPrices(v);
  if (!variants.length) return [];
  const enhanced = variants.map(x => x?.enhanced_image).filter(Boolean);
  if (enhanced.length) return [...new Set(enhanced)];
  const fallback = variants.map(x => x?.image || x?.image_url).filter(Boolean);
  return [...new Set(fallback)];
}

function normalizeVariantsForPublish(v) {
  const variants = parseVariantPrices(v);
  if (!variants.length) return null;
  return variants.map(row => {
    const enhanced = row?.enhanced_image || null;
    const legacy = row?.image || row?.image_url || null;
    const normalized = { ...row };
    if (enhanced) {
      if (!normalized.original_image && legacy && legacy !== enhanced) {
        normalized.original_image = legacy;
      }
      normalized.image = enhanced;
      normalized.image_url = enhanced;
    }
    return normalized;
  });
}

// ── Admin Review filter state ────────────────────────────────────────────────
let adminFilter = 'pending'; // 'pending' | 'creative_done' | 'rejected'

// ── ADMIN TAB ────────────────────────────────────────────────────────────────
function renderAdminTab(area){
  const pending = allProducts.filter(p => p.status === 'pending');
  // Hide previously published partner products that were later removed/unlinked.
  // Those should not reappear as fresh "Ready to Publish" items.
  const isStaleCreativeDone = (p) => p.status === 'creative_done' && !!p.published_at && !p.published_product_id;
  const creativeDone = allProducts.filter(p => p.status === 'creative_done' && !isStaleCreativeDone(p));
  const rejected = allProducts.filter(p => p.status === 'rejected');

  // Determine which items to show based on filter
  let items;
  if (adminFilter === 'pending') items = pending;
  else if (adminFilter === 'creative_done') items = creativeDone;
  else if (adminFilter === 'rejected') items = rejected;
  else items = [...pending, ...creativeDone];

  let html = `
    <div class="pipeline-info">
      <span class="pipeline-step"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect></svg> Pending</span>
      <span class="pipeline-arrow">→</span>
      <span class="pipeline-step"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg> Admin Approve</span>
      <span class="pipeline-arrow">→</span>
      <span class="pipeline-step"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><circle cx="13.5" cy="5.5" r="2.5"></circle><circle cx="20" cy="10.5" r="2.5"></circle><circle cx="19.5" cy="18.5" r="2.5"></circle><path d="M10.8 21.8c-2.3 0-4.3-1.6-4.8-3.8-.5-2.2 1.2-4.1 3-4.1.7 0 1.4.3 1.9.8.5.5.8 1.2.8 1.9 0 2.8 2.2 5.2 5.2 5.2 0 2.2-1.9 4-4.2 4z"></path><path d="M3.5 13.5c-.8 0-1.5-.7-1.5-1.5 0-.8.7-1.5 1.5-1.5s1.5.7 1.5 1.5c0 .8-.7 1.5-1.5 1.5z"></path></svg> Creative Studio</span>
      <span class="pipeline-arrow">→</span>
      <span class="pipeline-step">📝 Final Review</span>
      <span class="pipeline-arrow">→</span>
      <span class="pipeline-step">🎉 Published</span>
    </div>
    <div class="cs-tabs" style="margin-bottom:20px">
      <button class="cs-tab ${adminFilter==='pending'?'active':''}" onclick="adminFilter='pending';renderTab()">Pending Review (${pending.length})</button>
      <button class="cs-tab ${adminFilter==='creative_done'?'active':''}" onclick="adminFilter='creative_done';renderTab()">Ready to Publish (${creativeDone.length})</button>
      <button class="cs-tab ${adminFilter==='rejected'?'active':''}" onclick="adminFilter='rejected';renderTab()">Rejected (${rejected.length})</button>
    </div>`;

  if(!items.length){
    const emptyMsg = adminFilter === 'rejected' ? 'No rejected products' : adminFilter === 'creative_done' ? 'No products ready to publish' : 'No products to review';
    area.innerHTML = html + `<div class="empty-state"><div class="emoji">📭</div><h3>${emptyMsg}</h3></div>`;
    return;
  }

  // Add "Clear All Rejected" button for rejected tab
  if (adminFilter === 'rejected' && rejected.length > 0) {
    html += `<div style="margin-bottom:16px"><button class="btn btn-danger-solid" onclick="clearAllRejected()">Clear All Rejected (${rejected.length})</button></div>`;
  }

  html += '<div class="product-grid">'+items.map(p=>{
    const variantImgs = getVariantPreferredImages(p.variant_prices);
    const imgs = variantImgs.length
      ? variantImgs
      : (parseImgUrls(p.enhanced_image_urls).length ? parseImgUrls(p.enhanced_image_urls) : parseImgUrls(p.image_urls));
    const partner=p.users?.full_name||p.partner_name||'Unknown';
    let actions='';
    let statusLabel='';

    if(p.status==='pending'){
      statusLabel='Pending';
      actions=`<button class="btn btn-view" onclick="openAdminModal('${p.id}')">Review & Edit</button><button class="btn btn-approve" id="approveBtn_${p.id}" onclick="approveProduct('${p.id}', this)">Approve</button><button class="btn btn-reject" id="rejectBtn_${p.id}" onclick="rejectProduct('${p.id}', this)">Reject</button>`;
    } else if(p.status==='creative_done'){
      statusLabel='Ready to Publish';
      actions=`<button class="btn btn-view" onclick="openAdminModal('${p.id}')">Review</button><button class="btn btn-publish" id="publishBtn_${p.id}" onclick="publishProduct('${p.id}', this)">Publish</button>`;
    } else if(p.status==='rejected'){
      statusLabel='Rejected';
      actions=`<button class="btn btn-view" onclick="openAdminModal('${p.id}')">View Details</button>`;
    }

    return `<div class="product-card"><div class="card-images">${imgs.length?imgs.map(u=>`<img src="${u}" onerror="this.style.display='none'">`).join(''):'<div style="padding:40px;color:#71717a;width:100%;text-align:center">No images</div>'}</div><div class="card-body"><h3>${esc(p.product_name)}</h3><div class="card-meta"><span>Partner: ${esc(partner)}</span><span>${new Date(p.submitted_at||p.created_at).toLocaleDateString()}</span></div><div class="card-price">₱${Number(p.price).toLocaleString('en-PH',{minimumFractionDigits:2})}</div><div class="card-desc">${esc(p.description||'')}</div>${p.admin_notes && p.status==='rejected' ? `<div style="margin-bottom:8px;padding:8px 12px;border-radius:8px;background:rgba(239,68,68,0.1);font-size:12px;color:var(--red)"><strong>Reason:</strong> ${esc(p.admin_notes)}</div>`:''}<span class="card-status status-${p.status}">${statusLabel}</span><div class="card-actions">${actions}</div></div></div>`;
  }).join('')+'</div>';

  area.innerHTML = html;
}

let adminModalSurface = 'market';
function openAdminModal(id){
  const p=allProducts.find(x=>x.id===id);if(!p)return;
  adminModalSurface = p.catalog_surface || detectSurface(p.category_id) || 'market';
  const variantImgs = getVariantPreferredImages(p.variant_prices);
  const imgs = variantImgs.length
    ? variantImgs
    : (parseImgUrls(p.enhanced_image_urls).length ? parseImgUrls(p.enhanced_image_urls) : parseImgUrls(p.image_urls));
  document.getElementById('modalBody').innerHTML=`
    <h2 style="margin-bottom:20px">Review: ${esc(p.product_name)}</h2>
    <div class="modal-images">${imgs.map(u=>`<img src="${u}">`).join('')}</div>
    <div class="modal-field"><label>Product Name</label><input id="m_name" value="${esc(p.product_name)}"></div>
    <div class="modal-field"><label>Price (₱)</label><input id="m_price" type="number" step="0.01" value="${p.price}"></div>
    <div class="modal-field"><label>Description</label><textarea id="m_desc">${esc(p.description||'')}</textarea></div>
    <div class="modal-field"><label>Ingredients / Materials</label><textarea id="m_ingredients">${esc(p.ingredients||'')}</textarea></div>
    <div class="modal-field"><label>Benefits</label><textarea id="m_benefits">${esc(p.benefits||'')}</textarea></div>
    <div class="modal-field"><label>Legalities</label><input id="m_legalities" value="${esc(p.legalities||'')}"></div>
    <div class="select-wrap" style="margin-bottom:12px"><label>Product Destination</label><select id="m_destination" onchange="adminModalSurface=this.value;document.getElementById('m_category').innerHTML=catOpts('',this.value);document.getElementById('m_subcategory').innerHTML=subOpts('','',this.value)"><option value="market" ${adminModalSurface==='market'?'selected':''}>🏪 Market / All Products</option><option value="share_earn" ${adminModalSurface==='share_earn'?'selected':''}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><polyline points="16 11 18 13 22 9"></polyline></svg> Share & Earn</option></select></div>
    <div class="select-wrap"><label>Main Category</label><select id="m_category" onchange="document.getElementById('m_subcategory').innerHTML=subOpts(this.value,'',adminModalSurface)">${catOpts(p.category_id,adminModalSurface)}</select></div>
    <div class="select-wrap"><label>Subcategory</label><select id="m_subcategory">${subOpts(p.category_id,p.subcategory_id,adminModalSurface)}</select></div>
    <div class="modal-field"><label>Admin Notes</label><textarea id="m_notes">${esc(p.admin_notes||'')}</textarea></div>
    <div style="display:flex;gap:10px;margin-top:20px;flex-wrap:wrap">
      ${p.status!=='rejected'?`<button class="btn btn-approve" id="modalApproveBtn" onclick="saveAndApprove('${id}', this)">Save & Approve</button>`:''}
      <button class="btn btn-view" onclick="saveOnly('${id}')">Save</button>
      ${p.status!=='rejected'?`<button class="btn btn-reject" onclick="rejectProduct('${id}');closeModal()">Reject</button>`:''}
    </div>`;
  document.getElementById('productModal').classList.remove('hidden');
}

function getModalVals(){return{product_name:document.getElementById('m_name').value,price:Number(document.getElementById('m_price').value),description:document.getElementById('m_desc').value,ingredients:document.getElementById('m_ingredients').value,benefits:document.getElementById('m_benefits').value,legalities:document.getElementById('m_legalities').value,category_id:document.getElementById('m_category').value,subcategory_id:document.getElementById('m_subcategory').value,catalog_surface:document.getElementById('m_destination')?.value||adminModalSurface||'market',admin_notes:document.getElementById('m_notes').value,updated_at:new Date().toISOString()}}

async function saveOnly(id){
  await sb.from('partner_products').update(getModalVals()).eq('id',id);
  toast('Saved!');closeModal();loadProducts();
}

async function saveAndApprove(id, btn){
  if(btn){btn.disabled=true;btn.textContent='Approving...';}
  try{
    const p=allProducts.find(x=>x.id===id);
    const {error}=await sb.from('partner_products').update({...getModalVals(),status:'admin_approved',approved_at:new Date().toISOString()}).eq('id',id);
    if(error)throw error;
    toast('Product approved! Sent to Creative Studio.');
    closeModal();loadProducts();
    // Fire-and-forget notifications (separate from approval flow)
    if(p?.user_id){
      const { error: notifErr } = await sb.from('notifications').insert({user_id:p.user_id,type:'system',title:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg> Product Approved!',message:`Your product submission has been approved and is now being prepared by the FilKart Creative Team.`});
      if (notifErr) console.warn('Notification insert failed:', notifErr.message);
      const { error: actErr } = await sb.from('user_activities').insert({user_id:p.user_id,activity_type:'product_approved',message:`Product "${p?.product_name}" approved by admin`});
      if (actErr) console.warn('Activity insert failed:', actErr.message);
    }
  }catch(e){
    console.error('Approve error:', e);
    toast('Failed to approve. Please try again.','error');
    if(btn){btn.disabled=false;btn.textContent='Save & Approve';}
  }
}

async function approveProduct(id, btn){
  if(!confirm('Approve this product and send to Creative Studio?'))return;
  if(btn){btn.disabled=true;btn.textContent='Approving...';}
  try{
    const p=allProducts.find(x=>x.id===id);
    const {error}=await sb.from('partner_products').update({status:'admin_approved',approved_at:new Date().toISOString()}).eq('id',id);
    if(error)throw error;
    toast('Product approved! Sent to Creative Studio.');
    loadProducts();
    // Fire-and-forget notifications (separate from approval flow)
    if(p?.user_id){
      const { error: notifErr } = await sb.from('notifications').insert({user_id:p.user_id,type:'system',title:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg> Product Approved!',message:`Your product submission has been approved and is now being prepared by the FilKart Creative Team.`});
      if (notifErr) console.warn('Notification insert failed:', notifErr.message);
      const { error: actErr } = await sb.from('user_activities').insert({user_id:p.user_id,activity_type:'product_approved',message:`Product "${p?.product_name}" approved by admin`});
      if (actErr) console.warn('Activity insert failed:', actErr.message);
    }
  }catch(e){
    console.error('Approve error:', e);
    toast('Failed to approve. Please try again.','error');
    if(btn){btn.disabled=false;btn.textContent='Approve';}
  }
}

async function rejectProduct(id, btn){
  const reason=prompt('Rejection reason (optional):');
  if(reason===null)return; // User clicked Cancel
  if(btn){btn.disabled=true;btn.textContent='Rejecting...';}
  try{
    const p=allProducts.find(x=>x.id===id);
    const {error}=await sb.from('partner_products').update({status:'rejected',admin_notes:reason||'Does not meet guidelines.',updated_at:new Date().toISOString()}).eq('id',id);
    if(error)throw error;
    toast('Product rejected successfully.');
    closeModal();loadProducts();
    // Fire-and-forget notifications (separate from reject flow)
    if(p?.user_id){
      const rejectMsg = reason
        ? `Your product "${p?.product_name}" was not approved. Reason: ${reason}`
        : `Your product "${p?.product_name}" was not approved. It does not meet our current guidelines.`;
      const { error: notifErr } = await sb.from('notifications').insert({user_id:p.user_id,type:'system',title:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg> Product Not Approved',message:rejectMsg});
      if (notifErr) console.warn('Notification insert failed:', notifErr.message);
      const { error: actErr } = await sb.from('user_activities').insert({user_id:p.user_id,activity_type:'product_rejected',message:`Product "${p?.product_name}" was not approved`});
      if (actErr) console.warn('Activity insert failed:', actErr.message);
    }
  }catch(e){
    console.error('Reject error:', e);
    toast('Failed to reject. Please try again.','error');
    if(btn){btn.disabled=false;btn.textContent='Reject';}
  }
}

async function clearAllRejected(){
  const rejected = allProducts.filter(p => p.status === 'rejected');
  if(!rejected.length) return;
  if(!confirm(`Permanently delete ${rejected.length} rejected product(s)? This cannot be undone.`)) return;
  try{
    for(const p of rejected){
      await sb.from('partner_products').delete().eq('id', p.id);
    }
    toast(`${rejected.length} rejected product(s) cleared.`);
    loadProducts();
  }catch(e){
    toast('Failed to clear rejected products.','error');
  }
}

async function publishProduct(id, btn){
  const p=allProducts.find(x=>x.id===id);
  const surface = p?.catalog_surface || detectSurface(p?.category_id) || 'market';
  const destLabel = surface === 'share_earn' ? 'Share & Earn' : 'Market / All Products';
  if(!confirm(`Publish this product to FilKart ${destLabel}?`))return;
  if(btn){btn.disabled=true;btn.textContent='Publishing...';}
  try{
    if(!p?.category_id){alert('Assign a category first.');if(btn){btn.disabled=false;btn.textContent='Publish';}return}
    const variantRows = normalizeVariantsForPublish(p.variant_prices);
    const variantEnhanced = getVariantPreferredImages(variantRows);
    const imgs=parseJSON(p.enhanced_image_urls).length?p.enhanced_image_urls:p.image_urls;
    const allImgUrls = variantEnhanced.length ? variantEnhanced : parseJSON(imgs);
    let finalPrice = p.price;
    let vp = p.variant_prices;
    if (typeof vp === 'string') try { vp = JSON.parse(vp); } catch {}
    if (Array.isArray(vp) && vp.length > 0 && vp[0].price) finalPrice = vp[0].price;

    const { mainUuid, subUuid } = resolveShareEarnUuids(p.category_id, p.subcategory_id);
    const productData = {
      name:p.product_name,price:finalPrice,description:p.description,
      category:p.category_id,subcategory:p.subcategory_id,
      catalog_surface: surface,
      share_earn_eligible: surface === 'share_earn',
      image_url: JSON.stringify(allImgUrls),
      ingredients:p.ingredients||'',benefits:p.benefits||'',legalities:p.legalities||'',
      sizes:p.sizes||'[]',
      variant_prices: variantRows ? JSON.stringify(variantRows) : (typeof p.variant_prices === 'string' ? p.variant_prices : (p.variant_prices ? JSON.stringify(p.variant_prices) : null)),
      partner_name:p.users?.full_name||'Partner Seller',
      source:'partner',is_active:true,
      origin: p.origin || null,
      origin_province: p.origin_province || null,
      origin_city: p.origin_city || null,
      origin_lat: p.origin_lat || null,
      origin_lng: p.origin_lng || null,
    };
    if (surface === 'share_earn') {
      if (mainUuid) productData.share_earn_category_id = mainUuid;
      if (subUuid) productData.share_earn_subcategory_id = subUuid;
    }

    let publishedId = p.published_product_id || null;
    if (publishedId) {
      const { error: upErr } = await sb.from('products').update(productData).eq('id', publishedId);
      if (upErr) throw upErr;
    } else {
      const { data: inserted, error: insErr } = await sb.from('products').insert(productData).select('id').single();
      if (insErr) throw insErr;
      publishedId = inserted?.id;
    }
    if (!publishedId) throw new Error('Publish failed — no catalog product id');

    const { error: ppErr } = await sb.from('partner_products').update({
      status: 'published',
      published_at: new Date().toISOString(),
      published_product_id: publishedId,
      catalog_surface: surface,
    }).eq('id', id);
    if (ppErr) throw ppErr;

    toast(`Product published to ${destLabel}!`);
    loadProducts();
    // Fire-and-forget notifications (separate from publish flow)
    if(p?.user_id){
      const { error: notifErr } = await sb.from('notifications').insert({user_id:p.user_id,type:'system',title:'🎉 Product Published!',message:`Your product has been successfully posted in the FilKart Market!`});
      if (notifErr) console.warn('Notification insert failed:', notifErr.message);
      const { error: actErr } = await sb.from('user_activities').insert({user_id:p.user_id,activity_type:'product_published',message:`Product "${p.product_name}" is now live on FilKart Market!`});
      if (actErr) console.warn('Activity insert failed:', actErr.message);
    }
  }catch(e){
    console.error('Publish error:', e);
    toast('Failed to publish. Please try again.','error');
    if(btn){btn.disabled=false;btn.textContent='Publish';}
  }
}

// ── PUBLISHED TAB ────────────────────────────────────────────────────────────
let pubFilter = 'all'; // 'all' | 'filkart' | 'partner' | 'market' | 'share_earn'
async function renderPublishedTab(area){
  // Fetch ALL published products from the products table directly
  const {data: allPublished} = await sb.from('products').select('*').eq('is_active',true).order('created_at',{ascending:false});
  const products = allPublished || [];
  const effectiveSurface = (p) => (p?.source === 'filkart' ? 'market' : (p?.catalog_surface || 'market'));
  const fkCount = products.filter(p=>p.source==='filkart').length;
  const ptCount = products.filter(p=>p.source==='partner').length;
  const mktCount = products.filter(p=>effectiveSurface(p)==='market').length;
  const seCount = products.filter(p=>effectiveSurface(p)==='share_earn').length;

  let filtered = products;
  if(pubFilter==='filkart') filtered=products.filter(p=>p.source==='filkart');
  else if(pubFilter==='partner') filtered=products.filter(p=>p.source==='partner');
  else if(pubFilter==='market') filtered=products.filter(p=>effectiveSurface(p)==='market');
  else if(pubFilter==='share_earn') filtered=products.filter(p=>effectiveSurface(p)==='share_earn');

  let html = `<div class="counter-header">
    <div class="counter-badge">Total Published: <span class="count-num">${products.length}</span></div>
    <div style="display:flex;gap:8px">
      <span class="counter-badge">Official: <span class="count-num">${fkCount}</span></span>
      <span class="counter-badge">Partner: <span class="count-num">${ptCount}</span></span>
      <span class="counter-badge">Market: <span class="count-num">${mktCount}</span></span>
      <span class="counter-badge">Share & Earn: <span class="count-num">${seCount}</span></span>
    </div>
  </div>
  <div class="cs-tabs" style="margin-bottom:16px">
    <button class="cs-tab ${pubFilter==='all'?'active':''}" onclick="pubFilter='all';renderTab()">All (${products.length})</button>
    <button class="cs-tab ${pubFilter==='filkart'?'active':''}" onclick="pubFilter='filkart';renderTab()">Official (${fkCount})</button>
    <button class="cs-tab ${pubFilter==='partner'?'active':''}" onclick="pubFilter='partner';renderTab()">Partner (${ptCount})</button>
    <button class="cs-tab ${pubFilter==='market'?'active':''}" onclick="pubFilter='market';renderTab()">Market (${mktCount})</button>
    <button class="cs-tab ${pubFilter==='share_earn'?'active':''}" onclick="pubFilter='share_earn';renderTab()">Share & Earn (${seCount})</button>
  </div>`;

  if(!filtered.length){
    area.innerHTML=html+'<div class="empty-state"><div class="emoji">📭</div><h3>No published products in this filter</h3></div>';
    return;
  }

  html+='<div class="product-grid">'+filtered.map(p=>{
    const variantImgs = getVariantPreferredImages(p.variant_prices);
    const imgs=variantImgs.length ? variantImgs : parseImgUrls(p.image_url);
    const surface = effectiveSurface(p);
    const surfaceBadge = surface==='share_earn'?'<span style="font-size:10px;background:#FEF3C7;color:#92400E;padding:2px 6px;border-radius:4px;margin-left:4px">S&E</span>':'<span style="font-size:10px;background:#DBEAFE;color:#1E40AF;padding:2px 6px;border-radius:4px;margin-left:4px">Market</span>';
    const sourceBadge = p.source==='partner'?'<span style="font-size:10px;background:#E8F5E9;color:#2E7D32;padding:2px 6px;border-radius:4px">Partner</span>':'<span style="font-size:10px;background:#F3F4F6;color:#374151;padding:2px 6px;border-radius:4px">Official</span>';
    return `<div class="product-card"><div class="card-images">${imgs.length?imgs.map(u=>`<img src="${u}" onerror="this.style.display='none'">`).join(''):'<div style="padding:40px;color:#71717a;width:100%;text-align:center">No images</div>'}</div><div class="card-body"><h3>${esc(p.name)}</h3><div style="display:flex;gap:4px;margin-bottom:6px;flex-wrap:wrap">${sourceBadge}${surfaceBadge}</div><div class="card-meta"><span>${catLabel(p.category)}</span></div><div class="card-price">₱${Number(p.price).toLocaleString('en-PH',{minimumFractionDigits:2})}</div><div style="display:flex;gap:6px;margin-top:8px"><button class="btn btn-reject" style="flex:1" onclick="removeFromMarket('${p.id}',this)">🗑 Remove</button></div></div></div>`;
  }).join('')+'</div>';

  area.innerHTML=html;
}

async function syncToMarket(id, btn){
  if(btn){btn.disabled=true;btn.textContent='Syncing...';}
  try{
    const p=allProducts.find(x=>x.id===id);
    if(!p){toast('Product not found.','error');return;}
    const variantRows = normalizeVariantsForPublish(p.variant_prices);
    const variantEnhanced = getVariantPreferredImages(variantRows);
    const imgs=parseJSON(p.enhanced_image_urls).length?p.enhanced_image_urls:p.image_urls;
    const allImgUrls = variantEnhanced.length ? variantEnhanced : parseJSON(imgs);

    // Resolve base price from first variation if it exists
    let finalPrice = p.price;
    let vp = p.variant_prices;
    if (typeof vp === 'string') try { vp = JSON.parse(vp); } catch {}
    if (Array.isArray(vp) && vp.length > 0 && vp[0].price) {
      finalPrice = vp[0].price;
    }

    const surface = p.catalog_surface || detectSurface(p.category_id) || 'market';
    const { mainUuid, subUuid } = resolveShareEarnUuids(p.category_id, p.subcategory_id);
    const productData={
      name:p.product_name,price:finalPrice,description:p.description,
      category:p.category_id,subcategory:p.subcategory_id,
      catalog_surface: surface,
      share_earn_eligible: surface === 'share_earn',
      image_url: JSON.stringify(allImgUrls),
      ingredients:p.ingredients||'',benefits:p.benefits||'',legalities:p.legalities||'',
      sizes:p.sizes||'[]',
      variant_prices: variantRows ? JSON.stringify(variantRows) : (typeof p.variant_prices === 'string' ? p.variant_prices : (p.variant_prices ? JSON.stringify(p.variant_prices) : null)),
      partner_name:p.users?.full_name||'Partner Seller',
      source:'partner',is_active:true,
      origin: p.origin || null,
      origin_province: p.origin_province || null,
      origin_city: p.origin_city || null,
      origin_lat: p.origin_lat || null,
      origin_lng: p.origin_lng || null,
    };
    if (surface === 'share_earn') {
      if (mainUuid) productData.share_earn_category_id = mainUuid;
      if (subUuid) productData.share_earn_subcategory_id = subUuid;
    }
    let publishedId = p.published_product_id || null;
    if (publishedId) {
      const { error: upErr } = await sb.from('products').update(productData).eq('id', publishedId);
      if (upErr) throw upErr;
    } else {
      const { data: inserted, error: insErr } = await sb.from('products').insert(productData).select('id').single();
      if (insErr) throw insErr;
      publishedId = inserted?.id;
    }
    if (publishedId) {
      await sb.from('partner_products').update({ published_product_id: publishedId, catalog_surface: surface }).eq('id', id);
    }
    toast('<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg> Product synced to catalog!');
    renderTab();
  }catch(e){
    console.error('Sync error:',e);
    toast('Sync failed: '+e.message,'error');
    if(btn){btn.disabled=false;btn.textContent='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><polyline points="23 4 23 10 17 10"></polyline><polyline points="1 20 1 14 7 14"></polyline><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path></svg> Sync to Market';}
  }
}

async function unpublishProduct(id, btn){
  if(!confirm('Remove this product from Published and Market?'))return;
  if(btn){btn.disabled=true;btn.textContent='Removing...';}
  try{
    const p = allProducts.find(x=>x.id===id);

    // 1) Remove linked published catalog row when available.
    if (p?.published_product_id) {
      const { error: marketErr } = await sb.from('products').delete().eq('id', p.published_product_id);
      if (marketErr) throw marketErr;
    }

    // 2) Keep partner submission record, but move back to creative_done for re-publish.
    const { error: partnerErr } = await sb.from('partner_products').update({
      status: 'creative_done',
      published_product_id: null,
      updated_at: new Date().toISOString(),
    }).eq('id', id);
    if (partnerErr) throw partnerErr;

    toast('Product removed from Market and moved back to Ready to Publish.');
    loadProducts(); // This will auto-refresh the UI
  }catch(e){
    console.error('Unpublish error:',e);
    toast('Failed to remove: '+e.message,'error');
    if(btn){btn.disabled=false;btn.textContent='🗑 Remove';}
  }
}

async function removeFromMarket(id, btn){
  if(!confirm('Remove this orphaned product from the Market?'))return;
  if(btn){btn.disabled=true;btn.textContent='Removing...';}
  try{
    const { data: row } = await sb.from('products').select('id,source').eq('id', id).single();
    const { error: delErr } = await sb.from('products').delete().eq('id', id);

    if (delErr) {
      const msg = String(delErr?.message || '');
      const isOrderLinked =
        delErr?.code === '23503' ||
        msg.includes('order_items_product_id_fkey') ||
        msg.toLowerCase().includes('foreign key constraint');
      if (isOrderLinked) {
        const { error: deactivateErr } = await sb.from('products').update({
          is_active: false,
        }).eq('id', id);
        if (deactivateErr) throw deactivateErr;
        toast('Product has order history, so it was hidden from Market instead.');
      } else {
        throw delErr;
      }
    } else {
      toast('Product removed from Market.');
    }

    // If this is a partner product, unlink publish state from partner_products.
    if (row?.source === 'partner') {
      await sb.from('partner_products').update({
        status: 'creative_done',
        published_product_id: null,
        updated_at: new Date().toISOString(),
      }).eq('published_product_id', id);
    }

    renderTab(); // Refresh the tab
  }catch(e){
    console.error('Remove error:',e);
    toast('Failed to remove: '+e.message,'error');
    if(btn){btn.disabled=false;btn.textContent='🗑 Remove from Market';}
  }
}
