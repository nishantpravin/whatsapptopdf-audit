const express = require('express');
const multer = require('multer');
const path = require('path');
const fsSync = require('fs');
const fsp = fsSync.promises;
const pdfGenerator = require('../utils/pdf');

const router = express.Router();

const UPLOAD_DIR = path.join(process.cwd(), 'uploads');
if (!fsSync.existsSync(UPLOAD_DIR)) fsSync.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    try {
      if (!fsSync.existsSync(UPLOAD_DIR)) fsSync.mkdirSync(UPLOAD_DIR, { recursive: true });
      cb(null, UPLOAD_DIR);
    } catch (e) { cb(e); }
  },
  filename: (req, file, cb) => {
    const ts = Date.now();
    const ext = path.extname(file.originalname) || '.txt';
    cb(null, `whatsapp-export-${ts}${ext}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = file.mimetype === 'text/plain' || path.extname(file.originalname).toLowerCase() === '.txt';
    cb(ok ? null : new Error('Only .txt files are allowed'), ok);
  }
});

// -------- Helpers (escape + minimal rich) --------
function esc(s=''){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
function rich(text=''){
  let t = esc(text);
  t = t.replace(/```([\s\S]*?)```/g,(_,c)=>`<pre class="code">${c.replace(/\n/g,'<br>')}</pre>`);
  t = t.replace(/\*([^*]+)\*/g,'<b>$1</b>');
  t = t.replace(/_([^_]+)_/g,'<i>$1</i>');
  t = t.replace(/~([^~]+)~/g,'<s>$1</s>');
  return t.replace(/\n/g,'<br>');
}

// Robust WhatsApp parser
const LINE_RE = /^(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?)\s*(AM|PM|am|pm)?\s*-\s*([^:]+):\s*(.*)$/;

function parseWhatsAppExport(content){
  const lines = content.split(/\r?\n/);
  const messages = [];
  let current = null;
  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    if (!line) continue;
    const m = line.match(LINE_RE);
    if (m) {
      if (current) messages.push(current);
      const [, date, time, ap, sender, msg] = m;
      const timeStr = ap ? `${time} ${ap.toUpperCase()}` : time;
      current = { date: date.trim(), time: timeStr.trim(), sender: sender.trim(), message: (msg||'').trim() };
    } else if (current) {
      current.message += `\n${line}`;
    }
  }
  if (current) messages.push(current);
  for (const msg of messages) {
    if (/<Media omitted>/.test(msg.message)) msg.message = '[Media omitted]';
  }
  return messages;
}

function generateChatHTML(messages, opts={}){
  const chatName = opts.title || 'WhatsApp Chat';
  const meHint = (opts.me || '').trim();
  const watermark = (opts.watermark || '').trim();
  const rows = messages.map((m)=>{
    const sender = String(m.sender || 'Unknown');
    const isMe = /^you$/i.test(sender) || (meHint && sender.toLowerCase()===meHint.toLowerCase());
    const when = `${m.date||''} ${m.time||''}`.trim();
    const text = rich(m.message || '');
    const showSender = !isMe;
    return `
      <div class="msg ${isMe ? 'me':'them'}">
        ${showSender ? `<div class="sender">${esc(sender)}</div>` : ''}
        <div class="bubble">
          <div class="text">${text || '<i>&lt;empty&gt;</i>'}</div>
          <div class="meta">${esc(when)}</div>
        </div>
      </div>
    `;
  }).join('');
  const wm = watermark ? `<div class="watermark">${esc(watermark)}</div>` : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(chatName)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  :root{--bg:#e5ddd5;--me:#dcf8c6;--them:#ffffff;--text:#111827;--muted:#6b7280;--maxw:860px;}
  *{box-sizing:border-box} html,body{margin:0;padding:0;background:var(--bg);color:var(--text);
    font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,"Noto Color Emoji","Apple Color Emoji",sans-serif;line-height:1.45}
  .wrap{max-width:var(--maxw);margin:0 auto;padding:24px 16px 40px}
  .title{text-align:center;margin:8px 0 16px;font-weight:700;letter-spacing:.2px}
  .thread{background:linear-gradient(#e6ded7,#ede6df);border-radius:14px;border:1px solid #e5e7eb;padding:16px 12px;box-shadow:0 8px 20px rgba(0,0,0,.08)}
  .msg{display:flex;flex-direction:column;margin:10px 8px;max-width:78%}
  .msg.them{align-items:flex-start} .msg.me{align-items:flex-end}
  .sender{font-size:12px;color:#0a7c4a;margin:0 8px 4px;font-weight:600}
  .bubble{position:relative;border-radius:8px;padding:10px 72px 10px 12px;background:var(--them);
    border:1px solid rgba(0,0,0,.06);box-shadow:0 1px 1px rgba(0,0,0,.06);word-wrap:break-word;white-space:pre-wrap}
  .msg.me .bubble{background:var(--me)}
  .text{font-size:14.5px}
  .text .code{display:inline-block;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace;background:rgba(0,0,0,.06);padding:4px 6px;border-radius:6px}
  .meta{position:absolute;right:10px;bottom:6px;font-size:11.5px;color:var(--muted);white-space:nowrap}
  .watermark{position:fixed;inset:0;display:grid;place-items:center;pointer-events:none;opacity:.12;font-size:48px;font-weight:800;color:#111827;transform:rotate(-24deg)}
  @media print{body{background:#fff}.thread{background:none!important;box-shadow:none!important;border:none!important;padding:0}.msg{page-break-inside:avoid;break-inside:avoid}.watermark{opacity:.08;font-size:36px}}
</style>
</head>
<body>
  ${wm}
  <div class="wrap">
    <h2 class="title">${esc(chatName)}</h2>
    <div class="thread">
      ${rows || `<div class="bubble" style="max-width:420px">No messages found.</div>`}
    </div>
  </div>
</body>
</html>`;
}

// unified sender
function sendPDF(res, buffer, filename='whatsapp-export.pdf'){
  if (!Buffer.isBuffer(buffer) || buffer.length < 100) throw new Error('Invalid PDF buffer');
  if (buffer.slice(0,4).toString() !== '%PDF') throw new Error('Buffer is not a PDF');
  res.status(200).set({
    'Content-Type':'application/pdf',
    'Content-Length': String(buffer.length),
    'Content-Disposition': `inline; filename="${filename}"`,
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'Pragma': 'no-cache',
    'Expires': '0'
  }).end(buffer, 'binary');
}

// ---------- Routes ----------

// Preview (JSON { html })
router.post('/preview', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const content = await fsp.readFile(req.file.path, 'utf-8');
    const messages = parseWhatsAppExport(content);
    if (messages.length === 0) return res.status(400).json({ error: 'No valid WhatsApp messages found in file' });

    const html = generateChatHTML(messages, {
      title: req.body.chatName || 'WhatsApp Chat',
      watermark: req.body.watermark || '',
      me: req.body.me || ''
    });

    res.json({ html });
  } catch (e) {
    res.status(500).json({ error: 'Failed to process file: ' + e.message });
  } finally {
    // delete upload
    if (req.file) fsp.unlink(req.file.path).catch(()=>null);
  }
});

// PDF Stream (Puppeteer)
router.post('/pdf-stream', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const content = await fsp.readFile(req.file.path, 'utf-8');
    const messages = parseWhatsAppExport(content);
    if (messages.length === 0) return res.status(400).json({ error: 'No valid WhatsApp messages found in file' });

    const html = generateChatHTML(messages, {
      title: req.body.chatName || 'WhatsApp Chat',
      watermark: req.body.watermark || '',
      me: req.body.me || ''
    });

    const buf = await pdfGenerator.generatePDFStream(html);
    sendPDF(res, buf, `whatsapp-export-${Date.now()}.pdf`);
  } catch (e) {
    res.status(500).json({ error: 'Failed to generate PDF: ' + e.message });
  } finally {
    if (req.file) fsp.unlink(req.file.path).catch(()=>null);
  }
});

// File-based (writes to disk then returns URL) — optional in audit
router.post('/pdf', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const content = await fsp.readFile(req.file.path, 'utf-8');
    const messages = parseWhatsAppExport(content);
    if (messages.length === 0) return res.status(400).json({ error: 'No valid WhatsApp messages found in file' });

    const html = generateChatHTML(messages, {
      title: req.body.chatName || 'WhatsApp Chat',
      watermark: req.body.watermark || '',
      me: req.body.me || ''
    });

    const outDir = path.join(__dirname, '..', 'generated');
    if (!fsSync.existsSync(outDir)) fsSync.mkdirSync(outDir, { recursive: true });
    const filename = `whatsapp-export-${Date.now()}.pdf`;
    const outPath = path.join(outDir, filename);

    const result = await pdfGenerator.generatePDFFile(html, outPath);
    res.json({ success: true, url: `/files/${filename}`, size: result.size });
  } catch (e) {
    res.status(500).json({ error: 'Failed to generate PDF file: ' + e.message });
  } finally {
    if (req.file) fsp.unlink(req.file.path).catch(()=>null);
  }
});

module.exports = router;
