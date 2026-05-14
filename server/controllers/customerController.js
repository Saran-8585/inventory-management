const db = require('../db/database');

exports.list = (req, res) => {
  const { search, page = 1, limit = 10 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);
  let where = ['1=1'];
  let params = [];

  if (search) {
    where.push('(name LIKE ? OR phone LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }

  const whereClause = where.join(' AND ');
  const countRow = db.prepare(`SELECT COUNT(*) as count FROM customers WHERE ${whereClause}`).get(...params);
  const customers = db.prepare(`
    SELECT * FROM customers
    WHERE ${whereClause}
    ORDER BY created_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, parseInt(limit), offset);

  res.json({
    customers,
    total: countRow.count,
    page: parseInt(page),
    totalPages: Math.ceil(countRow.count / parseInt(limit)),
  });
};

exports.create = (req, res) => {
  const { name, phone, email } = req.body;
  if (!name) return res.status(400).json({ error: 'Customer name is required.' });
  const result = db.prepare('INSERT INTO customers (name, phone, email) VALUES (?, ?, ?)').run(name, phone || '', email || '');
  const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(customer);
};

exports.update = (req, res) => {
  const { name, phone, email } = req.body;
  const existing = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Customer not found.' });
  db.prepare('UPDATE customers SET name=?, phone=?, email=? WHERE id=?').run(
    name || existing.name,
    phone ?? existing.phone,
    email ?? existing.email,
    req.params.id
  );
  const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id);
  res.json(customer);
};

exports.getBills = (req, res) => {
  const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id);
  if (!customer) return res.status(404).json({ error: 'Customer not found.' });
  const bills = db.prepare(`
    SELECT id, bill_number, customer_name, subtotal, tax_total, discount, grand_total, payment_mode, payment_status, created_at
    FROM bills WHERE customer_id = ?
    ORDER BY created_at DESC
  `).all(req.params.id);
  res.json({ customer, bills });
};
