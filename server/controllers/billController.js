const db = require('../db/database');

function generateBillNumber() {
  const today = new Date().toISOString().split('T')[0].replace(/-/g, '');
  const count = db.prepare(`SELECT COUNT(*) as count FROM bills WHERE bill_number LIKE ?`).get(`INV-${today}-%`);
  const nextNum = count.count + 1;
  return `INV-${today}-${String(nextNum).padStart(3, '0')}`;
}

exports.list = (req, res) => {
  const { search, payment_status, from, to, page = 1, limit = 10 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);
  let where = ['1=1'];
  let params = [];

  if (search) {
    where.push('(b.bill_number LIKE ? OR b.customer_name LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }
  if (payment_status) {
    where.push('b.payment_status = ?');
    params.push(payment_status);
  }
  if (from) {
    where.push('b.created_at >= ?');
    params.push(from);
  }
  if (to) {
    where.push('b.created_at <= ?');
    params.push(to + ' 23:59:59');
  }

  const whereClause = where.join(' AND ');
  const countRow = db.prepare(`SELECT COUNT(*) as count FROM bills b WHERE ${whereClause}`).get(...params);
  const bills = db.prepare(`
    SELECT b.*, u.name as created_by_name
    FROM bills b
    LEFT JOIN users u ON u.id = b.created_by
    WHERE ${whereClause}
    ORDER BY b.created_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, parseInt(limit), offset);

  // Get item counts for each bill
  const billsWithCount = bills.map(bill => {
    const itemCount = db.prepare('SELECT COUNT(*) as count FROM bill_items WHERE bill_id = ?').get(bill.id);
    return { ...bill, items_count: itemCount.count };
  });

  res.json({
    bills: billsWithCount,
    total: countRow.count,
    page: parseInt(page),
    totalPages: Math.ceil(countRow.count / parseInt(limit)),
  });
};

exports.get = (req, res) => {
  const bill = db.prepare('SELECT * FROM bills WHERE id = ?').get(req.params.id);
  if (!bill) return res.status(404).json({ error: 'Bill not found.' });
  const items = db.prepare('SELECT * FROM bill_items WHERE bill_id = ?').all(req.params.id);
  res.json({ ...bill, items });
};

exports.create = (req, res) => {
  const { customer_id, customer_name, customer_phone, items, discount, payment_mode, payment_status } = req.body;

  if (!customer_name || !items || items.length === 0) {
    return res.status(400).json({ error: 'Customer name and at least one item are required.' });
  }

  // Validate items
  for (const item of items) {
    if (!item.product_id || !item.quantity || item.quantity <= 0) {
      return res.status(400).json({ error: 'Invalid item data.' });
    }
  }

  // Check stock sufficiency
  const insufficientStock = [];
  for (const item of items) {
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(item.product_id);
    if (!product) {
      return res.status(400).json({ error: `Product ID ${item.product_id} not found.` });
    }
    if (product.current_stock < item.quantity) {
      insufficientStock.push(`${product.name} (available: ${product.current_stock}, requested: ${item.quantity})`);
    }
  }
  if (insufficientStock.length > 0) {
    return res.status(400).json({
      error: `Insufficient stock for: ${insufficientStock.join(', ')}`,
      insufficientStock,
    });
  }

  const billNumber = generateBillNumber();

  // Calculate totals
  let subtotal = 0;
  let taxTotal = 0;
  const processedItems = items.map(item => {
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(item.product_id);
    const unitPrice = item.unit_price || product.selling_price;
    const qty = item.quantity;
    const lineTotal = qty * unitPrice;
    const itemTax = lineTotal * (product.tax_percent / 100);
    subtotal += lineTotal;
    taxTotal += itemTax;
    return {
      product_id: product.id,
      product_name: product.name,
      quantity: qty,
      unit_price: unitPrice,
      tax_percent: product.tax_percent,
      line_total: lineTotal,
      item_tax: itemTax,
    };
  });

  const disc = parseFloat(discount) || 0;
  const grandTotal = Math.round((subtotal + taxTotal - disc) * 100) / 100;
  subtotal = Math.round(subtotal * 100) / 100;
  taxTotal = Math.round(taxTotal * 100) / 100;

  try {
    const result = db.transaction(() => {
      // Check if customer exists, create if not
      let custId = customer_id || null;
      if (!custId && customer_name) {
        const existing = db.prepare('SELECT id FROM customers WHERE name = ? AND phone = ?').get(customer_name, customer_phone || '');
        if (existing) {
          custId = existing.id;
        } else {
          const newCust = db.prepare('INSERT INTO customers (name, phone) VALUES (?, ?)').run(customer_name, customer_phone || '');
          custId = newCust.lastInsertRowid;
        }
      }

      const billResult = db.prepare(`
        INSERT INTO bills (bill_number, customer_id, customer_name, customer_phone, subtotal, tax_total, discount, grand_total, payment_mode, payment_status, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(billNumber, custId, customer_name, customer_phone || '', subtotal, taxTotal, disc, grandTotal, payment_mode || 'cash', payment_status || 'paid', req.user.id);

      const billId = billResult.lastInsertRowid;

      for (const item of processedItems) {
        db.prepare(`
          INSERT INTO bill_items (bill_id, product_id, product_name, quantity, unit_price, tax_percent, line_total)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(billId, item.product_id, item.product_name, item.quantity, item.unit_price, item.tax_percent, item.line_total);

        // Deduct stock
        db.prepare('UPDATE products SET current_stock = current_stock - ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(item.quantity, item.product_id);

        // Log stock adjustment
        db.prepare('INSERT INTO stock_adjustments (product_id, type, quantity, reason, notes, adjusted_by, bill_id) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
          item.product_id, 'OUT', item.quantity, 'Sale', `Bill ${billNumber}`, req.user.id, billId
        );
      }

      // Update customer stats
      if (custId) {
        db.prepare('UPDATE customers SET total_bills = total_bills + 1, total_spent = total_spent + ? WHERE id = ?').run(grandTotal, custId);
      }

      return billId;
    })();

    const bill = db.prepare('SELECT * FROM bills WHERE id = ?').get(result);
    const billItems = db.prepare('SELECT * FROM bill_items WHERE bill_id = ?').all(result);
    res.status(201).json({ ...bill, items: billItems });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
};

exports.remove = (req, res) => {
  const bill = db.prepare('SELECT * FROM bills WHERE id = ?').get(req.params.id);
  if (!bill) return res.status(404).json({ error: 'Bill not found.' });
  db.transaction(() => {
    // Restore stock
    const items = db.prepare('SELECT * FROM bill_items WHERE bill_id = ?').all(req.params.id);
    for (const item of items) {
      db.prepare('UPDATE products SET current_stock = current_stock + ? WHERE id = ?').run(item.quantity, item.product_id);
    }
    // Update customer stats
    if (bill.customer_id) {
      db.prepare('UPDATE customers SET total_bills = MAX(0, total_bills - 1), total_spent = MAX(0, total_spent - ?) WHERE id = ?').run(bill.grand_total, bill.customer_id);
    }
    db.prepare('DELETE FROM bills WHERE id = ?').run(req.params.id);
  })();
  res.json({ message: 'Bill deleted successfully and stock restored.' });
};
