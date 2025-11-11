/* script.js - improved responsive multi-page logic (blue accent) */
const STORAGE_KEY = 'nc_improved_reports_v1';

/* ---------- generic helpers ---------- */
function loadStore(){
  try { const raw = localStorage.getItem(STORAGE_KEY); return raw ? JSON.parse(raw) : { reports: [] }; }
  catch(e){ console.error('load error', e); return { reports: [] }; }
}
function saveStore(store){ try { localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); } catch(e){ console.error(e); } }
function escapeHtml(s){ return (s||'').replace(/[&<>"']/g, (m)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }

/* ---------- role helpers ---------- */
function verifyRoleOrRedirect(requiredRole, redirectPage){
  const role = localStorage.getItem('nc_role');
  if(role !== requiredRole){
    localStorage.removeItem('nc_role');
    location.href = redirectPage;
  }
}
function logoutAndRedirect(defaultLogin){
  localStorage.removeItem('nc_role');
  location.href = defaultLogin;
}

/* ---------- AI tagging (simple rule-based) ---------- */
function aiTagger(text){
  const rules = [['streetlight','Streetlight'],['light','Streetlight'],['pothole','Pothole'],['hole','Pothole'],['road','Road Issue'],['garbage','Garbage'],['drain','Drainage'],['water','Waterlogging'],['tree','Fallen Tree'],['signal','Traffic Signal']];
  const found = new Set(); const lower = (text||'').toLowerCase();
  rules.forEach(([k,l])=>{ if(lower.includes(k)) found.add(l); });
  if(lower.split(/\s+/).length > 6) found.add('Detailed');
  if(found.size===0) found.add('General');
  return Array.from(found);
}

/* ---------- User page ---------- */
function initUserPage(){
  const store = loadStore();
  const photoInput = document.getElementById('photoInput');
  const descInput = document.getElementById('descInput');
  const btnGetLoc = document.getElementById('btnGetLoc');
  const locDisplay = document.getElementById('locDisplay');
  const btnSubmit = document.getElementById('btnSubmit');
  const photoPreview = document.getElementById('photoPreview');
  const aiTags = document.getElementById('aiTags');
  const myReports = document.getElementById('myReports');

  let lastPhoto = null;
  let lastLoc = null;

  // photo preview
  photoInput.addEventListener('change', (e)=>{
    const f = e.target.files && e.target.files[0];
    if(!f){ lastPhoto = null; photoPreview.innerHTML='No photo'; return; }
    const reader = new FileReader();
    reader.onload = ()=> { lastPhoto = reader.result; photoPreview.innerHTML = `<img src="${reader.result}" style="width:100%;height:100%;object-fit:cover">`; };
    reader.readAsDataURL(f);
  });

  // ai tag live
  descInput.addEventListener('input', ()=> { aiTags.textContent = aiTagger(descInput.value).join(', '); });

  // get location
  btnGetLoc.addEventListener('click', ()=>{
    locDisplay.textContent = 'Locating…';
    if(!navigator.geolocation){ locDisplay.textContent = 'Geolocation not supported'; return; }
    navigator.geolocation.getCurrentPosition(pos=>{
      lastLoc = [pos.coords.latitude, pos.coords.longitude];
      locDisplay.textContent = `Location: ${lastLoc[0].toFixed(5)}, ${lastLoc[1].toFixed(5)}`;
    }, err=>{
      lastLoc = [13.0827,80.2707];
      locDisplay.textContent = 'Location: Chennai (fallback)';
    }, { timeout:8000 });
  });

  // submit
  btnSubmit.addEventListener('click', ()=>{
    const desc = (descInput.value||'').trim();
    if(!desc){ alert('Please enter description'); return; }
    const tags = aiTagger(desc);
    const r = { id: Date.now(), description: desc, tags, photo: lastPhoto, location: lastLoc||[13.0827,80.2707], status: 'Pending', created: Date.now(), notes: '' };
    store.reports.push(r); saveStore(store);
    // reset UI
    descInput.value = ''; aiTags.textContent = '—'; lastPhoto = null; lastLoc = null; photoInput.value = ''; photoPreview.innerHTML='No photo'; locDisplay.textContent='Location: Not set';
    renderUserReports();
    alert('Report submitted (demo). Admin can manage it.');
  });

  function renderUserReports(){
    const arr = loadStore().reports.slice().reverse();
    myReports.innerHTML = '';
    if(arr.length===0){ myReports.innerHTML = '<div class="muted">No reports yet</div>'; return; }
    arr.forEach(r=>{
      const d = document.createElement('div'); d.className='report-item';
      const photoHtml = r.photo ? `<img src="${r.photo}" style="width:100%;height:100%;object-fit:cover">` : '<div class="muted">No photo</div>';
      d.innerHTML = `<div class="thumb">${photoHtml}</div><div class="report-body"><strong>${escapeHtml(r.description)}</strong><div class="muted-sm">${new Date(r.created).toLocaleString()}</div><div class="tags">${r.tags.map(t=>`<span class="tag">${escapeHtml(t)}</span>`).join('')}</div><div style="margin-top:8px"><a class="muted-sm" href="https://www.google.com/maps/search/?api=1&query=${r.location[0]},${r.location[1]}" target="_blank">Open map</a></div></div>`;
      myReports.appendChild(d);
    });
  }

  // initial render
  renderUserReports();
}

/* ---------- Admin page ---------- */
function initAdminPage(){
  const store = loadStore();
  const adminList = document.getElementById('adminList');
  const statTotal = document.getElementById('statTotal');
  const statPending = document.getElementById('statPending');
  const statResolved = document.getElementById('statResolved');
  const filterStatus = document.getElementById('filterStatus');
  const filterTag = document.getElementById('filterTag');

  function render(){
    const s = loadStore();
    statTotal.textContent = s.reports.length;
    statPending.textContent = s.reports.filter(r=>r.status==='Pending').length;
    statResolved.textContent = s.reports.filter(r=>r.status==='Resolved').length;

    const statusFilter = filterStatus ? filterStatus.value : 'all';
    const tagFilter = filterTag ? (filterTag.value||'').toLowerCase().trim() : '';

    const filtered = s.reports.filter(r => (statusFilter==='all' || r.status===statusFilter) && (tagFilter==='' || r.tags.join(' ').toLowerCase().includes(tagFilter)));

    if(filtered.length===0){ adminList.innerHTML = '<div class="muted">No reports</div>'; return; }

    adminList.innerHTML = filtered.map(r=>{
      const photoHtml = r.photo ? `<img src="${r.photo}" width="120" style="border-radius:8px">` : '—';
      return `<div class="card" style="margin-bottom:10px"><div style="display:flex;gap:12px"><div>${photoHtml}</div><div style="flex:1"><strong>${escapeHtml(r.description)}</strong><div class="muted-sm">${new Date(r.created).toLocaleString()}</div><div class="tags" style="margin-top:8px">${r.tags.map(t=>`<span class="tag">${escapeHtml(t)}</span>`).join('')}</div></div><div style="min-width:130px"><label class="muted-sm">Status</label><select data-id="${r.id}" class="status input">${['Pending','In-Progress','Resolved'].map(s=>`<option ${r.status===s?'selected':''}>${s}</option>`).join('')}</select><label class="muted-sm" style="margin-top:8px">Notes</label><textarea data-id="${r.id}" class="input" style="height:70px">${escapeHtml(r.notes||'')}</textarea></div></div></div>`;
    }).join('');

    // attach handlers
    document.querySelectorAll('select.status').forEach(sel=>{
      sel.addEventListener('change', e=>{
        const id = Number(e.target.dataset.id);
        const s = loadStore();
        const rpt = s.reports.find(r=>r.id===id);
        if(rpt){ rpt.status = e.target.value; saveStore(s); render(); }
      });
    });
    document.querySelectorAll('textarea[data-id]').forEach(txt=>{
      txt.addEventListener('change', e=>{
        const id = Number(e.target.dataset.id);
        const s = loadStore();
        const rpt = s.reports.find(r=>r.id===id);
        if(rpt){ rpt.notes = e.target.value; saveStore(s); }
      });
    });
  }

  if(filterStatus) filterStatus.addEventListener('change', render);
  if(filterTag) filterTag.addEventListener('input', render);

  render();
}

/* ---------- expose functions for pages ---------- */
window.verifyRoleOrRedirect = verifyRoleOrRedirect;
window.logoutAndRedirect = logoutAndRedirect;
window.initUserPage = initUserPage;
window.initAdminPage = initAdminPage;
window.loadStore = loadStore;
window.saveStore = saveStore;
