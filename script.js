// Auth guard — redirect to login if not logged in as customer
const role = sessionStorage.getItem('role');
if (!role) { window.location.href = 'login.html'; }

// Show customer name in header
const custName = sessionStorage.getItem('customer_name');
const greeting = document.getElementById('userGreeting');
if (custName && greeting) greeting.textContent = '👋 ' + custName;

// Pre-fill customer name from login
const nameInput = document.getElementById('customerName');
if (custName && nameInput) nameInput.value = custName;

function logout() { sessionStorage.clear(); }

// Date setup
const dateInput = document.getElementById('complaintDate');
dateInput.value = new Date().toISOString().split('T')[0];
dateInput.max   = new Date().toISOString().split('T')[0];

// Card number auto-formatter (adds spaces every 4 digits)
const cardInput = document.getElementById('cardNumber');
cardInput.addEventListener('input', () => {
  let val = cardInput.value.replace(/\D/g, '').substring(0, 16);
  cardInput.value = val.match(/.{1,4}/g)?.join(' ') || val;
});

// Char counter + live priority detection
const descArea  = document.getElementById('description');
const charCount = document.getElementById('charCount');
const ppBadge   = document.getElementById('ppBadge');

const highWords   = ['fraud','unauthorized','stolen','hacked','deducted','scam','blocked','emergency','money gone','without my knowledge'];
const mediumWords = ['delay','late','slow','not working','failed','error','issue','problem','transaction failed','not received'];

function liveDetect(text) {
  const t = text.toLowerCase();
  if (highWords.some(k => t.includes(k)))   return 'High';
  if (mediumWords.some(k => t.includes(k))) return 'Medium';
  if (t.length > 5) return 'Low';
  return null;
}

descArea.addEventListener('input', () => {
  const len = descArea.value.length;
  charCount.textContent = `${len} / 500`;
  charCount.style.color = len > 450 ? '#c0392b' : '';
  if (len > 500) descArea.value = descArea.value.substring(0, 500);
  const p = liveDetect(descArea.value);
  if (p) {
    ppBadge.className = 'pp-badge priority-' + p.toLowerCase();
    ppBadge.textContent = p === 'High' ? '🔴 High Priority' : p === 'Medium' ? '🟡 Medium Priority' : '🟢 Low Priority';
  } else {
    ppBadge.className = 'pp-badge';
    ppBadge.textContent = 'Start typing...';
  }
});

function showErr(id, errId, msg) { document.getElementById(id).classList.add('invalid'); document.getElementById(errId).textContent = msg; }
function clearErr(id, errId)     { document.getElementById(id).classList.remove('invalid'); document.getElementById(errId).textContent = ''; }

function validate(data) {
  let ok = true;
  clearErr('customerName','nameErr'); clearErr('complaintDate','dateErr');
  clearErr('description','descErr'); clearErr('bankName','bankErr'); clearErr('cardNumber','cardErr');
  if (!data.customer_name.trim() || data.customer_name.trim().length < 2) { showErr('customerName','nameErr','Please enter a valid name.'); ok = false; }
  if (!data.bank_name.trim()) { showErr('bankName','bankErr','Please enter your bank name.'); ok = false; }
  const rawCard = data.card_number.replace(/\s/g,'');
  if (!rawCard || rawCard.length < 13 || rawCard.length > 16 || !/^\d+$/.test(rawCard)) { showErr('cardNumber','cardErr','Please enter a valid card number (13-16 digits).'); ok = false; }
  if (!data.date) { showErr('complaintDate','dateErr','Please select a date.'); ok = false; }
  if (!data.description.trim() || data.description.trim().length < 10)   { showErr('description','descErr','Please describe your complaint (min 10 chars).'); ok = false; }
  return ok;
}

document.getElementById('complaintForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  document.getElementById('successMsg').classList.add('hidden');
  document.getElementById('errorMsg').classList.add('hidden');
  const data = {
    customer_name:  document.getElementById('customerName').value,
    complaint_type: document.getElementById('complaintType').value,
    bank_name:      document.getElementById('bankName').value,
    card_number:    document.getElementById('cardNumber').value,
    description:    descArea.value,
    date:           document.getElementById('complaintDate').value,
    status:         'Pending',
  };
  if (!validate(data)) return;
  const btn = document.getElementById('submitBtn');
  btn.disabled = true;
  document.querySelector('.btn-text').classList.add('hidden');
  document.getElementById('btnLoader').classList.remove('hidden');
  try {
    const res    = await fetch('http://localhost:3000/add-complaint', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(data) });
    const result = await res.json();
    if (res.ok) {
      document.getElementById('complaintIdDisplay').textContent = result.complaint_id;
      const pb = document.getElementById('priorityBadge');
      pb.textContent = result.priority + ' Priority';
      pb.className = 'priority-badge priority-' + result.priority.toLowerCase();
      const sb = document.getElementById('sentimentBadge');
      sb.textContent = result.sentiment === 'Angry' ? '😡 Angry' : result.sentiment === 'Happy' ? '😊 Happy' : '😐 Neutral';
      document.getElementById('typeDetected').textContent = '📂 ' + result.detected_type;
      document.getElementById('successMsg').classList.remove('hidden');
      document.getElementById('complaintForm').reset();
      if (custName) nameInput.value = custName;
      dateInput.value = new Date().toISOString().split('T')[0];
      document.getElementById('bankName').value = '';
      document.getElementById('cardNumber').value = '';
      charCount.textContent = '0 / 500';
      ppBadge.className = 'pp-badge';
      ppBadge.textContent = 'Start typing...';
      document.getElementById('successMsg').scrollIntoView({ behavior:'smooth' });
    } else {
      document.getElementById('errorText').textContent = result.message;
      document.getElementById('errorMsg').classList.remove('hidden');
    }
  } catch {
    document.getElementById('errorText').textContent = 'Cannot connect to server. Make sure backend is running on port 3000.';
    document.getElementById('errorMsg').classList.remove('hidden');
  } finally {
    btn.disabled = false;
    document.querySelector('.btn-text').classList.remove('hidden');
    document.getElementById('btnLoader').classList.add('hidden');
  }
});

['customerName','bankName','cardNumber','complaintDate','description'].forEach(id => {
  const m = { customerName:'nameErr', bankName:'bankErr', cardNumber:'cardErr', complaintDate:'dateErr', description:'descErr' };
  document.getElementById(id).addEventListener('input', () => clearErr(id, m[id]));
});