import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';

const args = process.argv.slice(2);
function arg(name, fallback='') {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
}
const email = arg('email');
const password = arg('password');
const name = arg('name', 'GreenPulse Admin');

if (!email || !password || password.length < 10) {
  console.error('Usage: npm run create-admin -- --email admin@example.com --password StrongPass123! --name "Admin Name"');
  process.exit(1);
}
try {
  const hash = await bcrypt.hash(password, 12);
  await pool.query(
    `INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,'admin')
     ON DUPLICATE KEY UPDATE name=VALUES(name), password_hash=VALUES(password_hash), role='admin'`,
    [name, email.toLowerCase(), hash]
  );
  console.log(`Admin account ready: ${email}`);
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
