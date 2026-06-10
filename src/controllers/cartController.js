const { prisma } = require('../config/prisma');
const jwt = require('jsonwebtoken');

// Helper untuk ambil user dari token
const getUserFromToken = (req) => {
  let token = req.headers['authorization'];
  if (token.startsWith('Bearer ')) token = token.slice(7);
  return jwt.verify(token, process.env.JWT_SECRET);
};

// === GET CART ===
const getCart = async (req, res) => {
  try {
    const user = getUserFromToken(req);
      let cart = await prisma.cart.findUnique({
        where: { userId: user.id },
        include: { cartItems: { include: { product: true } } }
      });

      if (!cart) {
        cart = await prisma.cart.create({ data: { userId: user.id }, include: { cartItems: true } });
      }

    res.json({ cart });
  } catch (error) {
    res.status(500).json({ message: 'Error', error: error.message });
  }
};

// === ADD TO CART ===
const addToCart = async (req, res) => {
  try {
    const user = getUserFromToken(req);
    const { productId, qty } = req.body;

    let cart = await prisma.cart.findUnique({ where: { userId: user.id } });
    if (!cart) {
      cart = await prisma.cart.create({ data: { userId: user.id } });
    }

    const existingItem = await prisma.cartItem.findFirst({
      where: { cartId: cart.id, productId: parseInt(productId) }
    });

    if (existingItem) {
      const item = await prisma.cartItem.update({
        where: { id: existingItem.id },
        data: { qty: existingItem.qty + parseInt(qty) }
      });
      res.json({ message: 'Qty diupdate', item });
    } else {
      const item = await prisma.cartItem.create({
        data: { cartId: cart.id, productId: parseInt(productId), qty: parseInt(qty) }
      });
      res.json({ message: 'Ditambahkan ke cart', item });
    }
  } catch (error) {
    res.status(500).json({ message: 'Error', error: error.message });
  }
};

// === REMOVE FROM CART ===
const removeFromCart = async (req, res) => {
  try {
    const id = parseInt(req.params.id); // <-- GANTI jadis req.params.id
    
    if (!id) {
      return res.status(400).json({ message: 'ID tidak ditemukan' });
    }
    
    await prisma.cartItem.delete({
      where: { id: id }
    });
    res.json({ message: 'Item dihapus' });
  } catch (error) {
    res.status(500).json({ message: 'Error', error: error.message });
  }
};

module.exports = { getCart, addToCart, removeFromCart };