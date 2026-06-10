const { prisma } = require('../config/prisma');

// === GET ALL CATEGORIES ===
exports.getAllCategories = async (req, res) => {
  try {
    const categories = await prisma.categories.findMany();
    res.json({ categories });
  } catch (error) {
    res.status(500).json({ message: 'Error', error: error.message });
  }
};

// === CREATE CATEGORY ===
exports.createCategory = async (req, res) => {
  try {
    const { name } = req.body;
    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ message: 'Nama kategori wajib diisi' });
    }

    const category = await prisma.categories.create({
      data: { name: name.trim() }
    });
    res.status(201).json({ message: 'Kategori berhasil ditambahkan', category });
  } catch (error) {
    res.status(500).json({ message: 'Error', error: error.message });
  }
};

// === UPDATE CATEGORY ===
exports.updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { name } = req.body;

    const idNum = parseInt(id, 10);
    if (Number.isNaN(idNum)) return res.status(400).json({ message: 'ID tidak valid' });
    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ message: 'Nama kategori wajib diisi' });
    }

    const category = await prisma.categories.update({
      where: { id: idNum },
      data: { name: name.trim() }
    });
    res.json({ message: 'Kategori berhasil diupdate', category });
  } catch (error) {
    if (error && error.code === 'P2025') {
      return res.status(404).json({ message: 'Kategori tidak ditemukan' });
    }
    res.status(500).json({ message: 'Error', error: error.message });
  }
};

// === DELETE CATEGORY (FORCE) ===
exports.deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const categoryId = parseInt(id);
    
    // Get produk punya kategori ini
    const produk = await prisma.products.findMany({ where: { categoryId } });
    
    // Hapus order details & cart items
    for (const p of produk) {
      await prisma.orderDetails.deleteMany({ where: { productId: p.id } });
      await prisma.cartItem.deleteMany({ where: { productId: p.id } });
    }
    
    // Hapus produk
    await prisma.products.deleteMany({ where: { categoryId } });
    
    // Hapus kategori
    await prisma.categories.delete({ where: { id: categoryId } });
    
    res.json({ message: 'Kategori dihapus' });
  } catch (error) {
    res.status(500).json({ message: 'Error', error: error.message });
  }
};