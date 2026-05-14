const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { list, create, update, remove } = require('../controllers/categoryController');

router.get('/', authenticate, list);
router.post('/', authenticate, authorize('admin'), create);
router.put('/:id', authenticate, authorize('admin'), update);
router.delete('/:id', authenticate, authorize('admin'), remove);

module.exports = router;
