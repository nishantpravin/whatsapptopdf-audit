# WhatsApp to PDF — Public Audit Repo

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Made for Privacy](https://img.shields.io/badge/Privacy-First-informational.svg)](#privacy)

**Live demo:** https://whatsapptopdf.vercel.app  
**Backend (Render):** https://whatsapptopdf-backend.onrender.com

This repo provides **auditable source** and documentation for how the service works:
- Parses a **local WhatsApp .txt export**
- Sends it to the backend to create a **styled PDF** (Chromium/Puppeteer)
- **No databases. No analytics. No third-party uploads.** Files are removed after processing

> The private repo contains deployment configs and CI, but the **core code paths are here** for public review.

---

## How Privacy is Enforced

- No DB calls, no cloud storage buckets
- Uploads directory is **ephemeral**; files are deleted after requests complete
- Only the generated PDF is streamed back; we don't keep copies
- Logs show **counts/timestamps only**, never message bodies

See [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md) for detailed information.

## Run Locally

### Backend
```bash
cd backend
npm install
# Optional: install a headless Chrome that Puppeteer can use
npx puppeteer browsers install chrome
npm start
# Server listens on PORT (default 8080)
```

### Frontend
```bash
cd ../frontend
npm install
# Point the UI at your local backend
set NEXT_PUBLIC_API_BASE=http://127.0.0.1:8080  # (Windows PowerShell)
npm run dev
```

## API Endpoints

- `POST /api/export/preview` – Returns HTML preview (no file stored)
- `POST /api/export/pdf-stream` – Streams PDF buffer (Puppeteer)
- `POST /api/export/pdf` – Writes PDF to `/generated`, returns `/files/...` URL, then cleans up

See `backend/src/routes/export.js` and `backend/src/utils/pdf.js` in this repo for implementation details.

## Key Features

- **Privacy-First**: No data storage, immediate file cleanup
- **Auditable Code**: Core functionality is open source
- **Simple Architecture**: Stateless design with minimal dependencies
- **Secure Processing**: File type validation, size limits, sandboxed execution

## File Structure

```
├── backend/
│   ├── package.json
│   ├── src/
│   │   ├── server.js
│   │   ├── routes/
│   │   │   └── export.js
│   │   └── utils/
│   │       └── pdf.js
├── PRIVACY.md
├── SECURITY.md
├── LICENSE
└── README.md
```

## Dependencies

### Backend
- **Express**: Web framework
- **Puppeteer**: PDF generation via headless Chrome
- **Multer**: File upload handling
- **CORS**: Cross-origin resource sharing

## Security Features

- File type validation (`.txt` only)
- File size limits (max 10MB)
- Automatic cleanup of temporary files
- No persistent storage
- Sandboxed Puppeteer execution

## Contributing

This is a public audit repository. If you find any privacy or security concerns, please:

1. Open a GitHub Issue
2. Submit a Pull Request with fixes
3. Contact us through the repository

## License

MIT — see [LICENSE](LICENSE) for details.

---

**Made with privacy in mind** 🔒
