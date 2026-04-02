// Patches react-dom.development.js to fix Next.js 14 bug:
// "Cannot read properties of null (reading 'removeChild')" in unmountHoistable
// Fixed in Next.js 15 / React 18.3.1
const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../node_modules/next/dist/compiled/react-dom/cjs/react-dom.development.js');
if (!fs.existsSync(filePath)) { process.exit(0); }

const content = fs.readFileSync(filePath, 'utf8');
const old = 'function unmountHoistable(instance) {\n  instance.parentNode.removeChild(instance);\n}';
const patched = 'function unmountHoistable(instance) {\n  instance.parentNode && instance.parentNode.removeChild(instance);\n}';

if (content.includes(old)) {
  fs.writeFileSync(filePath, content.replace(old, patched));
  console.log('✅ react-dom.development.js patched (unmountHoistable null-check)');
} else if (content.includes(patched)) {
  console.log('✅ react-dom.development.js already patched');
} else {
  console.log('⚠️  react-dom.development.js: patch target not found (may be a different version)');
}
