const fs = require('fs');
const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool(process.env.DATABASE_URL);

async function run() {
  const text = fs.readFileSync('pdf_dump.txt', 'utf8');
  const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0 && !l.includes('Nombre') && !l.includes('PageBreak') && !l.includes('Page ('));

  let updated = 0;

  for (const line of lines) {
    // Basic extraction
    
    // 1. Popularidad and Notes
    let popularityMatch = line.match(/(Moderno|Clásico|Tendencia|Clásica)\s*$/);
    let typeMatch = line.match(/(EDP|EDT|Parfum|Extrait)\s*$/);
    let popularity = '', type = 'EDP', rest = line;

    if (typeMatch) {
      type = typeMatch[1];
      rest = rest.replace(typeMatch[0], '');
    }
    popularityMatch = rest.match(/(Moderno|Clásico|Tendencia|Clásica)\s*$/);
    if (popularityMatch) {
      popularity = popularityMatch[1];
      rest = rest.replace(popularityMatch[0], '');
    }

    // After removing type and popularity, what's at the end are Notes, Clima, Intensidad, Ocasión + Familia...
    // Actually we can just regex search specifically.

    const occMatch = rest.match(/(Día|Noche|Todo Ocasión)/);
    const occasion = occMatch ? occMatch[1] : '';

    const intenMatch = rest.match(/(Muy Intensa|Intensa|Moderada|Suave)/);
    const intensity = intenMatch ? intenMatch[1] : '';

    const climMatch = rest.match(/(Todo clima|Frío|Caliente)/);
    const clima = climMatch ? climMatch[1] : '';

    const sizeMatch = rest.match(/(\d+ ml)/);
    const size = sizeMatch ? sizeMatch[1] : '';

    const catMatch = rest.match(/(Hombres|Mujeres|Unisex)/);
    const category = catMatch ? catMatch[1] : '';

    let brand = '';
    if (catMatch && sizeMatch) {
      // brand is between category and size
      const inside = rest.substring(rest.indexOf(catMatch[1]) + catMatch[1].length, rest.indexOf(sizeMatch[1])).trim();
      brand = inside;
    }

    // Name is before price. Price is \d+ attached to Category. Let's find category index.
    let name = '';
    if (catMatch) {
      // Find \d+ right before category
      const priceRegex = new RegExp(`(\\d+)${catMatch[1]}`);
      const pm = rest.match(priceRegex);
      if (pm) {
        name = rest.substring(0, pm.index).trim();
      } else {
        const pm2 = rest.match(/\s+(\d+)\s+/);
        if (pm2 && pm2.index < rest.indexOf(catMatch[1])) {
          name = rest.substring(0, pm2.index).trim();
        } else {
          name = rest.split(/\s{2,}/)[0].trim();
        }
      }
    } else {
      name = rest.split(/\s{2,}/)[0].trim();
    }

    // Family is between size and occasion.
    let family = '';
    if (sizeMatch && occMatch) {
      family = rest.substring(rest.indexOf(sizeMatch[1]) + sizeMatch[1].length, rest.indexOf(occMatch[1])).trim();
    }

    // Notes is between clima and the end.
    let notesStr = '';
    if (climMatch) {
      notesStr = rest.substring(rest.indexOf(climMatch[1]) + climMatch[1].length).trim();
    }
    const notesArray = notesStr.split(',').map(n => n.trim());

    if (!name || name === '') continue;

    console.log(`Processing: ${name}`);
    console.log(` -> Size: ${size}, Fam: ${family}, Occ: ${occasion}, Int: ${intensity}, Note: ${notesStr}, Brand: ${brand}, Type: ${type}`);

    // Generate robust SQL updating by matching name
    const escSize = size ? "'" + size + "'" : "NULL";
    const escFam = family ? "'" + family + "'" : "NULL";
    const escOcc = occasion ? "'" + occasion + "'" : "NULL";
    const escInt = intensity ? "'" + intensity + "'" : "NULL";
    const escBrand = brand ? "'" + brand.replace(/'/g, "''") + "'" : "NULL";
    const escType = type ? "'" + type + "'" : "NULL";
    const escNotes = "'" + JSON.stringify(notesArray).replace(/'/g, "''") + "'";
    const escName = "%" + name.replace(/'/g, "''") + "%";
    
    const sqlLine = "UPDATE Product SET size = " + escSize + ", family = " + escFam + ", occasion = " + escOcc + ", intensity = " + escInt + ", brand = " + escBrand + ", type = " + escType + ", notes = " + escNotes + " WHERE name LIKE '" + escName + "';\n";
    fs.appendFileSync('update-products.sql', sqlLine);
    updated++;
  }

  console.log("Finished generating SQL update for " + updated + " products.");
  process.exit(0);
}

run();
