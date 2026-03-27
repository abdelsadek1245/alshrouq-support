import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import fs from 'fs';

async function main() {
  const data = new Uint8Array(fs.readFileSync('C:\\Users\\20155\\Downloads\\alshrouq-api-integration.docx[1].pdf'));
  const doc = await getDocument({ data }).promise;
  console.log('Pages:', doc.numPages);
  
  let allText = '';
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items.map(item => item.str).join(' ');
    allText += `\n--- PAGE ${i} ---\n${pageText}\n`;
    console.log(`Page ${i}: ${pageText.length} chars`);
  }
  
  fs.writeFileSync('api-docs.txt', allText, 'utf8');
  console.log('Total chars:', allText.length);
  console.log('DONE');
}

main().catch(e => console.error('Error:', e));
