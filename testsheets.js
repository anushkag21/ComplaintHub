const { google } = require('googleapis');
const auth = new google.auth.GoogleAuth({
  keyFile: './credentials.json',
  scopes: ['https://www.googleapis.com/auth/spreadsheets'],
});
const sheets = google.sheets({ version: 'v4', auth });
sheets.spreadsheets.values.append({
  spreadsheetId: '1PZLldqZhXVdzlDnFjbpmct4lvrdl8YizQ4W-Alewh8I',
  range: 'Sheet1!A:J',
  valueInputOption: 'RAW',
  resource: { values: [['TEST','TestUser','HDFC','1234','Credit Card','Test','2026-04-26','Pending','High','Angry']] },
}).then(() => console.log('SUCCESS - check your sheet')).catch(e => console.log('ERROR:', e.message));
