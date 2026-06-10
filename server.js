const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const fs = require('fs');
const path = require('path');

dotenv.config();
const app = express();

// ===== MIDDLEWARE =====
app.use(cors());
// LIMIT 10MB untuk upload gambar
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use('/uploads', express.static('uploads'));

// ===== AUTH =====
app.use('/api/auth', require('./src/routes/authRoutes'));



// ===== PRODUCTS =====
app.use('/api/products', require('./src/routes/productRoutes'));

// ===== EXPORTS =====
app.use('/api/export', require('./src/routes/exportRoutes'));

// ===== CART - GET =====
app.get('/api/cart/:userId', async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    let cart = await prisma.cart.findUnique({
      where: { userId },
      include: { cartItems: { include: { product: true } } }
    });
    
    if (!cart) {
      cart = await prisma.cart.create({
        data: { userId },
        include: { cartItems: true }
      });
    }
    
    res.json({ items: cart.cartItems || [] });
  } catch (error) {
    console.log('Error get cart:', error.message);
    res.json({ items: [] });
  }
});

// ===== CART - ADD =====
app.post('/api/cart/add', async (req, res) => {
  try {
    const { userId, productId, qty, price } = req.body;
    
    const uid = parseInt(userId);
    const pid = parseInt(productId);
    
    const user = await prisma.users.findUnique({ where: { id: uid } });
    if (!user) return res.status(404).json({ message: 'User tidak ditemukan' });
    
    const product = await prisma.products.findUnique({ where: { id: pid } });
    if (!product) return res.status(404).json({ message: 'Produk tidak ditemukan' });
    
    if (product.stock < (qty || 1)) return res.status(400).json({ message: 'Stok tidak cukup' });
    
    let cart = await prisma.cart.findUnique({ where: { userId: uid } });
    if (!cart) {
      cart = await prisma.cart.create({ data: { userId: uid } });
    }
    
    const existing = await prisma.cartItem.findFirst({
      where: { cartId: cart.id, productId: pid }
    });
    
    if (existing) {
      const newQty = existing.qty + (qty || 1);
      if (newQty > product.stock) return res.status(400).json({ message: 'Stok tidak cukup' });
      
      await prisma.cartItem.update({
        where: { id: existing.id },
        data: { qty: newQty }
      });
    } else {
      await prisma.cartItem.create({
        data: { cartId: cart.id, productId: pid, qty: qty || 1, price: price || product.price }
      });
    }
    
    res.json({ message: 'OK' });
  } catch (error) {
    console.log('ERROR:', error.message);
    res.status(500).json({ message: error.message });
  }
});

// ===== CART - UPDATE QTY =====
app.put('/api/cart/:id', async (req, res) => {
  try {
    const { quantity } = req.body;
    await prisma.cartItem.update({
      where: { id: parseInt(req.params.id) },
      data: { qty: quantity }
    });
    res.json({ message: 'OK' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ===== CART - DELETE =====
app.delete('/api/cart/:id', async (req, res) => {
  try {
    await prisma.cartItem.delete({ where: { id: parseInt(req.params.id) } });
    res.json({ message: 'OK' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ===== CART - CLEAR =====
app.delete('/api/cart/clear/:userId', async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    const cart = await prisma.cart.findUnique({ where: { userId } });
    if (cart) {
      await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    }
    res.json({ message: 'OK' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ===== ORDERS - GET ALL (ADMIN) =====
app.get('/api/orders', async (req, res) => {
  try {
    const orders = await prisma.orders.findMany({
      include: { 
        user: true,
        orderDetails: { include: { product: true } },
        payment: true
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ orders });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ===== ORDERS - GET BY USER =====
app.get('/api/orders/user/:userId', async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    const orders = await prisma.orders.findMany({
      where: { userId },
      include: { 
        orderDetails: { include: { product: true } },
        payment: true
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ orders });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ===== ORDERS - CREATE (CHECKOUT) =====
app.post('/api/orders', async (req, res) => {
  try {
    const { userId, items, total } = req.body;
    const uid = parseInt(userId);
    
    const orderCode = 'ORD-' + Date.now();
    
    const order = await prisma.$transaction(async (tx) => {
      // 1. Validasi stok untuk semua item
      for (const item of items) {
        const product = await tx.products.findUnique({
          where: { id: item.productId }
        });
        if (!product) {
          throw new Error(`Produk dengan ID ${item.productId} tidak ditemukan`);
        }
        if (product.stock < item.qty) {
          throw new Error(`Stok produk "${product.name}" tidak mencukupi (Tersisa: ${product.stock}, Diminta: ${item.qty})`);
        }
      }

      // 2. Buat Order & Order Details
      const createdOrder = await tx.orders.create({
        data: {
          userId: uid,
          orderCode,
          totalPrice: parseFloat(total),
          status: 'PENDING',
          orderDetails: {
            create: items.map(item => ({
              productId: item.productId,
              qty: item.qty,
              price: item.price
            }))
          }
        },
        include: { orderDetails: true }
      });

      // 3. Kurangi stok produk
      for (const item of items) {
        await tx.products.update({
          where: { id: item.productId },
          data: { stock: { decrement: item.qty } }
        });
      }

      // 4. Bersihkan keranjang belanja user
      const cart = await tx.cart.findUnique({ where: { userId: uid } });
      if (cart) {
        await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      }

      return createdOrder;
    });
    
    res.json({ message: 'OK', order });
  } catch (error) {
    console.log('Create order error:', error.message);
    res.status(500).json({ message: error.message });
  }
});

// ===== ORDERS - UPDATE STATUS =====
app.put('/api/orders/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    const id = parseInt(req.params.id);
    
    const order = await prisma.orders.findUnique({ where: { id } });
    if (!order) return res.status(404).json({ message: 'Order tidak ditemukan' });
    
    await prisma.orders.update({
      where: { id },
      data: { status }
    });
    
    // Update status pembayaran jika ada
    let paymentStatus = 'PENDING';
    if (status === 'PAID' || status === 'COMPLETED') {
      paymentStatus = 'SUCCESS';
    } else if (status === 'CANCELLED') {
      paymentStatus = 'REJECTED';
    }
    
    const payment = await prisma.payment.findUnique({ where: { orderId: id } });
    if (payment) {
      await prisma.payment.update({
        where: { orderId: id },
        data: { status: paymentStatus }
      });
    }
    
    if (status === 'CANCELLED') {
      const orderDetails = await prisma.orderDetails.findMany({ where: { orderId: id } });
      for (const item of orderDetails) {
        await prisma.products.update({
          where: { id: item.productId },
          data: { stock: { increment: item.qty } }
        });
      }
    }
    
    res.json({ message: 'OK' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ===== ORDERS - UPLOAD PAYMENT PROOF =====
app.post('/api/orders/:id/payment', async (req, res) => {
  try {
    const orderId = parseInt(req.params.id);
    const { evidence } = req.body; // base64 string

    if (!evidence) {
      return res.status(400).json({ message: 'Bukti pembayaran harus diunggah.' });
    }

    const order = await prisma.orders.findUnique({ where: { id: orderId } });
    if (!order) {
      return res.status(404).json({ message: 'Order tidak ditemukan' });
    }

    let filename = '';
    if (evidence.startsWith('data:image')) {
      const base64Data = evidence.replace(/^data:image\/\w+;base64,/, '');
      const dir = './uploads';
      if (!fs.existsSync(dir)) fs.mkdirSync(dir);
      filename = `pay_${orderId}_${Date.now()}.jpg`;
      fs.writeFileSync(path.join(dir, filename), Buffer.from(base64Data, 'base64'));
    } else {
      return res.status(400).json({ message: 'Format bukti pembayaran tidak valid' });
    }

    const payment = await prisma.payment.upsert({
      where: { orderId },
      update: {
        evidence: filename,
        status: 'PENDING'
      },
      create: {
        orderId,
        evidence: filename,
        status: 'PENDING'
      }
    });

    res.json({ message: 'OK', payment });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ===== ORDERS - DELETE =====
app.delete('/api/orders/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    
    const order = await prisma.orders.findUnique({ where: { id } });
    if (!order) return res.status(404).json({ message: 'Order tidak ditemukan' });
    
    if (order.status !== 'CANCELLED') {
      const orderDetails = await prisma.orderDetails.findMany({ where: { orderId: id } });
      for (const item of orderDetails) {
        await prisma.products.update({
          where: { id: item.productId },
          data: { stock: { increment: item.qty } }
        });
      }
    }
    
    await prisma.orderDetails.deleteMany({ where: { orderId: id } });
    await prisma.orders.delete({ where: { id } });
    
    res.json({ message: 'OK' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ===== PRODUCTS - DELETE (ADMIN) =====
app.delete('/api/products/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    
    const cartItem = await prisma.cartItem.findFirst({ where: { productId: id } });
    if (cartItem) {
      return res.status(400).json({ message: 'Produk ada di keranjang, tidak bisa dihapus' });
    }
    
    const orderItem = await prisma.orderDetails.findFirst({ where: { productId: id } });
    if (orderItem) {
      return res.status(400).json({ message: 'Produk ada di pesanan, tidak bisa dihapus' });
    }
    
    await prisma.products.delete({ where: { id } });
    
    res.json({ message: 'OK' });
  } catch (error) {
    console.log('Delete error:', error.message);
    res.status(500).json({ message: error.message });
  }
});

// ===== HOME =====
app.get('/', (req, res) => {
  res.json({ message: 'API Running' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running port ${PORT}`);
});