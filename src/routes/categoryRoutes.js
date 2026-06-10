const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

router.get('/', async (req, res) => {
  try {
    const categories = await prisma.categories.findMany();
    res.json({ categories });
  } catch (error) {
    res.status(500).json({ message: 'Error', error: error.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const { name } = req.body;
    const category = await prisma.categories.create({ data: { name } });
    res.status(201).json({ category });
  } catch (error) {
    res.status(500).json({ message: 'Error', error: error.message });
  }
});

module.exports = router;