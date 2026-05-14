const db = require('../db/database');

exports.list = (req, res) => {
  const { search, category, stock_status, page = 1, limit = 10 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);
  let where = ['p.status = ?'];
  let params = ['active'];

  if (req.user.role === 'staff') {
    where = ['1=1'];
    params = [];
  }

  if (search) {
    where.push('(p.name LIKE ? OR p.sku LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }
  if (category) {
    where.push('p.category_id = ?');
    params.push(category);
  }
  if (stock_status === 'low') {
    where.push('p.current_stock <= p.reorder_level AND p.current_stock > 0');
  } else if (stock_status === 'out') {
    where.push('p.current_stock = 0');
  } else if (stock_status === 'in') {
    where.push('p.current_stock > p.reorder_level');
  }

  const whereClause = where.join(' AND ');
  const countRow = db.prepare(`SELECT COUNT(*) as count FROM products p WHERE ${whereClause}`).get(...params);
  const products = db.prepare(`
    SELECT p.*, c.name as category_name
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    WHERE ${whereClause}
    ORDER BY p.created_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, parseInt(limit), offset);

  res.json({
    products,
    total: countRow.count,
    page: parseInt(page),
    totalPages: Math.ceil(countRow.count / parseInt(limit)),
  });
};

exports.get = (req, res) => {
  const product = db.prepare(`SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.id = ?`).get(req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found.' });
  res.json(product);
};

exports.create = (req, res) => {
  const { name, sku, category_id, unit, buying_price, selling_price, tax_percent, current_stock, reorder_level, description, status } = req.body;
  if (!name || !sku || !category_id || !selling_price) {
    return res.status(400).json({ error: 'Name, SKU, category, and selling price are required.' });
  }
  try {
    const result = db.prepare(`INSERT INTO products (name, sku, category_id, unit, buying_price, selling_price, tax_percent, current_stock, reorder_level, description, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
      name, sku, category_id, unit || 'piece',
      buying_price || 0, selling_price, tax_percent || 0,
      current_stock || 0, reorder_level || 5,
      description || '', status || 'active'
    );
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(product);
  } catch (err) {
    if (err.message.includes('UNIQUE')) return res.status(400).json({ error: 'SKU already exists.' });
    throw err;
  }
};

exports.update = (req, res) => {
  const { name, sku, category_id, unit, buying_price, selling_price, tax_percent, current_stock, reorder_level, description, status } = req.body;
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Product not found.' });

  try {
    db.prepare(`UPDATE products SET name=?, sku=?, category_id=?, unit=?, buying_price=?, selling_price=?, tax_percent=?, current_stock=?, reorder_level=?, description=?, status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`).run(
      name || existing.name,
      sku || existing.sku,
      category_id || existing.category_id,
      unit || existing.unit,
      buying_price ?? existing.buying_price,
      selling_price ?? existing.selling_price,
      tax_percent ?? existing.tax_percent,
      current_stock ?? existing.current_stock,
      reorder_level ?? existing.reorder_level,
      description ?? existing.description,
      status || existing.status,
      req.params.id
    );
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
    res.json(product);
  } catch (err) {
    if (err.message.includes('UNIQUE')) return res.status(400).json({ error: 'SKU already exists.' });
    throw err;
  }
};

exports.remove = (req, res) => {
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Product not found.' });
  db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
  res.json({ message: 'Product deleted successfully.' });
};

exports.search = (req, res) => {
  const q = req.query.q || '';
  const products = db.prepare(`
    SELECT id, name, sku, selling_price, current_stock, tax_percent, unit
    FROM products
    WHERE (name LIKE ? OR sku LIKE ?) AND status = ? AND current_stock > 0
    LIMIT 20
  `).all(`%${q}%`, `%${q}%`, 'active');
  res.json(products);
};
