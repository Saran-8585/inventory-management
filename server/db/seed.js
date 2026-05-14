const bcrypt = require('bcryptjs');
const db = require('./database');

function seed() {
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get();
  if (userCount.count > 0) {
    console.log('Database already seeded. Skipping.');
    return;
  }

  console.log('Seeding database...');

  const salt = bcrypt.genSaltSync(10);

  const insertUser = db.prepare('INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)');
  const insertCategory = db.prepare('INSERT INTO categories (name, description) VALUES (?, ?)');
  const insertProduct = db.prepare(`INSERT INTO products (name, sku, category_id, unit, buying_price, selling_price, tax_percent, current_stock, reorder_level, description, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const insertCustomer = db.prepare(`INSERT INTO customers (name, phone, email, total_bills, total_spent) VALUES (?, ?, ?, ?, ?)`);
  const insertBill = db.prepare(`INSERT INTO bills (bill_number, customer_id, customer_name, customer_phone, subtotal, tax_total, discount, grand_total, payment_mode, payment_status, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const insertBillItem = db.prepare(`INSERT INTO bill_items (bill_id, product_id, product_name, quantity, unit_price, tax_percent, line_total) VALUES (?, ?, ?, ?, ?, ?, ?)`);
  const insertStockAdjustment = db.prepare(`INSERT INTO stock_adjustments (product_id, type, quantity, reason, notes, adjusted_by, bill_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  const updateProductStock = db.prepare('UPDATE products SET current_stock = current_stock - ? WHERE id = ?');
  const updateCustomerStats = db.prepare('UPDATE customers SET total_bills = total_bills + ?, total_spent = total_spent + ? WHERE id = ?');

  db.transaction(() => {
    // Clear existing data
    db.exec('DELETE FROM stock_adjustments');
    db.exec('DELETE FROM bill_items');
    db.exec('DELETE FROM bills');
    db.exec('DELETE FROM customers');
    db.exec('DELETE FROM products');
    db.exec('DELETE FROM categories');
    db.exec('DELETE FROM users');

    // Users
    insertUser.run('Admin User', 'admin@store.com', bcrypt.hashSync('admin123', salt), 'admin');
    insertUser.run('Staff One', 'staff@store.com', bcrypt.hashSync('staff123', salt), 'staff');
    insertUser.run('Staff Two', 'staff2@store.com', bcrypt.hashSync('staff123', salt), 'staff');

    // Categories
    const categories = [
      ['Electronics', 'Electronic items, gadgets, and accessories'],
      ['Groceries', 'Daily grocery and food items'],
      ['Beverages', 'Drinks and beverage products'],
      ['Stationery', 'Office and school stationery supplies'],
      ['Clothing', 'Apparel and fashion items'],
      ['Personal Care', 'Personal hygiene and care products'],
    ];
    categories.forEach(c => insertCategory.run(c[0], c[1]));

    // Products (40)
    const products = [
      ['LED Bulb 9W', 'ELE0001', 1, 'piece', 80, 149, 18, 50, 10, 'Energy-efficient LED bulb', 'active'],
      ['USB Cable Type-C', 'ELE0002', 1, 'piece', 60, 99, 18, 120, 20, 'Fast charging USB cable', 'active'],
      ['Bluetooth Speaker', 'ELE0003', 1, 'piece', 400, 799, 18, 15, 5, 'Portable bluetooth speaker', 'active'],
      ['Wireless Mouse', 'ELE0004', 1, 'piece', 250, 499, 18, 30, 10, 'Ergonomic wireless mouse', 'active'],
      ['Power Bank 10000mAh', 'ELE0005', 1, 'piece', 500, 999, 18, 8, 5, 'High capacity power bank', 'active'],
      ['Headphones Wired', 'ELE0006', 1, 'piece', 300, 599, 18, 20, 10, 'Wired over-ear headphones', 'active'],
      ['HDMI Cable 1.5m', 'ELE0007', 1, 'piece', 120, 249, 18, 45, 10, 'High-speed HDMI cable', 'active'],
      ['Mobile Charger 33W', 'ELE0008', 1, 'piece', 350, 699, 18, 12, 5, 'Fast mobile charger', 'active'],
      ['Pendrive 64GB', 'ELE0009', 1, 'piece', 400, 749, 18, 25, 10, 'USB 3.0 pendrive', 'active'],
      ['Extension Cord 3m', 'ELE0010', 1, 'piece', 150, 299, 18, 18, 5, '3 meter extension cord', 'active'],
      ['Basmati Rice 1kg', 'GRO0001', 2, 'kg', 80, 129, 5, 40, 10, 'Premium basmati rice', 'active'],
      ['Toor Dal 1kg', 'GRO0002', 2, 'kg', 90, 149, 5, 35, 10, 'Arhar dal', 'active'],
      ['Cooking Oil 1L', 'GRO0003', 2, 'litre', 120, 199, 5, 25, 10, 'Refined sunflower oil', 'active'],
      ['Wheat Flour 5kg', 'GRO0004', 2, 'kg', 120, 199, 5, 15, 5, 'Whole wheat atta', 'active'],
      ['Sugar 1kg', 'GRO0005', 2, 'kg', 35, 49, 5, 60, 15, 'Fine grain sugar', 'active'],
      ['Salt 1kg', 'GRO0006', 2, 'kg', 15, 25, 5, 80, 20, 'Iodised salt', 'active'],
      ['Tea Powder 250g', 'GRO0007', 2, 'piece', 100, 179, 5, 22, 10, 'Premium tea leaves', 'active'],
      ['Biscuits Packet', 'GRO0008', 2, 'piece', 20, 35, 5, 100, 20, 'Assorted biscuits', 'active'],
      ['Cold Drink 750ml', 'BEV0001', 3, 'litre', 25, 45, 12, 150, 30, 'Carbonated soft drink', 'active'],
      ['Packaged Water 1L', 'BEV0002', 3, 'litre', 12, 20, 12, 200, 50, 'Mineral water bottle', 'active'],
      ['Fruit Juice 1L', 'BEV0003', 3, 'litre', 60, 99, 12, 18, 10, 'Mixed fruit juice', 'active'],
      ['Green Tea Box', 'BEV0004', 3, 'piece', 100, 189, 12, 10, 5, '50 tea bags box', 'active'],
      ['Energy Drink 250ml', 'BEV0005', 3, 'piece', 60, 99, 12, 30, 10, 'Energy boosting drink', 'active'],
      ['Coffee Jar 100g', 'BEV0006', 3, 'piece', 150, 269, 12, 14, 5, 'Instant coffee powder', 'active'],
      ['Notebook A4 200pg', 'STA0001', 4, 'piece', 80, 149, 5, 40, 10, 'Hardbound notebook', 'active'],
      ['Ball Pen Pack', 'STA0002', 4, 'piece', 30, 59, 5, 100, 20, 'Pack of 10 ball pens', 'active'],
      ['Pencil Box', 'STA0003', 4, 'piece', 40, 79, 5, 35, 10, 'Plastic pencil box', 'active'],
      ['Stapler Machine', 'STA0004', 4, 'piece', 60, 119, 5, 20, 5, 'Heavy duty stapler', 'active'],
      ['Glue Stick Pack', 'STA0005', 4, 'piece', 25, 49, 5, 45, 10, 'Pack of 5 glue sticks', 'active'],
      ['Whiteboard Marker', 'STA0006', 4, 'piece', 20, 39, 5, 60, 15, 'Set of 4 markers', 'active'],
      ['T-Shirt Cotton', 'CLO0001', 5, 'piece', 200, 399, 5, 30, 10, 'Cotton round neck t-shirt', 'active'],
      ['Jeans Regular', 'CLO0002', 5, 'piece', 500, 999, 5, 10, 5, 'Regular fit denim jeans', 'active'],
      ['Socks Pair', 'CLO0003', 5, 'piece', 40, 79, 5, 80, 20, 'Cotton socks pair', 'active'],
      ['Belt Leather', 'CLO0004', 5, 'piece', 200, 399, 5, 15, 5, 'Genuine leather belt', 'active'],
      ['Cap Baseball', 'CLO0005', 5, 'piece', 100, 199, 5, 25, 10, 'Adjustable baseball cap', 'active'],
      ['Toothpaste 100g', 'PER0001', 6, 'piece', 50, 99, 12, 50, 10, 'Herbal toothpaste', 'active'],
      ['Shampoo 200ml', 'PER0002', 6, 'litre', 120, 199, 12, 20, 10, 'Anti-hairfall shampoo', 'active'],
      ['Soap Pack', 'PER0003', 6, 'piece', 40, 79, 12, 45, 10, 'Pack of 3 soap bars', 'active'],
      ['Hand Sanitizer 500ml', 'PER0004', 6, 'litre', 60, 119, 12, 0, 10, 'Alcohol based sanitizer', 'active'],
      ['Moisturizer Cream 50g', 'PER0005', 6, 'piece', 100, 199, 12, 8, 5, 'Skin moisturizer cream', 'active'],
    ];
    products.forEach(p => insertProduct.run(...p));

    // Customers
    const customers = [
      ['Ramesh Kumar', '9876543210', 'ramesh@email.com', 0, 0],
      ['Priya Sharma', '9876543211', 'priya@email.com', 0, 0],
      ['Amit Singh', '9876543212', 'amit@email.com', 0, 0],
      ['Sunita Patel', '9876543213', 'sunita@email.com', 0, 0],
      ['Vikram Verma', '9876543214', 'vikram@email.com', 0, 0],
    ];
    customers.forEach(c => insertCustomer.run(...c));

    // Helper to get random item
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

    // Product references for bills
    const allProducts = db.prepare('SELECT * FROM products').all();
    const productIds = allProducts.map(p => p.id);

    // Generate 30 bills across the last 30 days
    const paymentModes = ['cash', 'card', 'upi'];
    const paymentStatuses = ['paid', 'unpaid', 'partial'];
    const billNumbersByDate = {};

    let billCount = 1;
    for (let day = 29; day >= 0; day--) {
      const numBillsToday = day < 5 ? randInt(1, 3) : (day < 15 ? randInt(1, 2) : (Math.random() > 0.5 ? 1 : 0));
      if (numBillsToday === 0) continue;

      const date = new Date();
      date.setDate(date.getDate() - day);
      const dateStr = date.toISOString().split('T')[0].replace(/-/g, '');

      for (let b = 0; b < numBillsToday && billCount <= 30; b++) {
        if (!billNumbersByDate[dateStr]) billNumbersByDate[dateStr] = 0;
        billNumbersByDate[dateStr]++;
        const billNum = `INV-${dateStr}-${String(billNumbersByDate[dateStr]).padStart(3, '0')}`;
        const customerId = randInt(1, 5);
        const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(customerId);
        const paymentMode = pick(paymentModes);
        const paymentStatus = day > 20 ? 'paid' : pick(paymentStatuses);
        const userId = Math.random() > 0.5 ? 1 : 2;

        // Generate 1-5 items
        const numItems = randInt(1, 5);
        const selectedProductIds = [];
        const items = [];
        let subtotal = 0;
        let taxTotal = 0;

        for (let i = 0; i < numItems; i++) {
          let pid;
          do {
            pid = pick(productIds);
          } while (selectedProductIds.includes(pid));
          selectedProductIds.push(pid);

          const product = allProducts.find(p => p.id === pid);
          const qty = randInt(1, 5);
          // Don't reduce stock below 0 (for seed data realism, but we'll simulate stock was available)
          const lineTotal = qty * product.selling_price;
          const itemTax = lineTotal * (product.tax_percent / 100);
          subtotal += lineTotal;
          taxTotal += itemTax;

          items.push({
            product_id: product.id,
            product_name: product.name,
            quantity: qty,
            unit_price: product.selling_price,
            tax_percent: product.tax_percent,
            line_total: lineTotal,
          });

          // Reduce product stock
          const newStock = Math.max(0, product.current_stock - qty);
          db.prepare('UPDATE products SET current_stock = ? WHERE id = ?').run(newStock, product.id);
          product.current_stock = newStock;
        }

        const discount = Math.random() > 0.7 ? Math.round(subtotal * 0.05 * 100) / 100 : 0;
        const grandTotal = subtotal + taxTotal - discount;

        const billDate = new Date(date);
        billDate.setHours(randInt(9, 20), randInt(0, 59), randInt(0, 59));

        const billResult = insertBill.run(
          billNum, customerId, customer.name, customer.phone,
          Math.round(subtotal * 100) / 100,
          Math.round(taxTotal * 100) / 100,
          discount,
          Math.round(grandTotal * 100) / 100,
          paymentMode, paymentStatus, userId,
          billDate.toISOString().replace('T', ' ').split('.')[0]
        );

        const billId = billResult.lastInsertRowid;
        items.forEach(item => {
          insertBillItem.run(billId, item.product_id, item.product_name, item.quantity, item.unit_price, item.tax_percent, item.line_total);
          insertStockAdjustment.run(item.product_id, 'OUT', item.quantity, 'Sale', `Bill ${billNum}`, userId, billId, billDate.toISOString().replace('T', ' ').split('.')[0]);
        });

        updateCustomerStats.run(1, grandTotal, customerId);

        billCount++;
      }
    }

    // Additional stock adjustments for variety
    const adjReasons = ['Purchase', 'Return', 'Damage', 'Correction'];
    const adjProducts = db.prepare('SELECT id, current_stock FROM products WHERE current_stock > 0 LIMIT 10').all();
    adjProducts.forEach((p, i) => {
      const reason = pick(adjReasons);
      const type = ['Purchase', 'Return'].includes(reason) ? 'IN' : 'OUT';
      const qty = randInt(5, 20);
      const adjDate = new Date();
      adjDate.setDate(adjDate.getDate() - randInt(0, 25));
      insertStockAdjustment.run(
        p.id, type, qty, reason, `Auto seed adjustment ${i + 1}`,
        1, null, adjDate.toISOString().replace('T', ' ').split('.')[0]
      );
      if (type === 'IN') {
        db.prepare('UPDATE products SET current_stock = current_stock + ? WHERE id = ?').run(qty, p.id);
      }
    });

    // Set some products to out of stock / low stock for visual variety
    db.prepare('UPDATE products SET current_stock = 0 WHERE id = 19').run(); // Hand Sanitizer already 0
    db.prepare('UPDATE products SET current_stock = 3 WHERE id = 5').run(); // Power Bank low
    db.prepare('UPDATE products SET current_stock = 2 WHERE id = 23').run(); // Coffee low
    db.prepare('UPDATE products SET current_stock = 1 WHERE id = 32').run(); // Jeans low
    db.prepare('UPDATE products SET current_stock = 4 WHERE id = 34').run(); // Belt low

  })();

  console.log('Database seeded successfully!');
  console.log(' Admin: admin@store.com / admin123');
  console.log(' Staff: staff@store.com / staff123');
}

seed();

module.exports = seed;
