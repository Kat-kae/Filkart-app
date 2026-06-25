function initLatestUpdatesTab(sb) {
  let container = null;
  let updatesList = [];
  let currentView = 'list'; // 'list' | 'form'
  let editingId = null;
  let uploading = false;
  
  const state = {
    title: '',
    content: '',
    header_image_url: '',
    expiry_date: '',
    status: 'draft'
  };

  async function fetchUpdates() {
    try {
      const { data, error } = await sb.from('latest_updates').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      updatesList = data || [];
      if (currentView === 'list') renderList();
    } catch (e) {
      console.error('Fetch Updates Error:', e);
      toast('Failed to load updates', 'error');
    }
  }

  function handleAdd() {
    currentView = 'form';
    editingId = null;
    state.title = '';
    state.content = '';
    state.header_image_url = '';
    state.expiry_date = '';
    state.status = 'draft';
    renderForm();
  }

  function handleEdit(id) {
    const item = updatesList.find(u => u.id === id);
    if (!item) return;
    currentView = 'form';
    editingId = id;
    state.title = item.title;
    state.content = item.content;
    state.header_image_url = item.header_image_url;
    // Format timestamp for datetime-local input
    let d = '';
    if (item.expiry_date) {
      const date = new Date(item.expiry_date);
      // "YYYY-MM-DDThh:mm"
      d = new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    }
    state.expiry_date = d;
    state.status = item.status;
    renderForm();
  }

  async function handleDelete(id) {
    if (!confirm('Are you sure you want to delete this update?')) return;
    try {
      const { error } = await sb.from('latest_updates').delete().eq('id', id);
      if (error) throw error;
      toast('Update deleted', 'success');
      fetchUpdates();
    } catch (e) {
      toast('Failed to delete', 'error');
    }
  }

  async function handleTogglePublish(id, currentStatus) {
    try {
      const item = updatesList.find(u => u.id === id);
      if (currentStatus !== 'published') {
        // Validate before publishing directly from list
        if (!item.title || !item.content || !item.header_image_url || !item.expiry_date) {
          toast('Cannot publish: Missing required fields (Edit to fix)', 'error');
          return;
        }
        if (new Date(item.expiry_date) <= new Date()) {
          toast('Cannot publish: Expiry date is in the past', 'error');
          return;
        }
        const { error } = await sb.from('latest_updates').update({ status: 'published', published_at: new Date().toISOString() }).eq('id', id);
        if (error) throw error;
        toast('Update published!', 'success');
      } else {
        const { error } = await sb.from('latest_updates').update({ status: 'unpublished' }).eq('id', id);
        if (error) throw error;
        toast('Update unpublished!', 'success');
      }
      fetchUpdates();
    } catch (e) {
      toast('Status change failed', 'error');
    }
  }

  async function handleImageUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    uploading = true;
    renderForm(); // re-render to show uploading state
    
    try {
      const ext = file.name.split('.').pop() || 'jpg';
      const path = `updates/${Date.now()}_${Math.random().toString(36).slice(2,8)}.${ext}`;
      const { error } = await sb.storage.from('partner-products').upload(path, file, { contentType: file.type, upsert: true });
      if (error) throw error;
      
      const { data } = sb.storage.from('partner-products').getPublicUrl(path);
      state.header_image_url = data.publicUrl;
      toast('Image uploaded', 'success');
    } catch (err) {
      console.error(err);
      toast('Upload failed', 'error');
    } finally {
      uploading = false;
      renderForm();
    }
  }

  async function handleSave(publish = false) {
    const title = document.getElementById('lu-title').value.trim();
    const content = document.getElementById('lu-content').value.trim();
    const expiry = document.getElementById('lu-expiry').value;
    
    state.title = title;
    state.content = content;
    state.expiry_date = expiry;
    
    if (publish) {
      if (!title) return toast('Please add a title.', 'error');
      if (!content) return toast('Please add article content.', 'error');
      if (!state.header_image_url) return toast('Please upload a header image.', 'error');
      if (!expiry) return toast('Please select an expiry date.', 'error');
      if (new Date(expiry) <= new Date()) return toast('Expiry date must be a future date.', 'error');
      state.status = 'published';
    } else {
      if (!state.status || state.status === 'published') {
        state.status = 'draft';
      }
    }

    try {
      const payload = {
        title: state.title,
        content: state.content,
        header_image_url: state.header_image_url,
        expiry_date: state.expiry_date ? new Date(state.expiry_date).toISOString() : null,
        status: state.status,
        updated_at: new Date().toISOString()
      };
      
      if (publish) {
        payload.published_at = new Date().toISOString();
      }

      if (editingId) {
        const { error } = await sb.from('latest_updates').update(payload).eq('id', editingId);
        if (error) throw error;
        toast('Update saved', 'success');
      } else {
        const { error } = await sb.from('latest_updates').insert([payload]);
        if (error) throw error;
        toast('New update created', 'success');
      }
      currentView = 'list';
      fetchUpdates();
    } catch (e) {
      console.error(e);
      toast('Failed to save update', 'error');
    }
  }

  function renderList() {
    if (!container) return;
    
    let html = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 20px;">
        <h2 style="margin:0">All Latest Updates</h2>
        <button class="btn btn-primary" id="lu-add-btn">＋ Create New Update</button>
      </div>
    `;

    if (updatesList.length === 0) {
      html += `<div class="empty-state"><div class="emoji">📰</div><h3>No updates found</h3><p>Create your first announcement or article.</p></div>`;
    } else {
      html += `<div class="table-container"><table class="admin-table">
        <thead>
          <tr>
            <th>Thumbnail</th>
            <th>Title</th>
            <th>Author</th>
            <th>Status</th>
            <th>Expiry Date</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
      `;
      
      updatesList.forEach(u => {
        let isExpired = false;
        if (u.expiry_date && new Date(u.expiry_date) < new Date()) {
          isExpired = true;
        }
        
        let statusBadge = '';
        if (isExpired) {
          statusBadge = `<span class="badge badge-gray">Expired</span>`;
        } else if (u.status === 'published') {
          statusBadge = `<span class="badge badge-green">Published</span>`;
        } else if (u.status === 'unpublished') {
          statusBadge = `<span class="badge badge-yellow">Unpublished</span>`;
        } else {
          statusBadge = `<span class="badge badge-gray">Draft</span>`;
        }

        html += `
          <tr>
            <td>
              ${u.header_image_url ? `<img src="${u.header_image_url}" style="width: 60px; height: 40px; object-fit: cover; border-radius: 4px;">` : 'No Image'}
            </td>
            <td><strong style="font-size:14px">${u.title}</strong></td>
            <td>${u.author}</td>
            <td>${statusBadge}</td>
            <td>${u.expiry_date ? new Date(u.expiry_date).toLocaleString('en-PH', { month:'short', day:'numeric', year:'numeric', hour:'2-digit', minute:'2-digit' }) : '-'}</td>
            <td>
              <div style="display:flex; gap: 8px;">
                <button class="btn btn-sm btn-outline lu-edit-btn" data-id="${u.id}">Edit</button>
                ${(!isExpired && u.status === 'published') ? 
                  `<button class="btn btn-sm btn-outline lu-toggle-btn" data-id="${u.id}" data-status="${u.status}">Unpublish</button>` : 
                  `<button class="btn btn-sm btn-primary lu-toggle-btn" data-id="${u.id}" data-status="${u.status}">Publish</button>`
                }
                <button class="btn btn-sm btn-danger lu-del-btn" data-id="${u.id}">Delete</button>
              </div>
            </td>
          </tr>
        `;
      });
      html += `</tbody></table></div>`;
    }
    
    container.innerHTML = html;

    // Attach events
    document.getElementById('lu-add-btn')?.addEventListener('click', handleAdd);
    document.querySelectorAll('.lu-edit-btn').forEach(b => {
      b.addEventListener('click', (e) => handleEdit(e.target.dataset.id));
    });
    document.querySelectorAll('.lu-toggle-btn').forEach(b => {
      b.addEventListener('click', (e) => handleTogglePublish(e.target.dataset.id, e.target.dataset.status));
    });
    document.querySelectorAll('.lu-del-btn').forEach(b => {
      b.addEventListener('click', (e) => handleDelete(e.target.dataset.id));
    });
  }

  function renderForm() {
    if (!container) return;
    
    const html = `
      <div style="max-width: 800px; margin: 0 auto; background: var(--bg-card); padding: 24px; border-radius: 12px; border: 1px solid var(--border);">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 24px;">
          <h2 style="margin:0">${editingId ? 'Edit Update' : 'Create Latest Update'}</h2>
          <button class="btn btn-outline" id="lu-back-btn">← Back to List</button>
        </div>

        <div style="margin-bottom: 20px;">
          <label style="display:block; font-weight:600; margin-bottom: 8px;">Header Image (Required)</label>
          ${state.header_image_url ? `
            <div style="margin-bottom: 12px; position: relative; width: fit-content;">
              <img src="${state.header_image_url}" style="max-width: 100%; height: 200px; object-fit: cover; border-radius: 8px;">
              <button id="lu-remove-img" style="position: absolute; top: -10px; right: -10px; background: #DC2626; color: #fff; border:none; border-radius: 50%; width:24px; height:24px; cursor:pointer;">✕</button>
            </div>
          ` : `
            <div style="padding: 30px; border: 2px dashed var(--border); border-radius: 8px; text-align: center; margin-bottom: 12px; background: var(--bg-body);">
              ${uploading ? 'Uploading...' : 'No image uploaded.'}
            </div>
          `}
          <input type="file" id="lu-img-upload" accept="image/*" style="display: ${uploading ? 'none' : 'block'};">
        </div>

        <div style="margin-bottom: 20px;">
          <label style="display:block; font-weight:600; margin-bottom: 8px;">Title</label>
          <input type="text" id="lu-title" class="login-input" placeholder="Enter article title..." value="${esc(state.title)}">
        </div>

        <div style="margin-bottom: 20px;">
          <label style="display:block; font-weight:600; margin-bottom: 8px;">Author</label>
          <input type="text" class="login-input" value="FilKart" disabled style="background: var(--bg-body); cursor: not-allowed;">
          <small style="color:var(--muted)">Author is locked to FilKart by default.</small>
        </div>

        <div style="margin-bottom: 20px;">
          <label style="display:block; font-weight:600; margin-bottom: 8px;">Content / Article</label>
          <textarea id="lu-content" class="login-input" rows="12" placeholder="Write the full announcement, news, or event details here...">${esc(state.content)}</textarea>
        </div>

        <div style="margin-bottom: 24px;">
          <label style="display:block; font-weight:600; margin-bottom: 8px;">Expiry Date</label>
          <input type="datetime-local" id="lu-expiry" class="login-input" value="${state.expiry_date}">
          <small style="color:var(--muted)">After this date, the update will automatically stop showing on the mobile app.</small>
        </div>

        <div style="display:flex; gap: 12px; justify-content: flex-end; border-top: 1px solid var(--border); padding-top: 20px;">
          <button class="btn btn-outline" id="lu-save-draft">Save as Draft</button>
          <button class="btn btn-primary" id="lu-publish">Publish Update</button>
        </div>
      </div>
    `;

    container.innerHTML = html;

    // Attach events
    document.getElementById('lu-back-btn')?.addEventListener('click', () => { currentView = 'list'; fetchUpdates(); });
    document.getElementById('lu-img-upload')?.addEventListener('change', handleImageUpload);
    document.getElementById('lu-remove-img')?.addEventListener('click', () => { state.header_image_url = ''; renderForm(); });
    document.getElementById('lu-save-draft')?.addEventListener('click', () => handleSave(false));
    document.getElementById('lu-publish')?.addEventListener('click', () => handleSave(true));
  }

  return {
    render: (element) => {
      container = element;
      fetchUpdates();
    }
  };
}
