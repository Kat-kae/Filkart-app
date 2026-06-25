// ── creative_studio.js — Creative Studio tab logic ───────────────────────────
let csMode = 'partner_queue';
let zipProducts = [];
// Persistent form state (survives tab switches)
let formState = {name:'',price:'',stockQty:'',cat:'',sub:'',desc:'',ingredients:'',benefits:'',legal:'',sizes:'',origin:'',variantPrices:'',images:[],imgFiles:[],variants:[],catalogSurface:'market',
  originProvince:'',originMunicipality:'',originBarangay:'',originLat:null,originLng:null,useDefaultLoc:false,setDefaultLoc:false};
let phMunicipalities = [], phBarangays = [];
const PH_PROVINCES = ["Abra","Agusan del Norte","Agusan del Sur","Aklan","Albay","Antique","Apayao","Aurora","Basilan","Bataan","Batanes","Batangas","Benguet","Biliran","Bohol","Bukidnon","Bulacan","Cagayan","Camarines Norte","Camarines Sur","Camiguin","Capiz","Catanduanes","Cavite","Cebu","Cotabato","Davao de Oro","Davao del Norte","Davao del Sur","Davao Occidental","Davao Oriental","Dinagat Islands","Eastern Samar","Guimaras","Ifugao","Ilocos Norte","Ilocos Sur","Iloilo","Isabela","Kalinga","La Union","Laguna","Lanao del Norte","Lanao del Sur","Leyte","Maguindanao del Norte","Maguindanao del Sur","Marinduque","Masbate","Metro Manila","Misamis Occidental","Misamis Oriental","Mountain Province","Negros Occidental","Negros Oriental","Northern Samar","Nueva Ecija","Nueva Vizcaya","Occidental Mindoro","Oriental Mindoro","Palawan","Pampanga","Pangasinan","Quezon","Quirino","Rizal","Romblon","Samar","Sarangani","Siquijor","Sorsogon","South Cotabato","Southern Leyte","Sultan Kudarat","Sulu","Surigao del Norte","Surigao del Sur","Tarlac","Tawi-Tawi","Zambales","Zamboanga del Norte","Zamboanga del Sur","Zamboanga Sibugay"];
const PH_PROV_CODES = {"Abra":"1400100000","Agusan del Norte":"1600200000","Agusan del Sur":"1600300000","Aklan":"0600400000","Albay":"0500500000","Antique":"0600600000","Apayao":"1408100000","Aurora":"0307700000","Basilan":"1900700000","Bataan":"0300800000","Batanes":"0200900000","Batangas":"0401000000","Benguet":"1401100000","Biliran":"0807800000","Bohol":"0701200000","Bukidnon":"1001300000","Bulacan":"0301400000","Cagayan":"0201500000","Camarines Norte":"0501600000","Camarines Sur":"0501700000","Camiguin":"1001800000","Capiz":"0601900000","Catanduanes":"0502000000","Cavite":"0402100000","Cebu":"0702200000","Cotabato":"1204700000","Davao de Oro":"1108200000","Davao del Norte":"1102300000","Davao del Sur":"1102400000","Davao Occidental":"1108600000","Davao Oriental":"1102500000","Dinagat Islands":"1608500000","Eastern Samar":"0802600000","Guimaras":"0607900000","Ifugao":"1402700000","Ilocos Norte":"0102800000","Ilocos Sur":"0102900000","Iloilo":"0603000000","Isabela":"0203100000","Kalinga":"1403200000","La Union":"0103300000","Laguna":"0403400000","Lanao del Norte":"1003500000","Lanao del Sur":"1903600000","Leyte":"0803700000","Maguindanao del Norte":"1908700000","Maguindanao del Sur":"1908800000","Marinduque":"1704000000","Masbate":"0504100000","Metro Manila":"1300000000","Misamis Occidental":"1004200000","Misamis Oriental":"1004300000","Mountain Province":"1404400000","Negros Occidental":"0604500000","Negros Oriental":"0704600000","Northern Samar":"0804800000","Nueva Ecija":"0304900000","Nueva Vizcaya":"0205000000","Occidental Mindoro":"1705100000","Oriental Mindoro":"1705200000","Palawan":"1705300000","Pampanga":"0305400000","Pangasinan":"0105500000","Quezon":"0405600000","Quirino":"0205700000","Rizal":"0405800000","Romblon":"1705900000","Samar":"0806000000","Sarangani":"1208000000","Siquijor":"0706100000","Sorsogon":"0506200000","South Cotabato":"1206300000","Southern Leyte":"0806400000","Sultan Kudarat":"1206500000","Sulu":"1906600000","Surigao del Norte":"1606700000","Surigao del Sur":"1606800000","Tarlac":"0306900000","Tawi-Tawi":"1907000000","Zambales":"0307100000","Zamboanga del Norte":"0907200000","Zamboanga del Sur":"0907300000","Zamboanga Sibugay":"0908300000"};

function detectMapsApiKey() {
  if (window?.FILKART_MAPS_API_KEY) return window.FILKART_MAPS_API_KEY;
  try {
    const script = Array.from(document.scripts).find(s => s.src && s.src.includes('maps.googleapis.com/maps/api/js'));
    if (script?.src) {
      const u = new URL(script.src);
      return u.searchParams.get('key') || '';
    }
  } catch (_) {}
  return '';
}
const MAPS_API_KEY = detectMapsApiKey();

function toPartnerImageUrl(value) {
  if (!value) return '';
  const raw = String(value).trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw) || /^data:/i.test(raw) || /^blob:/i.test(raw)) return raw;
  if (/^file:\/\//i.test(raw) || /^content:\/\//i.test(raw)) return '';
  let path = raw.replace(/^\/+/, '');
  path = path.replace(/^partner-products\//i, '');
  const { data } = sb.storage.from('partner-products').getPublicUrl(path);
  return data?.publicUrl || '';
}

function resolveVariantOriginalUrl(variant, originals) {
  const list = Array.isArray(originals) ? originals.map(toPartnerImageUrl).filter(Boolean) : [];
  const idxRaw = variant?.imageIndex ?? variant?.image_index;
  const idx = Number(idxRaw);
  if (Number.isInteger(idx) && idx >= 0 && idx < list.length) return list[idx];

  const candidates = [
    variant?.original_image,
    variant?.image,
    variant?.image_url,
    ...list,
  ];
  for (const c of candidates) {
    const url = toPartnerImageUrl(c);
    if (url) return url;
  }
  return '';
}

function getDefaultLocation() { try { return JSON.parse(localStorage.getItem('filkart_default_location')) || null; } catch { return null; } }
function saveDefaultLocation(loc) { localStorage.setItem('filkart_default_location', JSON.stringify(loc)); }
function provinceOpts(sel) { return '<option value="">Select Province</option>' + PH_PROVINCES.map(p => `<option value="${p}" ${sel===p?'selected':''}>${p}</option>`).join(''); }
async function loadMunicipalities(province, target, sel) {
  const code = PH_PROV_CODES[province]; if(!code) return;
  try {
    const res = await fetch(`https://psgc.cloud/api/provinces/${code}/cities-municipalities`);
    const data = await res.json();
    const sorted = (data||[]).sort((a,b) => a.name.localeCompare(b.name));
    const el = document.getElementById(target); if(!el) return;
    el.innerHTML = '<option value="">Select Municipality/City</option>' + sorted.map(m => `<option value="${m.name}" data-code="${m.code}" ${sel===m.name?'selected':''}>${m.name}</option>`).join('');
  } catch(e) { console.warn('loadMunicipalities error:', e); }
}
async function loadBarangays(muniCode, target, sel) {
  if(!muniCode) return;
  try {
    const res = await fetch(`https://psgc.cloud/api/cities-municipalities/${muniCode}/barangays`);
    const data = await res.json();
    const sorted = (data||[]).sort((a,b) => a.name.localeCompare(b.name));
    const el = document.getElementById(target); if(!el) return;
    el.innerHTML = '<option value="">Select Barangay</option>' + sorted.map(b => `<option value="${b.name}" ${sel===b.name?'selected':''}>${b.name}</option>`).join('');
  } catch(e) { console.warn('loadBarangays error:', e); }
}
function staticMapUrl(lat,lng) { return `https://maps.googleapis.com/maps/api/staticmap?center=${lat},${lng}&zoom=16&size=400x180&scale=2&markers=color:red%7C${lat},${lng}&key=${MAPS_API_KEY}`; }
function openMapPicker(latField, lngField, previewId) {
  const lat = parseFloat(document.getElementById(latField)?.value) || 10.3157;
  const lng = parseFloat(document.getElementById(lngField)?.value) || 123.8854;
  const modal = document.createElement('div');
  modal.id = 'mapModal';
  modal.innerHTML = `<div style="position:fixed;inset:0;background:rgba(0,0,0,0.7);z-index:10000;display:flex;align-items:center;justify-content:center"><div style="width:90%;max-width:700px;background:#fff;border-radius:16px;overflow:hidden"><div style="padding:16px;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #eee"><h3 style="margin:0"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg> Pin Location</h3><div><button onclick="confirmMapPin()" style="background:#1B5E20;color:#fff;border:none;padding:8px 16px;border-radius:8px;cursor:pointer;font-weight:700;margin-right:8px">Confirm</button><button onclick="document.getElementById('mapModal').remove()" style="background:#eee;border:none;padding:8px 16px;border-radius:8px;cursor:pointer;font-weight:600">Cancel</button></div></div><p style="padding:8px 16px;margin:0;color:#6B7280;font-size:13px">Click on the map to pin your location</p><div id="mapContainer" style="width:100%;height:400px"></div></div></div>`;
  modal.dataset.latField = latField;
  modal.dataset.lngField = lngField;
  modal.dataset.previewId = previewId;
  document.body.appendChild(modal);
  const map = new google.maps.Map(document.getElementById('mapContainer'), { center: { lat, lng }, zoom: 15 });
  let marker = new google.maps.Marker({ position: { lat, lng }, map, draggable: true });
  map.addListener('click', (e) => { marker.setPosition(e.latLng); });
  window._mapPinMarker = marker;
}
function confirmMapPin() {
  const modal = document.getElementById('mapModal'); if(!modal) return;
  const pos = window._mapPinMarker.getPosition();
  const latF = modal.dataset.latField, lngF = modal.dataset.lngField, prevId = modal.dataset.previewId;
  document.getElementById(latF).value = pos.lat();
  document.getElementById(lngF).value = pos.lng();
  const prev = document.getElementById(prevId);
  if(prev) prev.innerHTML = `<img src="${staticMapUrl(pos.lat(), pos.lng())}" style="width:100%;border-radius:10px;margin-top:8px">`;
  modal.remove();
}
function applyDefaultLocation(prefix) {
  const loc = getDefaultLocation(); if(!loc) { alert('No default location saved yet.'); return; }
  const fs = prefix === 'e_' ? editFormState : formState;
  fs.originProvince = loc.province || '';
  fs.originMunicipality = loc.municipality || '';
  fs.originBarangay = loc.barangay || '';
  fs.originLat = loc.lat || null;
  fs.originLng = loc.lng || null;
  renderTab();
}
function saveCurrentAsDefault(prefix) {
  const fs = prefix === 'e_' ? editFormState : formState;
  saveDefaultLocation({ province: fs.originProvince, municipality: fs.originMunicipality, barangay: fs.originBarangay, lat: fs.originLat, lng: fs.originLng });
  toast('Default location saved!');
}

async function renderCreativeTab(area) {
  const queue = allProducts.filter(p => p.status === 'admin_approved');

  // Total products counter
  const [{count:fkC},{count:ppC}] = await Promise.all([
    sb.from('products').select('*',{count:'exact',head:true}).eq('source','filkart').eq('is_active',true),
    sb.from('products').select('*',{count:'exact',head:true}).eq('source','partner').eq('is_active',true)
  ]);
  const totalUploaded = queue.length + (fkC || 0) + (ppC || 0);

  area.innerHTML = `
    <div class="counter-header">
      <div></div>
      <div class="counter-badge">Total Products Uploaded: <span class="count-num">${totalUploaded}</span></div>
    </div>
    <div class="cs-tabs">
      <button class="cs-tab ${csMode==='partner_queue'?'active':''}" onclick="csMode='partner_queue';renderTab()">Partner Queue (${queue.length})</button>
      <button class="cs-tab ${csMode==='zip'?'active':''}" onclick="csMode='zip';renderTab()">ZIP Upload</button>
      <button class="cs-tab ${csMode==='single'?'active':''}" onclick="csMode='single';renderTab()">Single Upload</button>
      <button class="cs-tab ${csMode==='uploaded'?'active':''}" onclick="csMode='uploaded';renderTab()">Uploaded Products</button>
      <button class="cs-tab disabled" onclick="return false">Google Sheets <span class="coming-soon">COMING SOON</span></button>
    </div>
    <div id="csContent"></div>`;
  const cc = document.getElementById('csContent');
  if (csMode === 'partner_queue') renderPartnerQueue(cc, queue);
  else if (csMode === 'zip') renderZipUpload(cc);
  else if (csMode === 'single') renderSingleUpload(cc);
  else if (csMode === 'uploaded') renderUploadedProducts(cc);
}

// ── Partner Enhancement Queue ────────────────────────────────────────────────
function renderPartnerQueue(el, queue) {
  if (!queue.length) { el.innerHTML = '<div class="empty-state"><div class="emoji"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg></div><h3>No products to enhance</h3><p>Partner products approved by admin will appear here.</p></div>'; return; }
  el.innerHTML = '<div class="product-grid">' + queue.map(p => {
    const imgs = parseJSON(p.image_urls).map(toPartnerImageUrl).filter(Boolean);
    return `<div class="product-card"><div class="card-images">${imgs.length ? imgs.map(u => `<img src="${u}" onerror="this.style.display='none'">`).join('') : '<div style="padding:40px;color:#71717a;width:100%;text-align:center">No images</div>'}</div><div class="card-body"><h3>${esc(p.product_name)}</h3><div class="card-price">₱${Number(p.price).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</div><div class="card-actions"><button class="btn btn-view" onclick="openEnhanceModal('${p.id}')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><circle cx="13.5" cy="5.5" r="2.5"></circle><circle cx="20" cy="10.5" r="2.5"></circle><circle cx="19.5" cy="18.5" r="2.5"></circle><path d="M10.8 21.8c-2.3 0-4.3-1.6-4.8-3.8-.5-2.2 1.2-4.1 3-4.1.7 0 1.4.3 1.9.8.5.5.8 1.2.8 1.9 0 2.8 2.2 5.2 5.2 5.2 0 2.2-1.9 4-4.2 4z"></path><path d="M3.5 13.5c-.8 0-1.5-.7-1.5-1.5 0-.8.7-1.5 1.5-1.5s1.5.7 1.5 1.5c0 .8-.7 1.5-1.5 1.5z"></path></svg> Enhance</button><button class="btn btn-download" onclick="dlImages('${p.id}')">⬇ Download</button></div></div></div>`;
  }).join('') + '</div>';
}

let enhFiles = [];
let enhVariantFiles = {};
function openEnhanceModal(id) {
  const p = allProducts.find(x => x.id === id); if (!p) return;
  const imgs = parseJSON(p.image_urls).map(toPartnerImageUrl).filter(Boolean);
  let vp = p.variant_prices;
  if (typeof vp === 'string') try { vp = JSON.parse(vp); } catch { vp = null; }
  enhFiles = [];
  enhVariantFiles = {};
  let body = `<h2 style="margin-bottom:20px"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><circle cx="13.5" cy="5.5" r="2.5"></circle><circle cx="20" cy="10.5" r="2.5"></circle><circle cx="19.5" cy="18.5" r="2.5"></circle><path d="M10.8 21.8c-2.3 0-4.3-1.6-4.8-3.8-.5-2.2 1.2-4.1 3-4.1.7 0 1.4.3 1.9.8.5.5.8 1.2.8 1.9 0 2.8 2.2 5.2 5.2 5.2 0 2.2-1.9 4-4.2 4z"></path><path d="M3.5 13.5c-.8 0-1.5-.7-1.5-1.5 0-.8.7-1.5 1.5-1.5s1.5.7 1.5 1.5c0 .8-.7 1.5-1.5 1.5z"></path></svg> Enhance: ${esc(p.product_name)}</h2>`;
  if (Array.isArray(vp) && vp.length > 0) {
    body += `<p style="color:var(--muted);font-size:13px;margin-bottom:12px">Upload one enhanced image per variant. Partner originals are shown for reference.</p>`;
    vp.forEach((v, i) => {
      const orig = resolveVariantOriginalUrl(v, imgs);
      const enhanced = toPartnerImageUrl(v.enhanced_image || '');
      body += `<div class="modal-field" style="border:1px solid var(--border);border-radius:8px;padding:12px;margin-bottom:12px">
        <label><strong>${esc(v.name || 'Variant ' + (i + 1))}</strong></label>
        <div style="display:flex;gap:12px;margin-top:8px;flex-wrap:wrap">
          ${orig ? `<div style="text-align:center"><div style="font-size:11px;color:var(--muted)">Partner original</div><img src="${orig}" style="max-height:80px;border-radius:6px" onerror="this.style.display='none'"><br><a href="${orig}" target="_blank" class="btn btn-download" style="margin-top:6px;display:inline-block;font-size:11px">⬇ Download</a></div>` : '<div style="font-size:11px;color:#b91c1c">Original image unavailable</div>'}
          ${enhanced ? `<div style="text-align:center"><div style="font-size:11px;color:var(--muted)">Current enhanced</div><img src="${enhanced}" style="max-height:80px;border-radius:6px" onerror="this.style.display='none'"></div>` : ''}
        </div>
        <input type="file" id="enhVar_${i}" accept="image/*" style="margin-top:8px" onchange="previewEnhVariant(${i})">
        <div id="enhVarPrev_${i}" style="margin-top:6px"></div>
      </div>`;
    });
  } else {
    body += `<h4 style="margin-bottom:8px">Original Images</h4>
    <div class="modal-images">${imgs.map((u, i) => `<div style="text-align:center"><img src="${u}"><br><a href="${u}" download="img_${i}.jpg" class="btn btn-download" style="margin-top:6px;display:inline-block;font-size:11px">⬇</a></div>`).join('')}</div>
    <h4 style="margin:20px 0 8px">Upload Enhanced Images</h4>
    <div class="upload-area" onclick="document.getElementById('enhUpload').click()"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg> Upload enhanced images (max 10)<input type="file" id="enhUpload" multiple accept="image/*" onchange="previewEnh()"></div>
    <div id="enhPrev" class="uploaded-images"></div>`;
  }
  body += `<div class="modal-field" style="margin-top:16px"><label>Creative Notes</label><textarea id="c_notes">${esc(p.creative_notes || '')}</textarea></div>
    <div style="display:flex;gap:10px;margin-top:20px">
      <button class="btn btn-done" onclick="finishEnhance('${id}')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg> Mark Done</button>
      <button class="btn btn-view" onclick="closeModal()">Cancel</button>
    </div>`;
  document.getElementById('modalBody').innerHTML = body;
  document.getElementById('productModal').classList.remove('hidden');
}
function previewEnh() { enhFiles = Array.from(document.getElementById('enhUpload').files).slice(0, 10); document.getElementById('enhPrev').innerHTML = enhFiles.map(f => `<img src="${URL.createObjectURL(f)}">`).join(''); }
function previewEnhVariant(i) {
  const inp = document.getElementById('enhVar_' + i);
  if (!inp?.files?.[0]) return;
  enhVariantFiles[i] = inp.files[0];
  document.getElementById('enhVarPrev_' + i).innerHTML = `<img src="${URL.createObjectURL(inp.files[0])}" style="max-height:60px;border-radius:6px">`;
}
async function finishEnhance(id) {
  const p = allProducts.find(x => x.id === id);
  let vp = p.variant_prices;
  if (typeof vp === 'string') try { vp = JSON.parse(vp); } catch { vp = null; }
  const imgs = parseJSON(p.image_urls).map(toPartnerImageUrl).filter(Boolean);
  const existingEnhanced = parseJSON(p.enhanced_image_urls).map(toPartnerImageUrl).filter(Boolean);
  let urls = [];
  let updatePayload = { creative_notes: document.getElementById('c_notes').value, status: 'creative_done', updated_at: new Date().toISOString() };

  if (Array.isArray(vp) && vp.length > 0) {
    const merged = [...vp];
    for (let i = 0; i < merged.length; i++) {
      const f = enhVariantFiles[i];
      if (!f) continue;
      const ext = f.name.split('.').pop() || 'jpg';
      const path = `enhanced/${p.user_id}/${Date.now()}_var_${i}.${ext}`;
      const { error } = await sb.storage.from('partner-products').upload(path, f, { contentType: f.type, upsert: true });
      if (!error) {
        const { data } = sb.storage.from('partner-products').getPublicUrl(path);
        if (data?.publicUrl) {
          const originalRef = resolveVariantOriginalUrl(merged[i], imgs) || imgs[i] || imgs[0] || null;
          merged[i] = {
            ...merged[i],
            original_image: merged[i]?.original_image || originalRef,
            enhanced_image: data.publicUrl,
            image: data.publicUrl,
            image_url: data.publicUrl,
          };
          urls.push(data.publicUrl);
        }
      }
    }
    const fullEnhanced = merged
      .map(v => toPartnerImageUrl(v?.enhanced_image || v?.image || v?.image_url))
      .filter(Boolean);
    const finalEnhanced = fullEnhanced.length ? fullEnhanced : (existingEnhanced.length ? existingEnhanced : imgs);
    updatePayload.variant_prices = JSON.stringify(merged);
    updatePayload.enhanced_image_urls = JSON.stringify([...new Set(finalEnhanced)]);
  } else {
    for (let i = 0; i < enhFiles.length; i++) {
      const f = enhFiles[i], ext = f.name.split('.').pop() || 'jpg';
      const path = `enhanced/${p.user_id}/${Date.now()}_${i}.${ext}`;
      const { error } = await sb.storage.from('partner-products').upload(path, f, { contentType: f.type, upsert: true });
      if (!error) { const { data } = sb.storage.from('partner-products').getPublicUrl(path); if (data?.publicUrl) urls.push(data.publicUrl); }
    }
    const finalEnhanced = urls.length ? urls : (existingEnhanced.length ? existingEnhanced : imgs);
    updatePayload.enhanced_image_urls = JSON.stringify([...new Set(finalEnhanced)]);
  }
  await sb.from('partner_products').update(updatePayload).eq('id', id);
  enhFiles = []; enhVariantFiles = {}; toast('Done! Sent to Admin.'); closeModal(); loadProducts();
}
function dlImages(id) {
  const p = allProducts.find(x => x.id === id);
  const urls = parseJSON(p?.image_urls).map(toPartnerImageUrl).filter(Boolean);
  urls.forEach((u, i) => { const a = document.createElement('a'); a.href = u; a.download = `img_${i}.jpg`; a.target = '_blank'; document.body.appendChild(a); a.click(); a.remove(); });
}

// ── ZIP UPLOAD ───────────────────────────────────────────────────────────────
function renderZipUpload(el) {
  zipProducts = [];
  el.innerHTML = `<div class="cs-section"><h3><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><line x1="16.5" y1="9.4" x2="7.5" y2="4.21"></line><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg> ZIP Folder Upload</h3>
    <p style="color:var(--muted);margin-bottom:16px;font-size:13px">Upload a ZIP with product folders. Each folder needs images + <code>details.json</code>. Max 10 images per product.</p>
    <div class="zip-drop" id="zipDrop" onclick="document.getElementById('zipFile').click()" ondrop="handleZipDrop(event)" ondragover="event.preventDefault();this.classList.add('dragover')" ondragleave="this.classList.remove('dragover')">
      <div class="icon">📁</div><h3>Drop ZIP here or click to browse</h3>
      <input type="file" id="zipFile" accept=".zip" onchange="handleZipSelect(this.files[0])">
    </div></div><div id="zipPreview"></div>`;
}
function handleZipDrop(e) { e.preventDefault(); document.getElementById('zipDrop').classList.remove('dragover'); if (e.dataTransfer.files[0]) handleZipSelect(e.dataTransfer.files[0]); }
async function handleZipSelect(file) {
  if (!file) return;
  document.getElementById('zipPreview').innerHTML = '<div class="loading-spinner">Parsing ZIP...</div>';
  try {
    const zip = await JSZip.loadAsync(file);
    const folders = {};
    zip.forEach((path, entry) => { if (entry.dir) return; const parts = path.split('/').filter(Boolean); if (parts.length < 2) return; const folder = parts[0], fname = parts.slice(1).join('/'); if (!folders[folder]) folders[folder] = { files: {}, json: null }; folders[folder].files[fname] = entry; });
    zipProducts = [];
    for (const [folder, data] of Object.entries(folders)) {
      const jsonKey = Object.keys(data.files).find(k => k.toLowerCase() === 'details.json');
      let details = {}; const errors = [];
      if (jsonKey) { try { details = JSON.parse(await data.files[jsonKey].async('text')); } catch { errors.push('Invalid JSON'); } } else { errors.push('Missing details.json'); }
      const name = details.productName || folder, price = Number(details.price) || 0, cat = details.mainCategory || '', sub = details.subcategory || '', desc = details.description || '';
      // Official Creative Studio ZIP uploads are always Market-facing.
      const catalogSurface = 'market';
      const imgNames = details.images || [], sizes = details.sizeVariations || [];
      if (!name) errors.push('Missing name'); if (!price || price <= 0) errors.push('Invalid price'); if (!desc) errors.push('Missing description');
      const catResult = zipValidateCategory(cat, sub, catalogSurface);
      if (!catResult.ok) errors.push(catResult.error);
      const imgFiles = [];
      if (imgNames.length === 0) errors.push('No images'); else if (imgNames.length > 10) errors.push('Max 10 images');
      else { for (const img of imgNames) { if (data.files[img]) imgFiles.push({ name: img, entry: data.files[img] }); else errors.push(`"${img}" not found`); } }
      zipProducts.push({ folder, name, price, catId: catResult.ok ? catResult.catId : '', subId: catResult.ok ? catResult.subId : '', catalogSurface, catLabel: catResult.ok ? catResult.catLabel : cat, subLabel: catResult.ok ? catResult.subLabel : sub, desc, ingredients: details.ingredients || '', benefits: details.otherBenefits || '', legalities: details.legalities || '', sizes, imgCount: imgFiles.length, imgFiles, errors, status: errors.length ? 'error' : 'ready' });
    }
    renderZipPreview();
  } catch (e) { document.getElementById('zipPreview').innerHTML = `<div class="empty-state"><div class="emoji"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg></div><h3>Failed to parse ZIP</h3><p>${esc(e.message)}</p></div>`; }
}
function renderZipPreview() {
  const ready = zipProducts.filter(p => p.status === 'ready').length, errs = zipProducts.length - ready;
  let html = `<div class="cs-section" style="margin-top:20px"><h3><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect></svg> Preview — ${zipProducts.length} products</h3>
    <table class="preview-table"><thead><tr><th>Product</th><th>Price</th><th>Category</th><th>Subcategory</th><th>Images</th><th>Status</th></tr></thead><tbody>`;
  for (const p of zipProducts) { html += `<tr><td>${esc(p.name)}</td><td>₱${p.price.toLocaleString()}</td><td>${esc(p.catLabel)}</td><td>${esc(p.subLabel)}</td><td>${p.imgCount}</td><td>${p.status === 'ready' ? '<span class="status-ok"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg> Ready</span>' : '<span class="status-error">⚠ ' + esc(p.errors.join(', ')) + '</span>'}</td></tr>`; }
  html += `</tbody></table><button class="btn btn-approve" onclick="confirmZipUpload()" ${ready===0?'disabled':''}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg> Confirm Upload (${ready})</button>`;
  if (errs > 0) html += ` <span style="color:var(--orange);font-size:13px">⚠ ${errs} skipped</span>`;
  html += `</div>`; document.getElementById('zipPreview').innerHTML = html;
}
async function confirmZipUpload() {
  const ready = zipProducts.filter(p => p.status === 'ready'); if (!ready.length) return;
  document.getElementById('zipPreview').innerHTML = '<div class="loading-spinner">Uploading...</div>';
  let success = 0, failed = 0;
  for (const p of ready) {
    try {
      const imgUrls = [];
      for (let i = 0; i < p.imgFiles.length; i++) { const f = p.imgFiles[i], blob = await f.entry.async('blob'), ext = f.name.split('.').pop() || 'jpg', path = `filkart/${Date.now()}_${i}_${Math.random().toString(36).slice(2,6)}.${ext}`; const { error } = await sb.storage.from('partner-products').upload(path, blob, { contentType: `image/${ext}`, upsert: true }); if (!error) { const { data } = sb.storage.from('partner-products').getPublicUrl(path); if (data?.publicUrl) imgUrls.push(data.publicUrl); } }
      const row = { name: p.name, price: p.price, description: p.desc, category: p.catId, subcategory: p.subId, catalog_surface: 'market', image_url: imgUrls.length ? JSON.stringify(imgUrls) : '', source: 'filkart', ingredients: p.ingredients, benefits: p.benefits, legalities: p.legalities, sizes: JSON.stringify(p.sizes), partner_name: 'FilKart', is_active: true, share_earn_eligible: false, share_earn_category_id: null, share_earn_subcategory_id: null };
      await sb.from('products').insert(row);
      success++;
    } catch { failed++; }
  }
  document.getElementById('zipPreview').innerHTML = `<div class="import-result"><div class="result-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg></div><h3>Import Complete</h3><p><span class="success-count">${success}</span> uploaded.</p>${failed?`<p style="color:var(--red)">${failed} failed.</p>`:''}<button class="btn btn-view" style="margin-top:16px" onclick="csMode='zip';renderTab()">Upload More</button></div>`;
}

// ── SINGLE PRODUCT UPLOAD (persistent form) ──────────────────────────────────
function renderSingleUpload(el) {
  const f = formState;
  formState.catalogSurface = formState.catalogSurface || 'market';
  el.innerHTML = `<div class="upload-form"><h3>Single Product Upload</h3>
    <div class="form-row"><label>Product Images (max 10) *</label>
      <div class="upload-area" onclick="document.getElementById('singleImgs').click()"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg> Click to select images<input type="file" id="singleImgs" multiple accept="image/*" onchange="addSingleImages()"></div>
      <div id="singlePrev" class="uploaded-images"></div></div>
    <div class="form-row"><label>Product Name *</label><input id="s_name" value="${esc(f.name)}" oninput="formState.name=this.value"></div>
    <div class="form-row-inline">
      <div class="form-row"><label>Price (₱) *</label><input id="s_price" type="number" step="0.01" value="${f.price}" oninput="formState.price=this.value"></div>
      <div class="form-row"><label>General Stock Qty</label><input id="s_stock" type="number" step="1" value="${f.stockQty}" oninput="formState.stockQty=this.value" placeholder="Leave empty if variants have stock"></div>
      <div class="form-row"><label>Origin / Ship From</label><input id="s_origin" value="${esc(f.origin)}" oninput="formState.origin=this.value" placeholder="e.g. Batangas City"></div>
    </div>
    <div class="form-row"><label>Product Variants</label>
      <div id="variantsContainer">${renderVariantsUI()}</div>
      <button class="btn btn-view" onclick="addVariant()" style="margin-top:8px">＋ Add Variant</button>
    </div>
    <div class="form-row"><label>Product Destination *</label><select id="s_dest" onchange="formState.catalogSurface=this.value; formState.cat=''; formState.sub=''; renderTab()"><option value="market" ${f.catalogSurface==='market'?'selected':''}>🏪 Market / All Products</option><option value="share_earn" ${f.catalogSurface==='share_earn'?'selected':''}>🤝 Share & Earn</option></select></div>
    <div class="form-row-inline">
      <div class="form-row"><label>Main Category *</label><select id="s_cat" onchange="formState.cat=this.value;document.getElementById('s_sub').innerHTML=subOpts(this.value,'',formState.catalogSurface)">${catOpts(f.cat,formState.catalogSurface)}</select></div>
      <div class="form-row"><label>Subcategory *</label><select id="s_sub" onchange="formState.sub=this.value">${subOpts(f.cat, f.sub, formState.catalogSurface)}</select></div>
    </div>
    <div class="form-row"><label>Description *</label><textarea id="s_desc" oninput="formState.desc=this.value">${esc(f.desc)}</textarea></div>
    <div class="form-row"><label>Ingredients / Materials</label><textarea id="s_ingredients" oninput="formState.ingredients=this.value">${esc(f.ingredients)}</textarea></div>
    <div class="form-row"><label>Other Benefits</label><textarea id="s_benefits" oninput="formState.benefits=this.value">${esc(f.benefits)}</textarea></div>
    <div class="form-row"><label>Legalities / Certifications</label><input id="s_legal" value="${esc(f.legal)}" oninput="formState.legal=this.value"></div>
    <div class="cs-section" style="border:1px solid var(--border);border-radius:12px;padding:16px;margin-top:16px">
      <h4 style="margin:0 0 12px"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg> Product Origin / Ship From</h4>
      <div class="form-row-inline">
        <div class="form-row"><label>Province</label><select id="s_prov" onchange="formState.originProvince=this.value;loadMunicipalities(this.value,'s_muni','')">${provinceOpts(f.originProvince)}</select></div>
        <div class="form-row"><label>Municipality / City</label><select id="s_muni" onchange="formState.originMunicipality=this.value;const c=this.options[this.selectedIndex]?.dataset?.code;if(c)loadBarangays(c,'s_brgy','')"><option value="">Select Province first</option></select></div>
        <div class="form-row"><label>Barangay</label><select id="s_brgy" onchange="formState.originBarangay=this.value"><option value="">Select Municipality first</option></select></div>
      </div>
      <div class="form-row-inline">
        <div class="form-row"><button class="btn btn-view" onclick="openMapPicker('s_lat','s_lng','s_map_prev')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg> Pin Location on Map</button></div>
        <div class="form-row"><button class="btn btn-view" onclick="applyDefaultLocation('s_')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect></svg> Use Default Location</button></div>
        <div class="form-row"><button class="btn btn-view" onclick="formState.originLat=document.getElementById('s_lat').value;formState.originLng=document.getElementById('s_lng').value;saveCurrentAsDefault('s_')">💾 Set as Default</button></div>
      </div>
      <input type="hidden" id="s_lat" value="${f.originLat||''}">
      <input type="hidden" id="s_lng" value="${f.originLng||''}">
      <div id="s_map_prev">${f.originLat ? `<img src="${staticMapUrl(f.originLat,f.originLng)}" style="width:100%;border-radius:10px;margin-top:8px">` : ''}</div>
    </div>
    <div class="form-actions">
      <button class="btn btn-approve" id="singleUploadBtn" onclick="submitSingle(this)">Upload Product</button>
      <button class="btn btn-view" onclick="clearSingleForm()">Clear Form</button>
    </div></div>`;
  renderSinglePreviews();
  // Load municipalities if province was already selected
  if(f.originProvince) loadMunicipalities(f.originProvince, 's_muni', f.originMunicipality).then(() => {
    if(f.originMunicipality) {
      const sel = document.getElementById('s_muni');
      if(sel) { const opt = [...sel.options].find(o => o.value === f.originMunicipality); if(opt?.dataset?.code) loadBarangays(opt.dataset.code, 's_brgy', f.originBarangay); }
    }
  });
}

function renderVariantsUI() {
  const f = formState;
  const imgOpts = f.images.map((u, i) => `<option value="${i}">Image ${i+1}</option>`).join('');
  return f.variants.map((v, i) => `
    <div style="border:1px solid var(--border); padding:10px; border-radius:8px; margin-bottom:10px; position:relative">
      <button onclick="formState.variants.splice(${i},1); renderTab()" style="position:absolute; top:10px; right:10px; background:var(--red); color:#fff; border:none; border-radius:4px; padding:4px 8px; cursor:pointer">✕ Remove</button>
      <div class="form-row-inline" style="margin-right:80px">
        <div class="form-row"><label>Variant Name *</label><input value="${esc(v.name)}" oninput="formState.variants[${i}].name=this.value" placeholder="e.g. Small, Red"></div>
        <div class="form-row"><label>Price (₱)</label><input type="number" step="0.01" value="${v.price||''}" oninput="formState.variants[${i}].price=this.value" placeholder="Default price"></div>
        <div class="form-row"><label>Stock Qty</label><input type="number" step="1" value="${v.stockQty||''}" oninput="formState.variants[${i}].stockQty=this.value" placeholder="Default stock"></div>
      </div>
      <div class="form-row-inline">
        <div class="form-row"><label>Specific Image</label><select onchange="formState.variants[${i}].imageIndex=this.value"><option value="">Default Image</option>
          ${f.images.map((u, j) => `<option value="${j}" ${v.imageIndex==j?'selected':''}>Image ${j+1}</option>`).join('')}
        </select></div>
      </div>
      <div class="form-row" style="margin-bottom:0"><label>Specific Description</label><textarea oninput="formState.variants[${i}].description=this.value" placeholder="Leave blank to use default description" style="height:60px">${esc(v.description||'')}</textarea></div>
    </div>
  `).join('');
}
function addVariant() {
  formState.variants.push({name:'', price:'', stockQty:'', imageIndex:'', description:''});
  renderTab();
}
function addSingleImages() {
  const newFiles = Array.from(document.getElementById('singleImgs').files);
  const total = formState.imgFiles.length + newFiles.length;
  if (total > 10) { alert('Max 10 images total.'); return; }
  newFiles.forEach(f => { formState.imgFiles.push(f); formState.images.push(URL.createObjectURL(f)); });
  renderSinglePreviews();
}
function removeSingleImage(idx) { formState.imgFiles.splice(idx, 1); formState.images.splice(idx, 1); renderSinglePreviews(); }
function renderSinglePreviews() {
  const el = document.getElementById('singlePrev'); if (!el) return;
  el.innerHTML = formState.images.map((u, i) => `<div style="position:relative;display:inline-block"><img src="${u}" style="width:80px;height:80px;object-fit:cover;border-radius:10px"><button onclick="removeSingleImage(${i})" style="position:absolute;top:-6px;right:-6px;width:22px;height:22px;border-radius:11px;background:#ef4444;color:#fff;border:none;cursor:pointer;font-size:12px;font-weight:700">✕</button></div>`).join('');
}
function clearSingleForm() { formState = {name:'',price:'',stockQty:'',cat:'',sub:'',desc:'',ingredients:'',benefits:'',legal:'',sizes:'',origin:'',variantPrices:'',images:[],imgFiles:[],variants:[],catalogSurface:'market',originProvince:'',originMunicipality:'',originBarangay:'',originLat:null,originLng:null,useDefaultLoc:false,setDefaultLoc:false}; phMunicipalities=[]; phBarangays=[]; renderTab(); }
async function submitSingle(btn) {
  const f = formState;
  if (!f.name.trim()) { alert('Product name required.'); return; }
  if (!f.price || Number(f.price) <= 0) { alert('Valid price required.'); return; }
  if (!f.cat) { alert('Select category.'); return; }
  if (!f.sub) { alert('Select subcategory.'); return; }
  if (detectSurface(f.cat) !== f.catalogSurface) { alert('Selected category does not match the product destination.'); return; }
  if (!f.desc.trim()) { alert('Description required.'); return; }
  if (!f.imgFiles.length) { alert('Upload at least 1 image.'); return; }
  if(btn){btn.disabled=true;btn.textContent='Uploading...';}
  try{
    const imgUrls = [];
    for (let i = 0; i < f.imgFiles.length; i++) {
      const file = f.imgFiles[i], ext = file.name.split('.').pop() || 'jpg';
      const path = `filkart/${Date.now()}_${i}_${Math.random().toString(36).slice(2,6)}.${ext}`;
      const { error } = await sb.storage.from('partner-products').upload(path, file, { contentType: file.type, upsert: true });
      if (!error) { const { data } = sb.storage.from('partner-products').getPublicUrl(path); if (data?.publicUrl) imgUrls.push(data.publicUrl); }
    }
    const sizesArr = f.variants.map(v => v.name.trim()).filter(Boolean);
    const variantPrices = f.variants.filter(v => v.name.trim()).map(v => ({
      name: v.name.trim(),
      price: v.price ? Number(v.price) : null,
      stock_quantity: v.stockQty ? Number(v.stockQty) : null,
      image: v.imageIndex !== '' ? imgUrls[v.imageIndex] : null,
      description: v.description.trim() || null
    }));
    
    const shareEligible = f.catalogSurface === 'share_earn';
    const { mainUuid, subUuid } = shareEligible ? resolveShareEarnUuids(f.cat, f.sub) : { mainUuid: null, subUuid: null };
    const { error } = await sb.from('products').insert({ name: f.name.trim(), price: Number(f.price), stock_quantity: Number(f.stockQty) || 0, description: f.desc.trim(), category: f.cat, subcategory: f.sub, catalog_surface: f.catalogSurface, image_url: imgUrls.length ? JSON.stringify(imgUrls) : '', source: 'filkart', ingredients: f.ingredients, benefits: f.benefits, legalities: f.legal, sizes: JSON.stringify(sizesArr), partner_name: 'FilKart', is_active: true, share_earn_eligible: shareEligible, share_earn_category_id: mainUuid, share_earn_subcategory_id: subUuid, origin: f.origin.trim() || null, variant_prices: variantPrices.length ? JSON.stringify(variantPrices) : null, origin_province: f.originProvince || null, origin_municipality: f.originMunicipality || null, origin_barangay: f.originBarangay || null, origin_lat: f.originLat ? parseFloat(f.originLat) : null, origin_lng: f.originLng ? parseFloat(f.originLng) : null }).select();
    if (error) throw error;
    clearSingleForm(); toast('Product uploaded!');
    csMode = 'uploaded'; renderTab();
  }catch(e){
    toast('Upload failed: '+e.message,'error');
    if(btn){btn.disabled=false;btn.textContent='Upload Product';}
  }
}

// ── UPLOADED PRODUCTS (Product Management) ───────────────────────────────────
let upTab = 'filkart', upSearch = '', upCatFilter = '', upSubFilter = '', selectedIds = new Set();
async function renderUploadedProducts(el) {
  el.innerHTML = '<div class="loading-spinner">Loading products...</div>';
  const [{ data: fkProds }, { data: ppProds }] = await Promise.all([
    sb.from('products').select('*').eq('source', 'filkart').eq('is_active', true).order('created_at', { ascending: false }),
    sb.from('products').select('*').eq('source', 'partner').eq('is_active', true).order('created_at', { ascending: false })
  ]);
  const filkart = fkProds || [], partner = ppProds || [];
  const list = upTab === 'filkart' ? filkart : partner;
  const filterSurface = upTab === 'filkart' ? 'market' : undefined;
  let filtered = list.filter(p => {
    if (upSearch && !p.name?.toLowerCase().includes(upSearch.toLowerCase())) return false;
    if (upCatFilter && p.category !== upCatFilter) return false;
    if (upSubFilter && p.subcategory !== upSubFilter) return false;
    return true;
  });
  selectedIds = new Set();
  el.innerHTML = `
    <div class="cs-tabs" style="margin-bottom:16px">
      <button class="cs-tab ${upTab==='filkart'?'active':''}" onclick="upTab='filkart';upSearch='';upCatFilter='';upSubFilter='';renderTab()">Official FilKart (${filkart.length})</button>
      <button class="cs-tab ${upTab==='partner'?'active':''}" onclick="upTab='partner';upSearch='';upCatFilter='';upSubFilter='';renderTab()">Kart Partner (${partner.length})</button>
    </div>
    <div style="display:flex;gap:10px;margin-bottom:16px;flex-wrap:wrap;align-items:center">
      <input style="flex:1;min-width:200px;padding:10px 14px;border-radius:10px;background:var(--bg);color:var(--text);border:1px solid var(--border);font-size:14px" placeholder="Search products..." value="${esc(upSearch)}" oninput="upSearch=this.value">
      <select style="padding:10px;border-radius:10px;background:var(--bg);color:var(--text);border:1px solid var(--border)" onchange="upCatFilter=this.value;upSubFilter='';renderTab()">${catOpts(upCatFilter, filterSurface)}</select>
      <select style="padding:10px;border-radius:10px;background:var(--bg);color:var(--text);border:1px solid var(--border)" onchange="upSubFilter=this.value;renderTab()">${subOpts(upCatFilter, upSubFilter, filterSurface)}</select>
      <button class="btn btn-view" onclick="upSearch='';upCatFilter='';upSubFilter='';renderTab()">Clear</button>
      <button class="btn btn-reject" onclick="deleteSelected()">🗑 Delete Selected</button>
    </div>
    ${filtered.length === 0 ? '<div class="empty-state"><div class="emoji">📭</div><h3>No products found</h3></div>' :
    `<table class="preview-table"><thead><tr><th><input type="checkbox" onchange="toggleAll(this.checked)"></th><th>Product</th><th>Price</th><th>Category</th><th>Status</th><th>Actions</th></tr></thead><tbody>
    ${filtered.map(p => `<tr><td><input type="checkbox" data-id="${p.id}" onchange="toggleSelect('${p.id}',this.checked)"></td><td>${esc(p.name)}</td><td>₱${Number(p.price).toLocaleString('en-PH',{minimumFractionDigits:2})}</td><td>${esc(catLabel(p.category))}</td><td>${p.is_active?'<span class="status-ok">Active</span>':'<span class="status-error">Inactive</span>'}</td><td style="display:flex;gap:6px"><button class="btn btn-view" style="padding:6px 12px;font-size:11px" onclick="editProduct('${p.id}','${upTab}')">✏️</button><button class="btn btn-reject" style="padding:6px 12px;font-size:11px" onclick="deleteSingleProduct('${p.id}')">🗑</button></td></tr>`).join('')}
    </tbody></table>`}`;
}
function toggleSelect(id, checked) { checked ? selectedIds.add(id) : selectedIds.delete(id); }
function toggleAll(checked) { document.querySelectorAll('[data-id]').forEach(cb => { cb.checked = checked; toggleSelect(cb.dataset.id, checked); }); }
async function removeProductSafely(id) {
  const { error: delErr } = await sb.from('products').delete().eq('id', id);
  if (!delErr) return { mode: 'deleted' };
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
    return { mode: 'deactivated' };
  }
  throw delErr;
}
async function deleteSingleProduct(id) {
  if (!confirm('Delete this product? It will be permanently removed from Market.')) return;
  try {
    const result = await removeProductSafely(id);
    if (result.mode === 'deleted') toast('Product permanently deleted.');
    else toast('Product is linked to orders, so it was hidden from Market instead.');
  } catch(e) {
    console.error('Delete error:', e);
    toast('Delete failed: ' + (e.message||'Unknown error'), 'error');
  }
  renderTab();
}
async function deleteSelected() {
  if (!selectedIds.size) { alert('No products selected.'); return; }
  if (!confirm(`Permanently delete ${selectedIds.size} product(s)?`)) return;
  const count = selectedIds.size;
  let errors = 0, deleted = 0, deactivated = 0;
  for (const id of selectedIds) {
    try {
      const result = await removeProductSafely(id);
      if (result.mode === 'deleted') deleted++;
      else deactivated++;
    } catch (error) {
      console.error('Delete error for', id, error);
      errors++;
    }
  }
  selectedIds.clear();
  if (errors) toast(`${deleted} deleted, ${deactivated} hidden, ${errors} failed.`, 'warn');
  else toast(`${deleted} deleted, ${deactivated} hidden from Market.`);
  renderTab();
}
let editFormState = null;
async function editProduct(id, source) {
  const { data: p } = await sb.from('products').select('*').eq('id', id).single();
  if (!p) return;
  const sizesArr = parseJSON(p.sizes);
  let vps = p.variant_prices;
  if(typeof vps === 'string') try { vps = JSON.parse(vps); } catch {}
  let variants = Array.isArray(vps) && vps.length > 0 ? vps : sizesArr.map(name => ({name, price:null, image:null, description:null, stock_quantity:null}));
  
  let images = [];
  if (p.image_url) {
     if(typeof p.image_url==='string' && p.image_url.startsWith('[')) {
       try { images = JSON.parse(p.image_url); } catch {}
     } else { images = [p.image_url]; }
  }

  let normalizedCat = p.category;
  let normalizedSub = p.subcategory;
  editFormState = { id, source: (p.source || source || 'filkart'), name: p.name, price: p.price, stockQty: p.stock_quantity || 0, desc: p.description, ingredients: p.ingredients, benefits: p.benefits, legal: p.legalities, cat: normalizedCat, sub: normalizedSub, catalogSurface: p.catalog_surface || detectSurface(p.category) || 'market', origin: p.origin, variants, existingImages: images, newImgFiles: [], newImages: [], originProvince: p.origin_province||'', originMunicipality: p.origin_municipality||'', originBarangay: p.origin_barangay||'', originLat: p.origin_lat||null, originLng: p.origin_lng||null };
  renderEditModal();
}

function renderEditModal() {
  const f = editFormState;
  const p = f;
  const allImages = [...f.existingImages, ...f.newImages];
  
  const imgHtml = f.existingImages.map((u,i) => `<div style="position:relative;display:inline-block;margin:4px"><img src="${u}" style="width:80px;height:80px;object-fit:cover;border-radius:10px"><button onclick="editFormState.existingImages.splice(${i},1); renderEditModal()" style="position:absolute;top:-6px;right:-6px;width:22px;height:22px;border-radius:11px;background:#ef4444;color:#fff;border:none;cursor:pointer;font-size:12px;font-weight:700">✕</button></div>`).join('') +
    f.newImages.map((u,i) => `<div style="position:relative;display:inline-block;margin:4px"><img src="${u}" style="width:80px;height:80px;object-fit:cover;border-radius:10px;border:2px solid #1B5E20"><button onclick="editFormState.newImages.splice(${i},1); editFormState.newImgFiles.splice(${i},1); renderEditModal()" style="position:absolute;top:-6px;right:-6px;width:22px;height:22px;border-radius:11px;background:#ef4444;color:#fff;border:none;cursor:pointer;font-size:12px;font-weight:700">✕</button></div>`).join('');

  const variantHtml = f.variants.map((v, i) => `
    <div style="border:1px solid var(--border); padding:10px; border-radius:8px; margin-bottom:10px; position:relative">
      <button onclick="editFormState.variants.splice(${i},1); renderEditModal()" style="position:absolute; top:10px; right:10px; background:var(--red); color:#fff; border:none; border-radius:4px; padding:4px 8px; cursor:pointer">✕ Remove</button>
      <div class="form-row-inline" style="margin-right:80px">
        <div class="form-row"><label>Variant Name *</label><input value="${esc(v.name)}" oninput="editFormState.variants[${i}].name=this.value" placeholder="e.g. Small"></div>
        <div class="form-row"><label>Price (₱)</label><input type="number" step="0.01" value="${v.price !== null && v.price !== undefined ? v.price : ''}" oninput="editFormState.variants[${i}].price=this.value" placeholder="Default price"></div>
        <div class="form-row"><label>Stock Qty</label><input type="number" step="1" value="${v.stock_quantity !== null && v.stock_quantity !== undefined ? v.stock_quantity : ''}" oninput="editFormState.variants[${i}].stock_quantity=this.value" placeholder="Default stock"></div>
      </div>
      <div class="form-row-inline">
        <div class="form-row"><label>Specific Image</label><select onchange="editFormState.variants[${i}].image=this.value"><option value="">Default Image</option>
          ${allImages.map((u, j) => `<option value="${u}" ${v.image===u?'selected':''}>Image ${j+1}</option>`).join('')}
        </select></div>
      </div>
      <div class="form-row" style="margin-bottom:0"><label>Specific Description</label><textarea oninput="editFormState.variants[${i}].description=this.value" placeholder="Leave blank to use default description" style="height:60px">${esc(v.description||'')}</textarea></div>
    </div>
  `).join('');

  document.getElementById('modalBody').innerHTML = `
    <h2 style="margin-bottom:20px">✏️ Edit: ${esc(p.name)}</h2>
    
    <div class="form-row"><label>Product Images (max 10) *</label>
      <div class="upload-area" onclick="document.getElementById('editImgs').click()"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg> Click to add images<input type="file" id="editImgs" multiple accept="image/*" onchange="addEditImages()"></div>
      <div class="uploaded-images">${imgHtml}</div>
    </div>

    <div class="modal-field"><label>Product Name</label><input id="e_name" value="${esc(p.name)}" oninput="editFormState.name=this.value"></div>
    <div class="form-row-inline" style="margin-bottom:15px">
      <div class="form-row" style="margin-bottom:0"><label>Price (₱)</label><input id="e_price" type="number" step="0.01" value="${p.price}" oninput="editFormState.price=this.value"></div>
      <div class="form-row" style="margin-bottom:0"><label>General Stock Qty</label><input id="e_stock" type="number" step="1" value="${p.stockQty}" oninput="editFormState.stockQty=this.value"></div>
    </div>
    <div class="modal-field"><label>Description</label><textarea id="e_desc" oninput="editFormState.desc=this.value">${esc(p.desc||'')}</textarea></div>
    
    <div class="form-row"><label>Product Variants</label>
      <div>${variantHtml}</div>
      <button class="btn btn-view" onclick="addEditVariant()" style="margin-top:8px">＋ Add Variant</button>
    </div>

    <div class="modal-field"><label>Ingredients / Materials</label><textarea id="e_ingredients" oninput="editFormState.ingredients=this.value">${esc(p.ingredients||'')}</textarea></div>
    <div class="modal-field"><label>Other Benefits</label><textarea id="e_benefits" oninput="editFormState.benefits=this.value">${esc(p.benefits||'')}</textarea></div>
    <div class="modal-field"><label>Legalities</label><input id="e_legal" value="${esc(p.legal||'')}" oninput="editFormState.legal=this.value"></div>
    <div class="modal-field"><label>Origin / Ship From</label><input id="e_origin" value="${esc(p.origin||'')}" oninput="editFormState.origin=this.value"></div>
    <div style="border:1px solid var(--border);border-radius:12px;padding:16px;margin:16px 0">
      <h4 style="margin:0 0 12px"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg> Product Origin Location</h4>
      <div class="form-row-inline">
        <div class="form-row"><label>Province</label><select id="e_prov" onchange="editFormState.originProvince=this.value;loadMunicipalities(this.value,'e_muni','')">${provinceOpts(f.originProvince)}</select></div>
        <div class="form-row"><label>Municipality / City</label><select id="e_muni" onchange="editFormState.originMunicipality=this.value;const c=this.options[this.selectedIndex]?.dataset?.code;if(c)loadBarangays(c,'e_brgy','')"><option value="">Select Province first</option></select></div>
        <div class="form-row"><label>Barangay</label><select id="e_brgy" onchange="editFormState.originBarangay=this.value"><option value="">Select Municipality first</option></select></div>
      </div>
      <div class="form-row-inline">
        <div class="form-row"><button class="btn btn-view" type="button" onclick="openMapPicker('e_lat','e_lng','e_map_prev')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg> Pin Location</button></div>
        <div class="form-row"><button class="btn btn-view" type="button" onclick="applyDefaultLocation('e_')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect></svg> Use Default</button></div>
        <div class="form-row"><button class="btn btn-view" type="button" onclick="editFormState.originLat=document.getElementById('e_lat').value;editFormState.originLng=document.getElementById('e_lng').value;saveCurrentAsDefault('e_')">💾 Set Default</button></div>
      </div>
      <input type="hidden" id="e_lat" value="${f.originLat||''}">
      <input type="hidden" id="e_lng" value="${f.originLng||''}">
      <div id="e_map_prev">${f.originLat ? `<img src="${staticMapUrl(f.originLat,f.originLng)}" style="width:100%;border-radius:10px;margin-top:8px">` : ''}</div>
    </div>
    <div class="select-wrap" style="margin-bottom:12px"><label>Product Destination</label><select id="e_dest" onchange="editFormState.catalogSurface=this.value;editFormState.cat='';editFormState.sub='';renderEditModal()"><option value="market" ${f.catalogSurface==='market'?'selected':''}>🏪 Market / All Products</option><option value="share_earn" ${f.catalogSurface==='share_earn'?'selected':''}>🤝 Share & Earn</option></select></div>
    <div class="select-wrap"><label>Main Category</label><select id="e_cat" onchange="editFormState.cat=this.value;document.getElementById('e_sub').innerHTML=subOpts(this.value,'',editFormState.catalogSurface)">${catOpts(p.cat,f.catalogSurface)}</select></div>
    <div class="select-wrap"><label>Subcategory</label><select id="e_sub" onchange="editFormState.sub=this.value">${subOpts(p.cat, p.sub, f.catalogSurface)}</select></div>
    
    <div style="display:flex;gap:10px;margin-top:20px">
      <button class="btn btn-approve" id="saveEditBtn" onclick="saveEditProduct()">💾 Save Changes</button>
      <button class="btn btn-view" onclick="closeModal()">Cancel</button>
    </div>`;
  document.getElementById('productModal').classList.remove('hidden');
}

function addEditImages() {
  const newFiles = Array.from(document.getElementById('editImgs').files);
  const total = editFormState.existingImages.length + editFormState.newImgFiles.length + newFiles.length;
  if (total > 10) { alert('Max 10 images total.'); return; }
  newFiles.forEach(f => { editFormState.newImgFiles.push(f); editFormState.newImages.push(URL.createObjectURL(f)); });
  renderEditModal();
}

function addEditVariant() { editFormState.variants.push({name:'', price:'', stock_quantity:'', image:'', description:''}); renderEditModal(); }

async function saveEditProduct() {
  const btn = document.getElementById('saveEditBtn');
  if(btn){btn.disabled=true;btn.textContent='Saving...';}
  try {
    const f = editFormState;
    if(!f.name.trim() || !f.price) throw new Error('Name and Price are required.');
    
    const finalImgUrls = [...f.existingImages];
    for (let i = 0; i < f.newImgFiles.length; i++) {
      const file = f.newImgFiles[i], ext = file.name.split('.').pop() || 'jpg';
      const path = `filkart/${Date.now()}_${i}_${Math.random().toString(36).slice(2,6)}.${ext}`;
      const { error } = await sb.storage.from('partner-products').upload(path, file, { contentType: file.type, upsert: true });
      if (!error) { const { data } = sb.storage.from('partner-products').getPublicUrl(path); if (data?.publicUrl) finalImgUrls.push(data.publicUrl); }
    }
    
    const sizesArr = f.variants.map(v => v.name.trim()).filter(Boolean);
    const variantPrices = f.variants.filter(v => v.name.trim()).map(v => ({
      name: v.name.trim(),
      price: v.price ? Number(v.price) : null,
      stock_quantity: v.stock_quantity !== null && v.stock_quantity !== '' ? Number(v.stock_quantity) : null,
      image: v.image || null,
      description: (v.description && typeof v.description === 'string') ? v.description.trim() || null : null
    }));
    
    const finalSurface = f.catalogSurface || detectSurface(f.cat) || 'market';
    let finalCategory = f.cat;
    let finalSubcategory = f.sub;
    if (detectSurface(finalCategory) !== finalSurface) {
      toast('Selected category does not match the product destination.', 'error');
      if(btn){btn.disabled=false;btn.textContent='💾 Save Changes';}
      return;
    }
    let shareEarnCategoryId = null;
    let shareEarnSubcategoryId = null;
    if (finalSurface === 'share_earn') {
      const { mainUuid, subUuid } = resolveShareEarnUuids(finalCategory, finalSubcategory);
      shareEarnCategoryId = mainUuid;
      shareEarnSubcategoryId = subUuid;
    }

    await sb.from('products').update({
      name: f.name, price: Number(f.price), stock_quantity: Number(f.stockQty) || 0, description: f.desc, ingredients: f.ingredients,
      benefits: f.benefits, legalities: f.legal, category: finalCategory, subcategory: finalSubcategory,
      catalog_surface: finalSurface,
      share_earn_eligible: finalSurface === 'share_earn',
      share_earn_category_id: shareEarnCategoryId,
      share_earn_subcategory_id: shareEarnSubcategoryId,
      sizes: JSON.stringify(sizesArr), variant_prices: variantPrices.length ? JSON.stringify(variantPrices) : null,
      image_url: finalImgUrls.length ? JSON.stringify(finalImgUrls) : '',
      origin: f.origin, origin_province: f.originProvince||null, origin_municipality: f.originMunicipality||null,
      origin_barangay: f.originBarangay||null, origin_lat: f.originLat?parseFloat(f.originLat):null, origin_lng: f.originLng?parseFloat(f.originLng):null
    }).eq('id', f.id);
    
    closeModal(); toast('Product updated successfully!'); renderTab();
  } catch(e) {
    toast('Update failed: '+e.message, 'error');
    if(btn){btn.disabled=false;btn.textContent='💾 Save Changes';}
  }
}
