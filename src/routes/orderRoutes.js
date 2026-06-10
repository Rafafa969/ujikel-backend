const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// GET ALL orders (for ADMIN)
router.get('/', async (req, res) => {
  try {
    const orders = await prisma.orders.findMany({
      include: {
        user: true,
        orderDetails: { include: { product: true } }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ orders });
  } catch (error) {
    res.status(500).json({ message: 'Error' });
  }
});

// GET user's orders
router.get('/user/:userId', async (req, res) => {
  try {
    const orders = await prisma.orders.findMany({
      where: { userId: parseInt(req.params.userId) },
      include: { orderDetails: { include: { product: true } } },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ orders });
  } catch (error) {
    res.status(500).json({ message: 'Error' });
  }
});

// GET single order
router.get('/:id', async (req, res) => {
  try {
    const order = await prisma.orders.findUnique({
      where: { id: parseInt(req.params.id) },
      include: {
        user: true,
        orderDetails: { include: { product: true } }
      }
    });
    res.json({ order });
  } catch (error) {
    res.status(500).json({ message: 'Error' });
  }
});

// POST (create order - user checkout)
router.post('/', async (req, res) => {
  try {
    const { userId, items, total } = req.body;
    const uid = parseInt(userId);

    // Generate order code
    const orderCode = 'ORD-' + Date.now();

    // Create order with PENDING status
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

      return createdOrder;
    });

    res.json({ message: 'OK', order });
  } catch (error) {
    console.log('Create order error:', error);
    res.status(500).json({ message: 'Error: ' + error.message });
  }
});

// PUT (update status - ADMIN)
router.put('/:id/status', async (req, res) => {
  try {
    const { status } = req.body;  // PENDING, PAID, COMPLETED, CANCELLED
    const id = parseInt(req.params.id);
    
    const order = await prisma.orders.update({
      where: { id },
      data: { status }
    });
    
    res.json({ message: 'OK', order });
  } catch (error) {
    res.status(500).json({ message: 'Error' });
  }
});

// DELETE (cancel order)
router.delete('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    
    // Get items to restore stock
    const orderItems = await prisma.orderDetails.findMany({ where: { orderId: id } });

    // Restore stock
    for (const item of orderItems) {
      await prisma.products.update({
        where: { id: item.productId },
        data: { stock: { increment: item.qty } }
      });
    }
    
    // Update status to CANCELLED
    await prisma.orders.update({
      where: { id },
      data: { status: 'CANCELLED' }
    });
    
    res.json({ message: 'OK' });
  } catch (error) {
    res.status(500).json({ message: 'Error' });
  }
});

module.exports = router;