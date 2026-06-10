const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

router.get('/', async (req, res) => {
  try {
    const brands = await prisma.brands.findMany();
    res.json({ brands });
  } catch (error) {
    res.status(500).json({ message: 'Error', error: error.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const { name } = req.body;
    const brand = await prisma.brands.create({ data: { name } });
    res.status(201).json({ brand });
  } catch (error) {
    res.status(500).json({ message: 'Error', error: error.message });
  }
});

module.exports = router;