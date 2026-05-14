const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { list, get, create, remove } = require('../controllers/billController');

router.get('/', authenticate, list);
router.get('/:id', authenticate, get);
router.post('/', authenticate, create);
router.delete('/:id', authenticate, authorize('admin'), remove);

module.exports = router;
