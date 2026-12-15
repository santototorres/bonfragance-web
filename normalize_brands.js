// normalize_brands.js
require('dotenv').config();
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

async function main() {
  console.log('Connecting to database...');
  const pool = mysql.createPool(process.env.DATABASE_URL);
  
  const productosDir = path.join(__dirname, 'public', 'productos');
  if (!fs.existsSync(productosDir)) {
    console.error(`Directory not found: ${productosDir}`);
    process.exit(1);
  }

  try {
    // 1. Get unique brand names from DB
    const [rows] = await pool.query('SELECT DISTINCT brand FROM `Product`');
    const dbBrands = rows.map(r => r.brand).filter(Boolean);
    
    console.log(`Found ${dbBrands.length} unique brands in database.`);
    
    // 2. Read actual folder names in public/productos
    const diskFolders = fs.readdirSync(productosDir).filter(f => {
      return fs.statSync(path.join(productosDir, f)).isDirectory();
    });
    
    console.log(`Found ${diskFolders.length} directories on disk.`);
    
    // 3. Create symlinks
    let symlinksCreated = 0;
    for (const brand of dbBrands) {
      const upperBrand = brand.toUpperCase();
      
      // If the brand matches exactly a folder name, we don't need a symlink
      if (diskFolders.includes(brand)) {
        console.log(`[OK] Brand folder '${brand}' already exists with correct case.`);
        continue;
      }
      
      // Look for a matching uppercase folder on disk
      const matchingDiskFolder = diskFolders.find(f => f.toUpperCase() === upperBrand);
      
      if (matchingDiskFolder) {
        const linkPath = path.join(productosDir, brand);
        const targetPath = matchingDiskFolder; // Relative target for symlink (important)
        
        // Remove existing file/symlink if it exists
        let exists = false;
        try {
          fs.lstatSync(linkPath);
          exists = true;
        } catch (e) {
          // Doesn't exist
        }
        
        if (exists) {
          try {
            fs.unlinkSync(linkPath);
          } catch (e) {
            fs.rmSync(linkPath, { recursive: true, force: true });
          }
        }
        
        // Create the symbolic link brand -> matchingDiskFolder
        console.log(`Creating symlink: '${brand}' -> '${targetPath}'`);
        fs.symlinkSync(targetPath, linkPath, 'dir');
        symlinksCreated++;
      } else {
        console.warn(`[WARN] No folder found for brand '${brand}' (searched for '${upperBrand}')`);
      }
    }
    
    console.log(`Finished. Created ${symlinksCreated} symbolic links.`);
    
  } catch (err) {
    console.error('Error normalizing brands:', err);
  } finally {
    await pool.end();
  }
}

main();
