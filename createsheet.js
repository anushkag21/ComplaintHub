const {google} = require('googleapis');
const auth = new google.auth.GoogleAuth({
  keyFile: './credentials.json',
  scopes: ['https://www.googleapis.com/auth/spreadsheets','https://www.googleapis.com/auth/drive.file'],
});
const sheets = google.sheets({version:'v4', auth});
sheets.spreadsheets.create({
  resource: {
    properties: { title: 'ComplaintHub Live Data' },
    sheets: [{ properties: { title: 'Sheet1' } }]
  }
}).then(r => {
  console.log('SUCCESS! New Sheet ID:', r.data.spreadsheetId);
  console.log('URL: https://docs.google.com/spreadsheets/d/' + r.data.spreadsheetId);
}).catch(e => console.log('ERROR:', e.message));
