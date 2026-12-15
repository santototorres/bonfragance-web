// init_db.js
require('dotenv').config();
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
const https = require('https');

const csvUrl = "https://docs.google.com/spreadsheets/d/e/2PACX-1vR-VqKtu0t48AZKCjqi78OhSWJjGR9iiEu6Hqk0PA_crX5xiPhYABj-sPw3RjHBOc9q2v8qRQyzJw2j/pub?gid=1789816642&single=true&output=csv";

// Helper to download CSV following HTTP redirects
function downloadCsv(url) {
  return new Promise((resolve, reject) => {
    function get(targetUrl) {
      https.get(targetUrl, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          get(res.headers.location);
        } else if (res.statusCode === 200) {
          let data = '';
          res.on('data', (chunk) => data += chunk);
          res.on('end', () => resolve(data));
          res.on('error', (err) => reject(err));
        } else {
          reject(new Error(`Failed to download: Status Code ${res.statusCode}`));
        }
      }).on('error', (err) => reject(err));
    }
    get(url);
  });
}

// Simple CSV parser that handles quotes and commas
function parseCsv(csvText) {
  const lines = csvText.split('\n');
  const result = [];
  for (let line of lines) {
    line = line.trim();
    if (!line) continue;
    
    const row = [];
    let inQuotes = false;
    let currentField = '';
    
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        row.push(currentField.trim());
        currentField = '';
      } else {
        currentField += char;
      }
    }
    row.push(currentField.trim());
    result.push(row);
  }
  return result;
}

function getCol(row, header, colName) {
  const cName = colName.toLowerCase().trim();
  for (let idx = 0; idx < header.length; idx++) {
    if (header[idx].toLowerCase().trim() === cName) {
      return row[idx] ? row[idx].trim() : '';
    }
  }
  return '';
}

function getSimplifiedFamily(raw) {
  if (!raw) return 'Otro';
  const lower = raw.toLowerCase();
  if (lower.includes('floral')) return 'Floral';
  if (lower.includes('oriental') || lower.includes('dulce') || lower.includes('gourmand')) return 'Oriental / Dulce';
  if (lower.includes('madera') || lower.includes('amaderado') || lower.includes('oud') || lower.includes('sándalo')) return 'Amaderado';
  if (lower.includes('fresco') || lower.includes('acuático') || lower.includes('cítrico')) return 'Fresco / Acuático';
  if (lower.includes('especiado') || lower.includes('leather') || lower.includes('cuero')) return 'Especiado';
  return raw;
}

function parseNotes(raw) {
  if (!raw) return [];
  const clean = raw.replace(/"/g, '');
  return clean.split(',').map(n => n.trim()).filter(Boolean);
}

async function main() {
  if (process.env.NODE_ENV === 'production') {
    console.error('❌ BLOQUEADO: init_db.js está desactivado en producción porque ejecuta DELETE FROM Product.');
    process.exit(1);
  }
  if (!process.argv.includes('--allow-destructive-reset')) {
    console.error('❌ BLOQUEADO: init_db.js borra y reinserta toda la tabla Product. Si estás en desarrollo y realmente deseas reinicializar, pasa el flag --allow-destructive-reset.');
    process.exit(1);
  }

  console.log('Connecting to database...');
  const pool = mysql.createPool(process.env.DATABASE_URL);
  
  const productosDir = path.join(__dirname, 'public', 'productos');
  const imageMap = {};
  
  // Scan actual images on server to map their exact filenames and extensions
  console.log('Scanning image files to map extensions...');
  function scanImages(dir) {
    if (!fs.existsSync(dir)) return;
    const items = fs.readdirSync(dir);
    for (const item of items) {
      const fullPath = path.join(dir, item);
      const stat = fs.statSync(fullPath);
      if (stat.isDirectory()) {
        scanImages(fullPath);
      } else {
        const ext = path.extname(item).toLowerCase();
        if (['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
          const filenameWithoutExt = path.basename(item, ext);
          const relativePath = fullPath.replace(path.join(__dirname, 'public'), '').replace(/\\/g, '/');
          imageMap[filenameWithoutExt.toUpperCase().trim()] = relativePath;
        }
      }
    }
  }
  
  scanImages(productosDir);
  console.log(`Mapped ${Object.keys(imageMap).length} images from disk.`);

  try {
    // 1. Create tables
    console.log('Creating tables if they do not exist...');
    
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`Product\` (
        \`id\` VARCHAR(255) PRIMARY KEY,
        \`name\` VARCHAR(255) NOT NULL,
        \`brand\` VARCHAR(255) NOT NULL,
        \`price\` INT NOT NULL,
        \`image\` VARCHAR(255),
        \`isActive\` TINYINT(1) DEFAULT 1,
        \`size\` VARCHAR(50) DEFAULT '100 ml',
        \`type\` VARCHAR(50) DEFAULT 'EDP',
        \`family\` VARCHAR(100),
        \`notes\` JSON,
        \`occasion\` VARCHAR(100),
        \`intensity\` VARCHAR(100),
        \`category\` VARCHAR(100),
        \`featured\` TINYINT(1) DEFAULT 0,
        \`createdAt\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updatedAt\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`Order\` (
        \`id\` VARCHAR(255) PRIMARY KEY,
        \`customerName\` VARCHAR(255) NOT NULL,
        \`customerPhone\` VARCHAR(255),
        \`total\` INT NOT NULL,
        \`status\` VARCHAR(50) DEFAULT 'NUEVA',
        \`createdAt\` DATETIME NOT NULL,
        \`updatedAt\` DATETIME NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`Lead\` (
        \`id\` VARCHAR(255) PRIMARY KEY,
        \`nombre\` VARCHAR(255) NOT NULL,
        \`telefono\` VARCHAR(255),
        \`origen\` VARCHAR(50),
        \`respuestas\` JSON,
        \`perfil\` VARCHAR(100),
        \`productosRecomendados\` JSON,
        \`createdAt\` DATETIME NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 2. Fetch CSV and Populate Products
    console.log('Downloading products from Google Sheets...');
    const csvData = await downloadCsv(csvUrl);
    const rows = parseCsv(csvData);
    const header = rows.shift();
    
    console.log(`Parsed ${rows.length} product rows. Inserting into DB...`);
    
    // Clear existing products to ensure clean import
    await pool.query('DELETE FROM `Product`');
    
    let idCounter = 1;
    for (const row of rows) {
      if (row.length < 5) continue;
      
      const nombre = getCol(row, header, 'Nombre');
      if (!nombre) continue;
      
      const estado = getCol(row, header, 'Estado');
      if (estado) {
        const estadoLower = estado.toLowerCase();
        if (['inactivo', 'no', 'oculto', 'falso'].includes(estadoLower)) {
          continue; 
        }
      }
      
      const marca = getCol(row, header, 'Marca');
      const precioStr = getCol(row, header, 'Precio normal');
      let precio = parseInt(precioStr.replace(/\.|\,/g, '')) || 0;
      if (precio === 0) precio = 250000;
      
      const linkImagen = getCol(row, header, 'Link Imagen');
      let imagePath = '';
      const keyName = nombre.toUpperCase().trim();
      
      if (linkImagen && linkImagen.startsWith('http')) {
        imagePath = linkImagen;
      } else {
        if (imageMap[keyName]) {
          imagePath = imageMap[keyName];
        } else {
          imagePath = `/productos/${marca}/${nombre}.png`;
        }
      }
      
      const id = `prod-${idCounter++}`;
      const size = getCol(row, header, 'Tamaño') || '100 ml';
      const category = getCol(row, header, 'Categorías');
      const family = getSimplifiedFamily(getCol(row, header, 'Familia Olfativa'));
      const occasion = getCol(row, header, 'Ocasión') || 'Todo Ocasión';
      const intensity = getCol(row, header, 'Intensidad') || 'Moderada';
      const type = getCol(row, header, 'Tipo') || 'EDP';
      const notes = parseNotes(getCol(row, header, 'Notas Principales'));
      const featured = (idCounter % 8 === 0) ? 1 : 0;
      
      await pool.query(
        `INSERT INTO \`Product\` (id, name, brand, price, image, isActive, size, type, family, notes, occasion, intensity, category, featured, createdAt, updatedAt) 
         VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
        [id, nombre, marca, precio, imagePath, size, type, family, JSON.stringify(notes), occasion, intensity, category, featured]
      );
    }
    
    console.log(`\nSuccessfully imported ${idCounter - 1} products into database.`);
    
    // 3. Run updates scripts if they exist
    const updateProductsFile = path.join(__dirname, 'update-products.sql');
    if (fs.existsSync(updateProductsFile)) {
      console.log('Executing update-products.sql to refine metadata...');
      const sqlContent = fs.readFileSync(updateProductsFile, 'utf8');
      const statements = sqlContent.split(';').map(s => s.trim()).filter(s => s.length > 0);
      for (const sql of statements) {
        try {
          await pool.query(sql);
        } catch (e) {
          // Some might fail if regex doesn't match perfectly, just log and continue
          console.warn('Query failed: ', sql.substring(0, 100), e.message);
        }
      }
      console.log('Applied update-products.sql updates.');
    }
    
    const updateParfumFile = path.join(__dirname, 'update-type-parfum.sql');
    if (fs.existsSync(updateParfumFile)) {
      console.log('Executing update-type-parfum.sql...');
      const sqlContent = fs.readFileSync(updateParfumFile, 'utf8');
      const statements = sqlContent.split(';').map(s => s.trim()).filter(s => s.length > 0);
      for (const sql of statements) {
        try {
          await pool.query(sql);
        } catch (e) {
          console.warn('Query failed: ', sql.substring(0, 100), e.message);
        }
      }
      console.log('Applied update-type-parfum.sql updates.');
    }

    console.log('Database initialization complete!');
  } catch (error) {
    console.error('Database initialization failed:', error);
  } finally {
    await pool.end();
  }
}

main();
