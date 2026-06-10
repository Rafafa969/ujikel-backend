const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'secret';

// ==========================================
// CHECKOUT
// ==========================================
const checkout = async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ message: 'Token diperlukan' });
    }

    const token = authHeader.replace('Bearer ', '');
    const decoded = jwt.verify(token, JWT_SECRET);
    const userId = decoded.id;

    // Find cart with items
    const cart = await prisma.carts.findUnique({
      where: { userId: userId },
      include: { 
        cartItems: { 
          include: { product: true } 
        } 
      }
    });

    if (!cart || !cart.cartItems || cart.cartItems.length === 0) {
      return res.status(400).json({ message: 'Keranjang kosong' });
    }

    // Calculate total
    const totalPrice = cart.cartItems.reduce((sum, item) => {
      return sum + (item.product.price * item.qty);
    }, 0);

    // Create order
    const order = await prisma.orders.create({
      data: {
        userId: userId,
        orderCode: 'YAM-' + Date.now(),
        totalPrice: totalPrice,
        status: 'PENDING'
      }
    });

    // Create order details
    for (const item of cart.cartItems) {
      await prisma.orderDetails.create({
        data: {
          orderId: order.id,
          productId: item.productId,
          qty: item.qty,
          price: item.product.price
        }
      });

      // Reduce stock
      const product = await prisma.products.findUnique({ where: { id: item.productId } });
      if (product && product.stock >= item.qty) {
        await prisma.products.update({
          where: { id: item.productId },
          data: { stock: { decrement: item.qty } }
        });
      }
    }

    // Delete cart items
    await prisma.cartItems.deleteMany({ where: { cartId: cart.id } });

    res.json({ message: 'Checkout berhasil', order });
  } catch (error) {
    console.error('Checkout error:', error);
    res.status(500).json({ message: 'Error: ' + error.message });
  }
};

// ==========================================
// GET MY ORDERS
// ==========================================
const getMyOrders = async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ message: 'Token diperlukan' });
    }

    const token = authHeader.replace('Bearer ', '');
    const decoded = jwt.verify(token, JWT_SECRET);

    const orders = await prisma.orders.findMany({
      where: { userId: decoded.id },
      include: { 
        orderDetails: { 
          include: { product: true } 
        } 
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json({ orders });
  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).json({ message: 'Error: ' + error.message });
  }
};

module.exports = { checkout, getMyOrders };