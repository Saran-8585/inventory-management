const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { stats, recentBills, lowStockList, salesChart, categoryChart, monthlyChart } = require('../controllers/dashboardController');

router.get('/stats', authenticate, stats);
router.get('/recent-bills', authenticate, recentBills);
router.get('/low-stock', authenticate, lowStockList);
router.get('/sales-chart', authenticate, salesChart);
router.get('/category-chart', authenticate, categoryChart);
router.get('/monthly-chart', authenticate, monthlyChart);

module.exports = router;
