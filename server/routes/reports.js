const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { salesReport, productSales, stockReport, exportProductSalesCSV, exportStockCSV } = require('../controllers/reportController');

router.get('/sales', authenticate, authorize('admin'), salesReport);
router.get('/product-sales', authenticate, authorize('admin'), productSales);
router.get('/stock', authenticate, authorize('admin'), stockReport);
router.get('/export/product-sales', authenticate, authorize('admin'), exportProductSalesCSV);
router.get('/export/stock', authenticate, authorize('admin'), exportStockCSV);

module.exports = router;
