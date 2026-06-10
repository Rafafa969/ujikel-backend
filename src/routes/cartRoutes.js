const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// ================= GET CART =================
router.get('/:userId', async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    
    // Cari cart user
    let cart = await prisma.cart.findUnique({
      where: { userId: userId },
      include: {
        cartItems: {
          include: { product: true }
        }
      }
    });
    
    // Kalo ga ada, buat cart baru
    if (!cart) {
      cart = await prisma.cart.create({
        data: { userId: userId },
        include: { cartItems: true }
      });
    }
    
    res.json({ items: cart.cartItems || [] });
  } catch (error) {
    console.error('Error get cart:', error);
    res.status(500).json({ items: [], message: error.message });
  }
});

// ================= ADD TO CART =================
router.post('/add', async (req, res) => {
  try {
    const { userId, productId, qty } = req.body;
    
    // Cari atau buat cart
    let cart = await prisma.cart.findUnique({ where: { userId } });
    if (!cart) {
      cart = await prisma.cart.create({ data: { userId } });
    }
    
    // Cek item sudah ada
    const existingItem = await prisma.cartItem.findFirst({
      where: { cartId: cart.id, productId: productId }
    });
    
    if (existingItem) {
      // Update qty
      await prisma.cartItem.update({
        where: { id: existingItem.id },
        data: { qty: existingItem.qty + (qty || 1) }
      });
    } else {
      // Tambah item baru
      await prisma.cartItem.create({
        data: {
          cartId: cart.id,
          productId: productId,
          qty: qty || 1
        }
      });
    }
    
    res.json({ message: 'OK' });
  } catch (error) {
    console.error('Error add cart:', error);
    res.status(500).json({ message: error.message });
  }
});

// ================= UPDATE QTY =================
router.put('/:id', async (req, res) => {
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

// ================= DELETE ITEM =================
router.delete('/:id', async (req, res) => {
  try {
    await prisma.cartItem.delete({
      where: { id: parseInt(req.params.id) }
    });
    res.json({ message: 'OK' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ================= CLEAR CART =================
router.delete('/clear/:userId', async (req, res) => {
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

module.exports = router;