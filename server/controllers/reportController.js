const db = require('../db/database');

exports.salesReport = (req, res) => {
  const { from, to } = req.query;
  let where = ['1=1'];
  let params = [];
  if (from) { where.push('created_at >= ?'); params.push(from); }
  if (to) { where.push('created_at <= ?'); params.push(to + ' 23:59:59'); }
  const whereClause = where.join(' AND ');

  const summary = db.prepare(`SELECT COUNT(*) as total_bills, COALESCE(SUM(grand_total), 0) as total_revenue, COALESCE(AVG(grand_total), 0) as avg_bill_value FROM bills WHERE ${whereClause}`).get(...params);
  const topProduct = db.prepare(`
    SELECT bi.product_name, SUM(bi.quantity) as total_qty, SUM(bi.line_total) as total_revenue
    FROM bill_items bi
    JOIN bills b ON b.id = bi.bill_id
    WHERE ${whereClause.replace(/created_at/g, 'b.created_at')}
    GROUP BY bi.product_id, bi.product_name
    ORDER BY total_revenue DESC LIMIT 1
  `).get(...params);

  const bills = db.prepare(`SELECT id, bill_number, customer_name, grand_total, payment_mode, payment_status, created_at FROM bills WHERE ${whereClause} ORDER BY created_at DESC`).all(...params);

  res.json({
    totalBills: summary.total_bills,
    totalRevenue: summary.total_revenue,
    avgBillValue: Math.round(summary.avg_bill_value * 100) / 100,
    topProduct: topProduct || { product_name: 'N/A', total_qty: 0, total_revenue: 0 },
    bills,
  });
};

exports.productSales = (req, res) => {
  const { from, to } = req.query;
  let where = ['1=1'];
  let params = [];
  if (from) { where.push('b.created_at >= ?'); params.push(from); }
  if (to) { where.push('b.created_at <= ?'); params.push(to + ' 23:59:59'); }
  const whereClause = where.join(' AND ');

  const data = db.prepare(`
    SELECT bi.product_id, bi.product_name, p.sku, c.name as category, SUM(bi.quantity) as total_units, SUM(bi.line_total) as total_revenue
    FROM bill_items bi
    JOIN bills b ON b.id = bi.bill_id
    LEFT JOIN products p ON p.id = bi.product_id
    LEFT JOIN categories c ON c.id = p.category_id
    WHERE ${whereClause}
    GROUP BY bi.product_id
    ORDER BY total_revenue DESC
  `).all(...params);

  res.json(data);
};

exports.stockReport = (req, res) => {
  const data = db.prepare(`
    SELECT p.*, c.name as category_name,
      CASE
        WHEN p.current_stock = 0 THEN 'out_of_stock'
        WHEN p.current_stock <= p.reorder_level THEN 'low_stock'
        ELSE 'in_stock'
      END as stock_status
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    ORDER BY p.current_stock ASC
  `).all();
  res.json(data);
};

exports.exportProductSalesCSV = (req, res) => {
  const { from, to } = req.query;
  let where = ['1=1'];
  let params = [];
  if (from) { where.push('b.created_at >= ?'); params.push(from); }
  if (to) { where.push('b.created_at <= ?'); params.push(to + ' 23:59:59'); }
  const whereClause = where.join(' AND ');

  const data = db.prepare(`
    SELECT bi.product_name as "Product Name", p.sku as "SKU", c.name as "Category", SUM(bi.quantity) as "Units Sold", SUM(bi.line_total) as "Revenue"
    FROM bill_items bi
    JOIN bills b ON b.id = bi.bill_id
    LEFT JOIN products p ON p.id = bi.product_id
    LEFT JOIN categories c ON c.id = p.category_id
    WHERE ${whereClause}
    GROUP BY bi.product_id
    ORDER BY "Revenue" DESC
  `).all(...params);

  let csv = 'Product Name,SKU,Category,Units Sold,Revenue\n';
  data.forEach(row => {
    csv += `"${row['Product Name']}","${row['SKU']}","${row['Category']}",${row['Units Sold']},${row['Revenue']}\n`;
  });

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename=product-sales-report.csv');
  res.send(csv);
};

exports.exportStockCSV = (req, res) => {
  const data = db.prepare(`
    SELECT p.name as "Product Name", p.sku as "SKU", c.name as "Category", p.current_stock as "Current Stock", p.reorder_level as "Reorder Level",
      CASE
        WHEN p.current_stock = 0 THEN 'Out of Stock'
        WHEN p.current_stock <= p.reorder_level THEN 'Low Stock'
        ELSE 'In Stock'
      END as "Status"
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    ORDER BY p.name ASC
  `).all();

  let csv = 'Product Name,SKU,Category,Current Stock,Reorder Level,Status\n';
  data.forEach(row => {
    csv += `"${row['Product Name']}","${row['SKU']}","${row['Category']}",${row['Current Stock']},${row['Reorder Level']},"${row['Status']}"\n`;
  });

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename=stock-report.csv');
  res.send(csv);
};
