// Decodes a CDP Page.captureScreenshot JSON response (base64) into a PNG file.
// Usage: node decode.js <input.json> <output.png>
const fs = require('fs');
const [, , inPath, outPath] = process.argv;
const raw = JSON.parse(fs.readFileSync(inPath, 'utf8'));
const data = raw.data || (raw.result && raw.result.data);
if (!data) {
  console.error('No image data found. Top-level keys:', Object.keys(raw));
  process.exit(1);
}
fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
console.log('wrote', outPath, fs.statSync(outPath).size, 'bytes');
