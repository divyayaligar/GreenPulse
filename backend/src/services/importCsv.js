import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import csv from 'csv-parser';
import { pool } from '../config/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const csvPath = path.resolve(__dirname, '../../data/CO2 emissions India.csv');

export async function importStateCsvIfEmpty() {
  const [[row]] = await pool.query('SELECT COUNT(*) AS count FROM state_emissions');
  if (Number(row.count) > 0) {
    console.log(`State dataset already contains ${row.count} records; import skipped.`);
    return;
  }
  if (!fs.existsSync(csvPath)) {
    console.warn(`CSV not found at ${csvPath}. Copy the supplied CSV into backend/data/.`);
    return;
  }

  const records = [];
  await new Promise((resolve, reject) => {
    fs.createReadStream(csvPath)
      .pipe(csv())
      .on('data', r => records.push([
        r.State, Number(r.Year), Number(r.Carbon_Emissions_MtCO2),
        Number(r.GDP_BillionINR), Number(r.Urbanization_Percent),
        Number(r.Energy_Use_TWh)
      ]))
      .on('end', resolve)
      .on('error', reject);
  });

  const valid = records.filter(r => r[0] && r.slice(1).every(Number.isFinite));
  if (!valid.length) throw new Error('CSV contains no valid data rows.');
  await pool.query(
    `INSERT INTO state_emissions
     (state_name, year, carbon_emissions_mtco2, gdp_billion_inr, urbanization_percent, energy_use_twh)
     VALUES ?`, [valid]
  );
  console.log(`Imported ${valid.length} state/year records from CSV.`);
}
