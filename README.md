# WhatsApp → PDF (Public Audit Backend)

This is a **minimal backend** used by https://whatsapptopdf.vercel.app to turn a WhatsApp `.txt` export into a PDF.

- **No database**
- **No chat content stored**
- Temp upload file is deleted right after the response
- PDF generated in-memory via Puppeteer and streamed back

## Run locally

```bash
npm install
npm start
# => http://127.0.0.1:8080
