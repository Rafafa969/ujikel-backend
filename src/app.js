const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const fs = require('fs');

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// STATIC UNTUK GAMBAR
const uploadDir = 'uploads';
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);
app.use('/uploads', express.static(uploadDir));

// ROUTES
app.use('/api/auth', require('./src/routes/authRoutes'));
app.use('/api/brands', require('./src/routes/brandRoutes'));
app.use('/api/categories', require('./src/routes/categoryRoutes'));
app.use('/api/products', require('./src/routes/productRoutes'));
app.use('/api/cart', require('./src/routes/cartRoutes'));
app.use('/api/orders', require('./src/routes/orderRoutes'));

app.get('/', (req, res) => res.json({ message: 'MotoParts API Running' }));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server port ${PORT}`));

module.exports = app;