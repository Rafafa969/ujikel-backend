const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const fs = require('fs');
const path = require('path');

// BUAT FOLDER UPLOADS
if (!fs.existsSync('./uploads')) {
  fs.mkdirSync('./uploads');
}

// ===== GET ALL =====
router.get('/', async (req, res) => {
  try {
    const products = await prisma.products.findMany();
    res.json({ products });
  } catch (error) {
    res.status(500).json({ message: 'Error: ' + error.message });
  }
});

// ===== GET ONE =====
router.get('/:id', async (req, res) => {
  try {
    const product = await prisma.products.findUnique({ 
      where: { id: parseInt(req.params.id) }
    });
    res.json({ product });
  } catch (error) {
    res.status(500).json({ message: 'Error' });
  }
});

// ===== POST (CREATE) =====
router.post('/', async (req, res) => {
  try {
    const { name, type, price, stock, description, image } = req.body;
    
    let imagePath = null;
    if (image && image.startsWith('data:image')) {
      try {
        const base64Data = image.replace(/^data:image\/\w+;base64,/, '');
        const dir = './uploads';
        if (!fs.existsSync(dir)) fs.mkdirSync(dir);
        const fileName = 'p_' + Date.now() + '.jpg';
        fs.writeFileSync(path.join(dir, fileName), Buffer.from(base64Data, 'base64'));
        imagePath = fileName;
      } catch (e) { 
        console.log('Image error:', e); 
      }
    }
    
    const product = await prisma.products.create({
      data: {
        name,
        type: type || 'MOTOR',
        price: parseFloat(price),
        stock: parseInt(stock),
        description: description || '',
        image: imagePath
      }
    });
    res.json({ product });
  } catch (error) {
    console.log('POST error:', error);
    res.status(500).json({ message: 'Error: ' + error.message });
  }
});

// ===== PUT (UPDATE) =====
router.put('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { name, type, price, stock, description, image } = req.body;
    
    const existing = await prisma.products.findUnique({ where: { id } });
    let imagePath = existing.image;
    
    if (image && image.startsWith('data:image') && image !== existing.image) {
      try {
        const base64Data = image.replace(/^data:image\/\w+;base64,/, '');
        const dir = './uploads';
        if (!fs.existsSync(dir)) fs.mkdirSync(dir);
        const fileName = 'p_' + Date.now() + '.jpg';
        fs.writeFileSync(path.join(dir, fileName), Buffer.from(base64Data, 'base64'));
        imagePath = fileName;
      } catch (e) { 
        console.log('Image error:', e); 
      }
    }
    
    const product = await prisma.products.update({
      where: { id },
      data: { 
        name: name || existing.name, 
        type: type || existing.type, 
        price: parseFloat(price) || existing.price, 
        stock: parseInt(stock) || existing.stock, 
        description: description || existing.description,
        image: imagePath
      }
    });
    res.json({ product });
  } catch (error) {
    res.status(500).json({ message: 'Error' });
  }
});

// ===== DELETE =====
router.delete('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    console.log('DELETE id:', id);
    
    const product = await prisma.products.findUnique({ where: { id } });
    if (!product) {
      return res.status(404).json({ message: 'Produk tidak ditemukan' });
    }
    
    await prisma.products.delete({ where: { id } });
    res.json({ message: 'OK' });
  } catch (error) {
    console.log('DELETE error:', error);
    res.status(500).json({ message: 'Error: ' + error.message });
  }
});

module.exports = router;