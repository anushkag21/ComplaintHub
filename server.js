const express  = require('express');
const mysql    = require('mysql2');
const cors     = require('cors');
const fs       = require('fs');
const { google } = require('googleapis');

// Google Sheets config
const SHEET_ID   = '1PZLldqZhXVdzlDnFjbpmct4lvrdl8YizQ4W-Alewh8I';
const SHEET_NAME = 'Sheet1';
const CREDS_PATH = __dirname + '/credentials.json';

let sheetsClient = null;
try {
  const auth = new google.auth.GoogleAuth({
    keyFile: CREDS_PATH,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });
  sheetsClient = google.sheets({ version: 'v4', auth });
  console.log('📊  Google Sheets connected');
} catch (e) {
  console.warn('⚠️  Google Sheets not connected:', e.message);
}

async function appendToSheet(row) {
  if (!sheetsClient) return;
  try {
    await sheetsClient.spreadsheets.values.append({
      spreadsheetId: SHEET_ID,
      range: SHEET_NAME + '!A:J',
      valueInputOption: 'RAW',
      resource: { values: [row] },
    });
    console.log('📊  Row added to Google Sheets');
  } catch (e) {
    console.warn('⚠️  Sheets append failed:', e.message);
  }
}

const app  = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname)); // BUG FIX: was path.join(__dirname,'..') which served the parent folder

const db = mysql.createConnection({
  host:     'localhost',
  user:     'root',
  password: 'mysql123',
  database: 'complaint_db'
});

db.connect((err) => {
  if (err) { console.error('❌ MySQL connection failed:', err.message); process.exit(1); }
  console.log('✅  Connected to MySQL database: complaint_db');
  db.query(`ALTER TABLE complaints ADD COLUMN IF NOT EXISTS complaint_id VARCHAR(20)`, () => {});
  db.query(`ALTER TABLE complaints ADD COLUMN IF NOT EXISTS bank_name VARCHAR(100) DEFAULT ''`, () => {});
  db.query(`ALTER TABLE complaints ADD COLUMN IF NOT EXISTS card_number VARCHAR(25) DEFAULT ''`, () => {});
  db.query(`ALTER TABLE complaints ADD COLUMN IF NOT EXISTS priority ENUM('High','Medium','Low') DEFAULT 'Low'`, () => {});
  db.query(`ALTER TABLE complaints ADD COLUMN IF NOT EXISTS sentiment ENUM('Angry','Neutral','Happy') DEFAULT 'Neutral'`, () => {});
  db.query(`ALTER TABLE complaints MODIFY COLUMN status ENUM('Pending','In Progress','Resolved') NOT NULL DEFAULT 'Pending'`, () => {});
});

function detectPriority(description) {
  const text = description.toLowerCase();
  const high   = ['fraud','unauthorized','stolen','hacked','deducted','scam','blocked','emergency','charges without','money gone'];
  const medium = ['delay','late','slow','not working','failed','error','issue','problem','transaction failed','not received'];
  if (high.some(k => text.includes(k)))   return 'High';
  if (medium.some(k => text.includes(k))) return 'Medium';
  return 'Low';
}

function detectSentiment(description) {
  const text = description.toLowerCase();
  const angry = ['fraud','cheated','scam','furious','angry','unacceptable','terrible','worst','disgusting','horrible','ridiculous','stolen','outrageous'];
  const happy = ['thank','good','great','happy','satisfied','resolved','appreciate','pleased'];
  if (angry.some(k => text.includes(k))) return 'Angry';
  if (happy.some(k => text.includes(k))) return 'Happy';
  return 'Neutral';
}

function detectType(description, selected) {
  if (selected && selected !== 'Other') return selected;
  const text = description.toLowerCase();
  if (text.includes('credit card') || text.includes('credit')) return 'Credit Card';
  if (text.includes('debit') || text.includes('atm'))          return 'Debit Card';
  if (text.includes('loan') || text.includes('emi'))           return 'Loan';
  return 'Other';
}

function makeComplaintId(id) {
  return `CMP-${new Date().getFullYear()}-${String(id).padStart(4,'0')}`;
}

app.post('/add-complaint', (req, res) => {
  const { customer_name, complaint_type, description, date, status, bank_name, card_number } = req.body;
  if (!customer_name || !description || !date || !status)
    return res.status(400).json({ message: 'All fields are required.' });

  const priority  = detectPriority(description);
  const sentiment = detectSentiment(description);
  const type      = detectType(description, complaint_type);

  db.query(
    `INSERT INTO complaints (customer_name, complaint_type, description, date, status, priority, sentiment, bank_name, card_number) VALUES (?,?,?,?,?,?,?,?,?)`,
    [customer_name, type, description, date, status, priority, sentiment, bank_name || '', card_number || ''],
    (err, result) => {
      if (err) { console.error(err); return res.status(500).json({ message: 'Database error.' }); }
      const cid = makeComplaintId(result.insertId);
      db.query('UPDATE complaints SET complaint_id=? WHERE id=?', [cid, result.insertId], () => {});
      console.log(`✅ ${cid} | ${type} | Priority:${priority} | Sentiment:${sentiment}`);
      // Sync to Google Sheets
      const dateStr = date || '';
      appendToSheet([cid, customer_name, bank_name||'', card_number||'', type, description, dateStr, status, priority, sentiment]);
      res.json({ message: 'Complaint submitted!', complaint_id: cid, priority, sentiment, detected_type: type });
    }
  );
});

app.get('/complaints', (req, res) => {
  let sql = 'SELECT * FROM complaints WHERE 1=1';
  const p = [];
  if (req.query.status)         { sql += ' AND status=?';         p.push(req.query.status); }
  if (req.query.complaint_type) { sql += ' AND complaint_type=?'; p.push(req.query.complaint_type); }
  if (req.query.priority)       { sql += ' AND priority=?';       p.push(req.query.priority); }
  if (req.query.date_from)      { sql += ' AND date>=?';          p.push(req.query.date_from); }
  if (req.query.date_to)        { sql += ' AND date<=?';          p.push(req.query.date_to); }
  sql += ' ORDER BY id DESC';
  db.query(sql, p, (err, rows) => {
    if (err) return res.status(500).json({ message: 'Database error.' });
    res.json(rows);
  });
});

app.patch('/complaints/:id/status', (req, res) => {
  const { status } = req.body;
  if (!['Pending','In Progress','Resolved'].includes(status))
    return res.status(400).json({ message: 'Invalid status.' });
  db.query('UPDATE complaints SET status=? WHERE id=?', [status, req.params.id], (err) => {
    if (err) return res.status(500).json({ message: 'Database error.' });
    res.json({ message: 'Status updated!' });
  });
});

app.get('/stats', (req, res) => {
  const queries = {
    total:      'SELECT COUNT(*) as c FROM complaints',
    pending:    'SELECT COUNT(*) as c FROM complaints WHERE status="Pending"',
    inprogress: 'SELECT COUNT(*) as c FROM complaints WHERE status="In Progress"',
    resolved:   'SELECT COUNT(*) as c FROM complaints WHERE status="Resolved"',
    high:       'SELECT COUNT(*) as c FROM complaints WHERE priority="High"',
    medium:     'SELECT COUNT(*) as c FROM complaints WHERE priority="Medium"',
    low:        'SELECT COUNT(*) as c FROM complaints WHERE priority="Low"',
  };
  const out = {}; let done = 0;
  Object.entries(queries).forEach(([k,sql]) => {
    db.query(sql, (err, rows) => {
      out[k] = rows[0].c;
      if (++done === Object.keys(queries).length) res.json(out);
    });
  });
});

app.get('/export-csv', (req, res) => {
  db.query('SELECT complaint_id, customer_name, bank_name, card_number, complaint_type, description, date, status, priority, sentiment, created_at FROM complaints ORDER BY id DESC', (err, rows) => {
    if (err) return res.status(500).json({ message: 'Database error.' });
    const header = 'complaint_id,customer_name,bank_name,card_number,complaint_type,description,date,status,priority,sentiment,created_at\n';
    const csvRows = rows.map(r =>
      [r.complaint_id, r.customer_name, r.bank_name, r.card_number, r.complaint_type,
       `"${(r.description||'').replace(/"/g,'""')}"`,
       r.date ? r.date.toISOString().split('T')[0] : '',
       r.status, r.priority, r.sentiment,
       r.created_at ? r.created_at.toISOString() : ''
      ].join(',')
    );
    const csv = header + csvRows.join('\n');
    // Write to file for Tableau static access
    fs.writeFileSync(__dirname + '/complaints.csv', csv);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="complaints.csv"');
    res.send(csv);
    console.log(`📊 CSV exported: ${rows.length} rows`);
  });
});

app.listen(PORT, () => {
  console.log(`\n🚀  Server: http://localhost:${PORT}`);
  console.log(`    User form:  index.html`);
  console.log(`    Admin:      admin.html\n`);
});