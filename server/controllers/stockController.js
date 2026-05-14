const db = require('../db/database');

exports.adjust = (req, res) => {
  const { product_id, type, quantity, reason, notes } = req.body;
  if (!product_id || !type || !quantity || !reason) {
    return res.status(400).json({ error: 'Product, type, quantity, and reason are required.' });
  }
  if (!['IN', 'OUT'].includes(type)) {
    return res.status(400).json({ error: 'Type must be IN or OUT.' });
  }
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(product_id);
  if (!product) return res.status(404).json({ error: 'Product not found.' });

  db.transaction(() => {
    if (type === 'OUT' && product.current_stock < quantity) {
      throw new Error(`Insufficient stock. Available: ${product.current_stock}, requested: ${quantity}`);
    }
    const newStock = type === 'IN' ? product.current_stock + quantity : product.current_stock - quantity;
    db.prepare('UPDATE products SET current_stock = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(newStock, product_id);
    db.prepare('INSERT INTO stock_adjustments (product_id, type, quantity, reason, notes, adjusted_by) VALUES (?, ?, ?, ?, ?, ?)').run(
      product_id, type, quantity, reason, notes || '', req.user.id
    );
  })();

  const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(product_id);
  res.json({ message: 'Stock adjusted successfully.', product: updated });
};

exports.history = (req, res) => {
  const { product_id, reason, from, to, page = 1, limit = 10 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);
  let where = ['1=1'];
  let params = [];

  if (product_id) {
    where.push('s.product_id = ?');
    params.push(product_id);
  }
  if (reason) {
    where.push('s.reason = ?');
    params.push(reason);
  }
  if (from) {
    where.push('s.created_at >= ?');
    params.push(from);
  }
  if (to) {
    where.push('s.created_at <= ?');
    params.push(to + ' 23:59:59');
  }

  const whereClause = where.join(' AND ');
  const countRow = db.prepare(`SELECT COUNT(*) as count FROM stock_adjustments s WHERE ${whereClause}`).get(...params);
  const adjustments = db.prepare(`
    SELECT s.*, p.name as product_name, p.sku, u.name as adjusted_by_name
    FROM stock_adjustments s
    LEFT JOIN products p ON p.id = s.product_id
    LEFT JOIN users u ON u.id = s.adjusted_by
    WHERE ${whereClause}
    ORDER BY s.created_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, parseInt(limit), offset);

  res.json({
    adjustments,
    total: countRow.count,
    page: parseInt(page),
    totalPages: Math.ceil(countRow.count / parseInt(limit)),
  });
};
