const db = require('../db/database');

exports.stats = (req, res) => {
  const totalProducts = db.prepare('SELECT COUNT(*) as count FROM products WHERE status = ?').get('active');
  const lowStockCount = db.prepare('SELECT COUNT(*) as count FROM products WHERE status = ? AND current_stock <= reorder_level AND current_stock > 0').get('active');
  const outOfStock = db.prepare('SELECT COUNT(*) as count FROM products WHERE status = ? AND current_stock = 0').get('active');

  const today = new Date().toISOString().split('T')[0];
  const todaySales = db.prepare(`SELECT COALESCE(SUM(grand_total), 0) as total FROM bills WHERE date(created_at) = ?`).get(today);
  const todayBills = db.prepare(`SELECT COUNT(*) as count FROM bills WHERE date(created_at) = ?`).get(today);

  const currentMonth = new Date().toISOString().slice(0, 7);
  const monthlyRevenue = db.prepare(`SELECT COALESCE(SUM(grand_total), 0) as total FROM bills WHERE strftime('%Y-%m', created_at) = ?`).get(currentMonth);

  res.json({
    totalProducts: totalProducts.count,
    lowStockCount: lowStockCount.count,
    outOfStock: outOfStock.count,
    todaySales: todaySales.total,
    todayBills: todayBills.count,
    monthlyRevenue: monthlyRevenue.total,
  });
};

exports.recentBills = (req, res) => {
  const bills = db.prepare(`SELECT id, bill_number, customer_name, grand_total, payment_status, payment_mode, created_at FROM bills ORDER BY created_at DESC LIMIT 5`).all();
  res.json(bills);
};

exports.lowStock = (req, res) => {
  const items = db.prepare(`SELECT p.id, p.name, p.sku, p.current_stock, p.reorder_level, c.name as category FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.status = ? AND p.current_stock <= p.reorder_level ORDER BY p.current_stock ASC`).get('active');
  res.json(items ? [items] : []);
};

exports.lowStockList = (req, res) => {
  const items = db.prepare(`SELECT p.id, p.name, p.sku, p.current_stock, p.reorder_level, c.name as category FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.status = ? AND p.current_stock <= p.reorder_level ORDER BY p.current_stock ASC`).all('active');
  res.json(items);
};

exports.salesChart = (req, res) => {
  const data = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    const row = db.prepare(`SELECT COALESCE(SUM(grand_total), 0) as total, COUNT(*) as count FROM bills WHERE date(created_at) = ?`).get(dateStr);
    data.push({ date: dateStr, revenue: row.total, bills: row.count });
  }
  res.json(data);
};

exports.categoryChart = (req, res) => {
  const data = db.prepare(`
    SELECT c.name, COALESCE(SUM(bi.line_total), 0) as revenue
    FROM categories c
    LEFT JOIN products p ON p.category_id = c.id
    LEFT JOIN bill_items bi ON bi.product_id = p.id
    GROUP BY c.id
    ORDER BY revenue DESC
    LIMIT 5
  `).all();
  res.json(data);
};

exports.monthlyChart = (req, res) => {
  const data = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const month = d.toISOString().slice(0, 7);
    const row = db.prepare(`SELECT COALESCE(SUM(grand_total), 0) as revenue, COUNT(*) as bills FROM bills WHERE strftime('%Y-%m', created_at) = ?`).get(month);
    data.push({
      month: d.toLocaleString('default', { month: 'short', year: 'numeric' }),
      revenue: row.revenue,
      bills: row.bills,
    });
  }
  res.json(data);
};
