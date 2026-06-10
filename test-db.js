const mysql = require('mysql2/promise');

async function testConnection() {
    try {
        console.log('Mencoba koneksi...');
        
        const connection = await mysql.createConnection({
            host: 'localhost',
            port: 3308,
            user: 'root',
            password: '', // Kalau ada password, isi di sini
            database: 'db_motor',
            authPlugin: 'sha256_password' // Tambahkan ini
        });

        console.log('✅ Koneksi berhasil!');

        const [rows] = await connection.query('SELECT * FROM motors');
        console.log('Data motor:', rows);

        await connection.end();
    } catch (error) {
        console.log('❌ Gagal koneksi!');
        console.log('Error Code:', error.code);
        console.log('Error Number:', error.errno);
    }
}

testConnection();