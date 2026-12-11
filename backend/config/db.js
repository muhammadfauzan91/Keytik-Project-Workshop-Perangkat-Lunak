const mysql = require('mysql2/promise');
const dotenv = require('dotenv');

dotenv.config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'keytik_db',
  port: parseInt(process.env.DB_PORT, 10) || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  timezone: '+07:00'
});

// Helper untuk test koneksi
const testConnection = async () => {
  try {
    const connection = await pool.getConnection();
    console.log(`[Database] Terhubung ke database MySQL: ${process.env.DB_NAME || 'keytik_db'}`);
    connection.release();
  } catch (error) {
    console.error('[Database] Gagal terhubung ke MySQL:', error.message);
  }
};

module.exports = {
  pool,
  testConnection
};
