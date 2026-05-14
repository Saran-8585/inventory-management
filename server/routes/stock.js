const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { adjust, history } = require('../controllers/stockController');

router.post('/adjust', authenticate, authorize('admin'), adjust);
router.get('/history', authenticate, authorize('admin'), history);

module.exports = router;
