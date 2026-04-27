// Auth guard
if (sessionStorage.getItem('role') !== 'admin') { window.location.href = 'login.html'; }

async function loadStats() {
  try {
    const res  = await fetch('http://localhost:3000/stats');
    const data = await res.json();
    document.getElementById('kTotal').textContent    = data.total      || 0;
    document.getElementById('kHigh').textContent     = data.high       || 0;
    document.getElementById('kPending').textContent  = data.pending    || 0;
    document.getElementById('kProgress').textContent = data.inprogress || 0;
    document.getElementById('kResolved').textContent = data.resolved   || 0;
  } catch { console.error('Could not load stats'); }
}

async function loadComplaints() {
  const params = new URLSearchParams();
  const s = document.getElementById('fStatus').value;
  const t = document.getElementById('fType').value;
  const p = document.getElementById('fPriority').value;
  const df = document.getElementById('fDateFrom').value;
  const dt = document.getElementById('fDateTo').value;
  if (s)  params.append('status', s);
  if (t)  params.append('complaint_type', t);
  if (p)  params.append('priority', p);
  if (df) params.append('date_from', df);
  if (dt) params.append('date_to', dt);

  document.getElementById('loadingMsg').style.display = 'block';
  document.getElementById('complaintsTable').style.display = 'none';
  document.getElementById('emptyMsg').style.display = 'none';

  try {
    const res  = await fetch('http://localhost:3000/complaints?' + params.toString());
    const data = await res.json();

    document.getElementById('loadingMsg').style.display = 'none';
    document.getElementById('tableCount').textContent = `${data.length} complaint${data.length !== 1 ? 's' : ''} found`;

    if (data.length === 0) { document.getElementById('emptyMsg').style.display = 'block'; return; }

    const tbody = document.getElementById('complaintsBody');
    tbody.innerHTML = '';

    data.forEach(c => {
      const sentEmoji = c.sentiment === 'Angry' ? '😡' : c.sentiment === 'Happy' ? '😊' : '😐';
      const sentClass = (c.sentiment || 'neutral').toLowerCase();
      const priClass  = (c.priority  || 'low').toLowerCase();
      const statClass = c.status === 'In Progress' ? 'progress' : (c.status || 'pending').toLowerCase();

      const row = document.createElement('tr');
      // Mask card: show last 4 digits only
      const maskedCard = c.card_number
        ? '**** **** **** ' + c.card_number.replace(/\s/g,'').slice(-4)
        : '—';
      row.innerHTML = `
        <td class="cid-cell">${c.complaint_id || '#' + c.id}</td>
        <td><strong>${c.customer_name}</strong></td>
        <td>${c.bank_name || '—'}</td>
        <td class="card-cell">${maskedCard}</td>
        <td><span class="type-pill">${c.complaint_type}</span></td>
        <td><span class="badge badge-${priClass}">${c.priority || 'Low'}</span></td>
        <td><span class="badge badge-${sentClass}">${sentEmoji} ${c.sentiment || 'Neutral'}</span></td>
        <td>${c.date ? new Date(c.date).toLocaleDateString('en-IN') : '—'}</td>
        <td class="desc-cell" title="${c.description}">${c.description}</td>
        <td><span class="badge badge-${statClass}">${c.status}</span></td>
        <td class="update-cell">
          <select class="status-select" id="sel-${c.id}">
            <option ${c.status==='Pending'?'selected':''}>Pending</option>
            <option ${c.status==='In Progress'?'selected':''}>In Progress</option>
            <option ${c.status==='Resolved'?'selected':''}>Resolved</option>
          </select>
          <button class="update-btn" onclick="updateStatus(${c.id})">Save</button>
          <span class="updated-flash" id="flash-${c.id}"></span>
        </td>`;
      tbody.appendChild(row);
    });

    document.getElementById('complaintsTable').style.display = 'table';
  } catch {
    document.getElementById('loadingMsg').textContent = '❌ Cannot connect to server. Make sure backend is running on port 3000.';
  }
}

async function updateStatus(id) {
  const status = document.getElementById('sel-' + id).value;
  try {
    const res = await fetch(`http://localhost:3000/complaints/${id}/status`, {
      method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ status })
    });
    if (res.ok) {
      const flash = document.getElementById('flash-' + id);
      flash.textContent = '✓ Updated!';
      setTimeout(() => { flash.textContent = ''; loadStats(); loadComplaints(); }, 1500);
    }
  } catch { alert('Could not update. Check server.'); }
}

function resetFilters() {
  ['fStatus','fType','fPriority'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('fDateFrom').value = '';
  document.getElementById('fDateTo').value   = '';
  loadComplaints();
}

loadStats();
loadComplaints();
// BUG FIX: Only auto-refresh if user is not actively editing a status dropdown
setInterval(() => {
  const activeEl = document.activeElement;
  if (activeEl && activeEl.classList.contains('status-select')) return; // skip if editing
  loadStats();
  loadComplaints();
}, 30000);