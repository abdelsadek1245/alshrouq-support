const { PDFParse } = require('pdf-parse');
const fs = require('fs');

async function main() {
  const buf = fs.readFileSync('C:\\Users\\20155\\Downloads\\alshrouq-api-integration.docx[1].pdf');
  const uint8 = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  const p = new PDFParse(uint8);
  await p.load();
  const info = p.getInfo();
  console.log('Info:', JSON.stringify(info));
  
  let allText = '';
  for (let i = 1; i <= 30; i++) {
    try {
      const text = await p.getText(i);
      console.log(`Page ${i}: ${text ? text.length + ' chars' : 'empty'}`);
      if (text) {
        allText += `\n--- PAGE ${i} ---\n${text}`;
      }
    } catch(e) {
      console.log(`Page ${i} error: ${e.message}`);
      break;
    }
  }
  
  fs.writeFileSync('api-docs.txt', allText, 'utf8');
  console.log('Total chars:', allText.length);
  console.log('DONE');
}

main().catch(e => console.error('Error:', e));
