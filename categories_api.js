// Database-driven category trees for admin dashboard
let _marketMains = [];
let _marketSubsByParent = {};
let _shareEarnMains = [];
let _shareEarnSubsByParent = {};
let _labelById = {};
let _seSlugToUuid = {};
let _seUuidToKey = {};
let _categoriesLoaded = false;

function _buildMarketTree(rows) {
  const mains = rows.filter(
    r => !r.parent_id && r.catalog_surface === 'market' && !String(r.id || '').startsWith('se_'),
  );
  const subs = rows.filter(r => r.parent_id);
  _marketMains = mains.map(r => ({ id: r.id, label: r.name, icon: r.icon }));
  _marketSubsByParent = {};
  mains.forEach(m => {
    _marketSubsByParent[m.id] = subs
      .filter(s => s.parent_id === m.id)
      .map(s => ({ id: s.id, label: s.name }));
  });
  rows.forEach(r => { _labelById[r.id] = r.name; });
}

function _buildShareEarnTree(rows) {
  const mains = rows.filter(r => !r.parent_id);
  const subs = rows.filter(r => r.parent_id);
  _shareEarnMains = mains
    .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
    .map(r => ({ id: r.slug || r.id, uuid: r.id, label: r.name, icon: r.icon }));
  _shareEarnSubsByParent = {};
  _seSlugToUuid = {};
  _seUuidToKey = {};
  mains.forEach(m => {
    const key = m.slug || m.id;
    _seSlugToUuid[key] = m.id;
    _seSlugToUuid[m.id] = m.id;
    _seUuidToKey[m.id] = key;
    _shareEarnSubsByParent[key] = subs
      .filter(s => s.parent_id === m.id)
      .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
      .map(s => {
        const sid = s.slug || s.id;
        _seSlugToUuid[sid] = s.id;
        _seSlugToUuid[s.id] = s.id;
        _labelById[sid] = s.name;
        _labelById[s.id] = s.name;
        return { id: sid, uuid: s.id, label: s.name };
      });
    _shareEarnSubsByParent[m.id] = _shareEarnSubsByParent[key];
    _labelById[key] = m.name;
    _labelById[m.id] = m.name;
  });
}

async function loadCategoryTrees() {
  try {
    const { data: marketRows, error: mErr } = await sb
      .from('categories')
      .select('*')
      .eq('catalog_surface', 'market')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });
    if (!mErr && marketRows?.length) _buildMarketTree(marketRows);
  } catch (e) { console.warn('loadCategoryTrees market:', e); }

  try {
    const { data: seRows, error: sErr } = await sb
      .from('share_earn_categories')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });
    if (!sErr && seRows?.length) _buildShareEarnTree(seRows);
  } catch (e) { console.warn('loadCategoryTrees share_earn:', e); }

  _categoriesLoaded = _marketMains.length > 0 || _shareEarnMains.length > 0;
  return _categoriesLoaded;
}

function categoriesReady() { return _categoriesLoaded; }

function getCatsForSurface(surface) {
  if (surface === 'share_earn') return _shareEarnMains;
  if (surface === 'market') return _marketMains;
  // No explicit surface: preserve legacy behavior (show all categories).
  return [..._marketMains, ..._shareEarnMains];
}

function getSubsForCat(catId, surface) {
  if (!catId) return [];
  if (surface === 'share_earn') return _shareEarnSubsByParent[catId] || _shareEarnSubsByParent[_seUuidToKey[catId]] || [];
  if (surface === 'market') return _marketSubsByParent[catId] || [];
  // No explicit surface: resolve from either tree.
  return _marketSubsByParent[catId] || _shareEarnSubsByParent[catId] || _shareEarnSubsByParent[_seUuidToKey[catId]] || [];
}

function catOpts(sel, surface) {
  const cats = getCatsForSurface(surface);
  return '<option value="">Select category</option>' + cats.map(c =>
    `<option value="${c.id}" ${sel === c.id ? 'selected' : ''}>${esc(c.label)}</option>`
  ).join('');
}

function subOpts(catId, sel, surface) {
  const subs = getSubsForCat(catId, surface);
  return '<option value="">Select subcategory</option>' + subs.map(s =>
    `<option value="${s.id}" ${sel === s.id ? 'selected' : ''}>${esc(s.label)}</option>`
  ).join('');
}

function detectSurface(catId) {
  if (!catId) return 'market';
  if (String(catId).startsWith('se_')) return 'share_earn';
  if (_shareEarnMains.some(c => c.id === catId || c.uuid === catId)) return 'share_earn';
  for (const subs of Object.values(_shareEarnSubsByParent)) {
    if (subs.some(s => s.id === catId || s.uuid === catId)) return 'share_earn';
  }
  return 'market';
}


// Override legacy helpers with UUID-aware behavior for mixed slug/UUID datasets.
function catLabel(catId) {
  if (!catId) return '-';
  return _labelById[catId] || catId;
}

function isUuidText(v) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(v || ''));
}

function resolveShareEarnUuids(mainSlug, subSlug) {
  return {
    mainUuid: mainSlug ? (_seSlugToUuid[mainSlug] || (isUuidText(mainSlug) ? mainSlug : null)) : null,
    subUuid: subSlug ? (_seSlugToUuid[subSlug] || (isUuidText(subSlug) ? subSlug : null)) : null,
  };
}

function findMarketCatByLabelOrId(val) {
  if (!val) return null;
  const v = String(val).trim().toLowerCase();
  for (const m of _marketMains) {
    if (m.id === val || m.label.toLowerCase() === v) return m;
  }
  return null;
}

function findSubForMarketCat(catId, val) {
  const subs = _marketSubsByParent[catId] || [];
  if (!val) return null;
  const v = String(val).trim().toLowerCase();
  return subs.find(s => s.id === val || s.label.toLowerCase() === v) || null;
}

function findShareEarnCatByLabelOrId(val) {
  if (!val) return null;
  const v = String(val).trim().toLowerCase();
  for (const m of _shareEarnMains) {
    if (m.id === val || m.uuid === val || m.label.toLowerCase() === v) return m;
  }
  return null;
}

function findSubForShareEarnCat(catId, val) {
  const subs = _shareEarnSubsByParent[catId] || _shareEarnSubsByParent[_seUuidToKey[catId]] || [];
  if (!val) return null;
  const v = String(val).trim().toLowerCase();
  return subs.find(s => s.id === val || s.uuid === val || s.label.toLowerCase() === v) || null;
}

function zipValidateCategory(cat, sub, catalogSurface) {
  const surface = catalogSurface || 'market';
  if (surface === 'share_earn') {
    const catMatch = findShareEarnCatByLabelOrId(cat);
    if (!cat || !catMatch) return { ok: false, error: 'Invalid category' };
    const subMatch = findSubForShareEarnCat(catMatch.id, sub);
    if (!sub || !subMatch) return { ok: false, error: 'Invalid subcategory' };
    return { ok: true, catId: catMatch.id, subId: subMatch.id, catLabel: catMatch.label, subLabel: subMatch.label };
  }
  const catMatch = findMarketCatByLabelOrId(cat);
  if (!cat || !catMatch) return { ok: false, error: 'Invalid category' };
  const subMatch = findSubForMarketCat(catMatch.id, sub);
  if (!sub || !subMatch) return { ok: false, error: 'Invalid subcategory' };
  return { ok: true, catId: catMatch.id, subId: subMatch.id, catLabel: catMatch.label, subLabel: subMatch.label };
}
