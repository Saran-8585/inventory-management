const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { list, get, create, update, remove, search } = require('../controllers/productController');

router.get('/search', authenticate, search);
router.get('/', authenticate, list);
router.get('/:id', authenticate, get);
router.post('/', authenticate, authorize('admin'), create);
router.put('/:id', authenticate, authorize('admin'), update);
router.delete('/:id', authenticate, authorize('admin'), remove);

module.exports = router;
