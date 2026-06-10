const { prisma } = require('../config/prisma');

// === GET ALL BRANDS ===
exports.getAllBrands = async (req, res) => {
  try {
    const brands = await prisma.brands.findMany();
    res.json({ brands });
  } catch (error) {
    res.status(500).json({ message: 'Error', error: error.message });
  }
};

// === CREATE BRAND ===
exports.createBrand = async (req, res) => {
  try {
    const { name } = req.body;
    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ message: 'Nama brand wajib diisi' });
    }

    const brand = await prisma.brands.create({
      data: { name: name.trim() }
    });
    res.status(201).json({ message: 'Brand berhasil ditambahkan', brand });
  } catch (error) {
    res.status(500).json({ message: 'Error', error: error.message });
  }
};

// === UPDATE BRAND ===
exports.updateBrand = async (req, res) => {
  try {
    const { id } = req.params;
    const { name } = req.body;

    const idNum = parseInt(id, 10);
    if (Number.isNaN(idNum)) return res.status(400).json({ message: 'ID tidak valid' });
    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ message: 'Nama brand wajib diisi' });
    }

    const brand = await prisma.brands.update({
      where: { id: idNum },
      data: { name: name.trim() }
    });
    res.json({ message: 'Brand berhasil diupdate', brand });
  } catch (error) {
    if (error && error.code === 'P2025') {
      return res.status(404).json({ message: 'Brand tidak ditemukan' });
    }
    res.status(500).json({ message: 'Error', error: error.message });
  }
};

// === DELETE BRAND (FORCE) ===
exports.deleteBrand = async (req, res) => {
  try {
    const { id } = req.params;
    const brandId = parseInt(id);
    
    // Get produk punya brand ini
    const produk = await prisma.products.findMany({ where: { brandId } });
    
    // Hapus order details & cart items
    for (const p of produk) {
      await prisma.orderDetails.deleteMany({ where: { productId: p.id } });
      await prisma.cartItem.deleteMany({ where: { productId: p.id } });
    }
    
    // Hapus produk
    await prisma.products.deleteMany({ where: { brandId } });
    
    // Hapus brand
    await prisma.brands.delete({ where: { id: brandId } });
    
    res.json({ message: 'Brand dihapus' });
  } catch (error) {
    res.status(500).json({ message: 'Error', error: error.message });
  }
};