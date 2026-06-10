const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const PDFDocument = require('pdfkit');
const ExcelJS = require('exceljs');

// ===== EXPORT PDF =====
router.get('/pdf', async (req, res) => {
  try {
    const orders = await prisma.orders.findMany({
      include: {
        user: true,
        orderDetails: { include: { product: true } }
      },
      orderBy: { createdAt: 'desc' }
    });

    const doc = new PDFDocument({ margin: 30 });
    
    // Set headers
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=laporan-penjualan.pdf');
    
    doc.pipe(res);

    // Header Laporan
    doc.fillColor('#dc2626').fontSize(20).text('YAMAHA AUTHORIZED DEALER', { align: 'center', bold: true });
    doc.fillColor('#333333').fontSize(14).text('Laporan Transaksi Penjualan Showroom Motor', { align: 'center' });
    doc.fontSize(10).text(`Tanggal Cetak: ${new Date().toLocaleString('id-ID')}`, { align: 'center' });
    doc.moveDown(2);

    // Table Header
    doc.fillColor('#ffffff');
    doc.rect(30, doc.y, 550, 20).fill('#dc2626');
    doc.fillColor('#ffffff').fontSize(10);
    doc.text('Tgl Order', 35, doc.y - 15);
    doc.text('Kode Order', 120, doc.y - 15);
    doc.text('Pelanggan', 240, doc.y - 15);
    doc.text('Status', 380, doc.y - 15);
    doc.text('Total Harga', 480, doc.y - 15);
    
    doc.moveDown(0.5);

    // Table Content
    let totalAll = 0;
    doc.fillColor('#333333');
    
    for (const order of orders) {
      const y = doc.y;
      
      // Zebra striping/garis pemisah
      doc.strokeColor('#e5e7eb').lineWidth(1).moveTo(30, y + 15).lineTo(580, y + 15).stroke();

      const tgl = new Date(order.createdAt).toLocaleDateString('id-ID');
      doc.text(tgl, 35, y);
      doc.text(order.orderCode, 120, y);
      doc.text(order.user?.name || 'N/A', 240, y);
      doc.text(order.status, 380, y);
      doc.text(`Rp ${order.totalPrice.toLocaleString('id-ID')}`, 480, y);
      
      totalAll += order.totalPrice;
      doc.moveDown(1.2);

      // Cek page break
      if (doc.y > 700) {
        doc.addPage();
        // Redraw table header on new page
        doc.fillColor('#ffffff');
        doc.rect(30, doc.y, 550, 20).fill('#dc2626');
        doc.fillColor('#ffffff').fontSize(10);
        doc.text('Tgl Order', 35, doc.y - 15);
        doc.text('Kode Order', 120, doc.y - 15);
        doc.text('Pelanggan', 240, doc.y - 15);
        doc.text('Status', 380, doc.y - 15);
        doc.text('Total Harga', 480, doc.y - 15);
        doc.moveDown(0.5);
        doc.fillColor('#333333');
      }
    }

    doc.moveDown(1.5);
    doc.strokeColor('#333333').lineWidth(1.5).moveTo(30, doc.y).lineTo(580, doc.y).stroke();
    doc.moveDown(0.5);
    doc.fontSize(12).text(`Total Omzet Penjualan: Rp ${totalAll.toLocaleString('id-ID')}`, 35, doc.y, { bold: true });

    doc.end();
  } catch (error) {
    console.error('Export PDF error:', error);
    res.status(500).json({ message: 'Error export PDF: ' + error.message });
  }
});

// ===== EXPORT EXCEL =====
router.get('/excel', async (req, res) => {
  try {
    const orders = await prisma.orders.findMany({
      include: {
        user: true,
        orderDetails: { include: { product: true } }
      },
      orderBy: { createdAt: 'desc' }
    });

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Laporan Transaksi');

    // Kolom Header
    worksheet.columns = [
      { header: 'No', key: 'no', width: 5 },
      { header: 'Tanggal Order', key: 'tanggal', width: 15 },
      { header: 'Kode Order', key: 'code', width: 25 },
      { header: 'Nama Pelanggan', key: 'pelanggan', width: 20 },
      { header: 'Email', key: 'email', width: 25 },
      { header: 'Status', key: 'status', width: 15 },
      { header: 'Total Belanja (Rp)', key: 'total', width: 20 }
    ];

    // Styling Header
    worksheet.getRow(1).eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFF' } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'DC2626' } // Merah
      };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });

    // Tambah data
    let no = 1;
    let totalAll = 0;
    orders.forEach((order) => {
      worksheet.addRow({
        no: no++,
        tanggal: new Date(order.createdAt).toLocaleDateString('id-ID'),
        code: order.orderCode,
        pelanggan: order.user?.name || 'N/A',
        email: order.user?.email || 'N/A',
        status: order.status,
        total: order.totalPrice
      });
      totalAll += order.totalPrice;
    });

    // Tambah Baris Total
    const totalRow = worksheet.addRow({
      no: '',
      tanggal: '',
      code: '',
      pelanggan: '',
      email: '',
      status: 'TOTAL OMZET',
      total: totalAll
    });
    totalRow.getCell('status').font = { bold: true };
    totalRow.getCell('total').font = { bold: true };

    // Format kolom total rupiah
    worksheet.getColumn('total').numFmt = '"Rp"#,##0';

    // Set headers untuk download
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=laporan-penjualan.xlsx');

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    console.error('Export Excel error:', error);
    res.status(500).json({ message: 'Error export Excel: ' + error.message });
  }
});

module.exports = router;
