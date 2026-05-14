const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { list, create, update, getBills } = require('../controllers/customerController');

router.get('/', authenticate, list);
router.post('/', authenticate, create);
router.put('/:id', authenticate, update);
router.get('/:id/bills', authenticate, getBills);

module.exports = router;
