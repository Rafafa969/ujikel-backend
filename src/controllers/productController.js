const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

router.get('/', async (req, res) => {
  try {
    const products = await prisma.products.findMany({ include: { brand: true, category: true } });
    res.json({ products });
  } catch (error) {
    res.status(500).json({ message: 'Error', error: error.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const product = await prisma.products.findUnique({ 
      where: { id: parseInt(req.params.id) }, 
      include: { brand: true, category: true } 
    });
    res.json({ product });
  } catch (error) {
    res.status(500).json({ message: 'Error', error: error.message });
  }
});

// CREATE DENGAN ARRAY - LEBIH AMAN
router.post('/', async (req, res) => {
  try {
    const { name, brandId, categoryId, type, price, stock, description } = req.body;
    
    const product = await prisma.products.create({
      data: {
        name,
        brandId: parseInt(brandId) || 1,
        categoryId: parseInt(categoryId) || 1,
        type: type || 'MOTOR',
        price: parseFloat(price),
        stock: parseInt(stock),
        description: description || ''
      }
    });
    
    res.status(201).json({ message: 'Produk dibuat', product });
  } catch (error) {
    console.error('Create error:', error);
    res.status(500).json({ message: 'Error', error: error.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    await prisma.products.delete({ where: { id: parseInt(req.params.id) } });
    res.json({ message: 'Produk dihapus' });
  } catch (error) {
    res.status(500).json({ message: 'Error', error: error.message });
  }
});

module.exports = router;