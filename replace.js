const fs = require('fs');
const path = require('path');

const filesToUpdate = [
  'public/index.html',
  'public/shop.html',
  'public/producto.html',
  'public/descubrimiento.html',
  'public/js/main.js',
  'public/js/descubrimiento.js'
];

filesToUpdate.forEach(file => {
  const filePath = path.join(__dirname, file);
  if (!fs.existsSync(filePath)) return;

  let content = fs.readFileSync(filePath, 'utf8');

  // Replace Colección -> Catálogo
  content = content.replace(/Colección/g, 'Catálogo');
  content = content.replace(/colección/g, 'catálogo');
  content = content.replace(/COLECCIÓN/g, 'CATÁLOGO');

  // Replace Bolsa -> Carrito
  content = content.replace(/Bolsa/g, 'Carrito');
  content = content.replace(/bolsa/g, 'carrito');
  content = content.replace(/BOLSA/g, 'CARRITO');

  // Comenzar perfilado -> Descubre tu Fragancia
  content = content.replace(/Comenzar perfilado/g, 'Descubre tu Fragancia');

  // Update background of descubrimiento olfativo
  content = content.replace(/<section class="py-32 bg-bf-vapor">([\s\S]*?Descubrimiento Olfativo)/g, '<section class="py-32 bg-[#0B132B] text-white">$1');

  // Also change the text color of the h2 in that section if it's black
  // We'll just let Tailwind handle it if we add text-white to the section. Wait, if it has explicit text-bf-black we need to remove it.
  content = content.replace(/bg-\[\#0B132B\] text-white">([\s\S]*?)text-bf-black/g, 'bg-[#0B132B] text-white">$1text-white');

  // Add elegant gold to the button
  content = content.replace(/href="\/descubrimiento" class="inline-block px-12 py-4 bg-bf-black text-bf-white/g, 'href="/descubrimiento" class="inline-block px-12 py-4 bg-[#D4AF37] text-white hover:bg-[#B5952F]');

  // Product prices in dark red
  // In main.js
  if (file === 'public/js/main.js') {
    content = content.replace(/<p class="text-xs font-bold">\$\$\{Number/g, '<p class="text-xs font-bold text-[#8B0000]">$${Number');
    // For related products
    content = content.replace(/<p class="text-sm font-bold mt-2">\$\$\{Number/g, '<p class="text-sm font-bold mt-2 text-[#8B0000]">$${Number');
  }

  // In index.html where it might be hardcoded initially or template
  if (file === 'public/producto.html') {
    content = content.replace(/<p id="prod-price" class="text-xl font-bold">/g, '<p id="prod-price" class="text-xl font-bold text-[#8B0000]">');
  }

  fs.writeFileSync(filePath, content);
  console.log('Updated ' + file);
});
