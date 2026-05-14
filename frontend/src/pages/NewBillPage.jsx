import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../utils/axios';
import { toast } from 'sonner';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Badge } from '../components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '../components/ui/table';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '../components/ui/select';
import { formatCurrency } from '../lib/utils';
import { Plus, Search, Trash2, Printer, Save } from 'lucide-react';
import jsPDF from 'jspdf';
import 'jspdf-autotable';

function generatePDF(bill) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFontSize(22);
  doc.setFont('helvetica', 'bold');
  doc.text('StorePro', pageWidth / 2, 30, { align: 'center' });

  doc.setFontSize(16);
  doc.setFont('helvetica', 'normal');
  doc.text('INVOICE', pageWidth / 2, 40, { align: 'center' });

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  const billNum = bill.bill_number || bill._id?.slice(-6).toUpperCase() || '#';
  const billDate = bill.date ? new Date(bill.date).toLocaleDateString('en-IN') : new Date().toLocaleDateString('en-IN');
  doc.text(`Bill No: ${billNum}`, 14, 55);
  doc.text(`Date: ${billDate}`, pageWidth - 14, 55, { align: 'right' });

  doc.setFontSize(10);
  doc.text('Customer:', 14, 68);
  doc.setFont('helvetica', 'bold');
  doc.text(bill.customer_name || 'Walk-in Customer', 14, 75);
  doc.setFont('helvetica', 'normal');
  if (bill.customer_phone) {
    doc.text(`Phone: ${bill.customer_phone}`, 14, 82);
  }

  const items = bill.items || [];
  const tableData = items.map((item, i) => [
    i + 1,
    item.product_name || item.product?.name || '-',
    item.quantity,
    formatCurrency(item.unit_price).replace('₹', '').trim(),
    `${item.tax_percent || 0}%`,
    formatCurrency(item.line_total).replace('₹', '').trim(),
  ]);

  doc.autoTable({
    startY: 92,
    head: [['#', 'Product', 'Qty', 'Rate', 'Tax%', 'Total']],
    body: tableData,
    headStyles: { fillColor: [59, 130, 246] },
    styles: { fontSize: 9 },
    columnStyles: { 0: { cellWidth: 10 }, 1: { cellWidth: 70 } },
  });

  const finalY = doc.lastAutoTable.finalY + 8;

  const taxMap = {};
  items.forEach((item) => {
    const rate = item.tax_percent || 0;
    const tax = (item.line_total || 0) * rate / 100;
    taxMap[rate] = (taxMap[rate] || 0) + tax;
  });

  doc.setFontSize(10);
  let y = finalY;
  doc.text('Subtotal:', pageWidth - 80, y);
  doc.text(formatCurrency(bill.subtotal || 0), pageWidth - 14, y, { align: 'right' });
  y += 7;

  Object.entries(taxMap).forEach(([rate, amount]) => {
    doc.text(`GST ${rate}%:`, pageWidth - 80, y);
    doc.text(formatCurrency(amount), pageWidth - 14, y, { align: 'right' });
    y += 7;
  });

  if (bill.discount > 0) {
    doc.text('Discount:', pageWidth - 80, y);
    doc.text(`-${formatCurrency(bill.discount)}`, pageWidth - 14, y, { align: 'right' });
    y += 7;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Grand Total:', pageWidth - 80, y + 2);
  doc.text(formatCurrency(bill.grand_total || 0), pageWidth - 14, y + 2, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Thank you for your business!', pageWidth / 2, doc.internal.pageSize.getHeight() - 20, { align: 'center' });

  doc.output('dataurlnewwindow');
}

export default function NewBillPage() {
  const navigate = useNavigate();
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [items, setItems] = useState([]);
  const [discount, setDiscount] = useState(0);
  const [paymentMode, setPaymentMode] = useState('cash');
  const [paymentStatus, setPaymentStatus] = useState('paid');
  const [saving, setSaving] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const searchRef = useRef(null);
  const debounceRef = useRef(null);

  const searchProducts = useCallback(async (q) => {
    if (!q.trim()) {
      setSearchResults([]);
      return;
    }
    try {
      const res = await api.get('/products/search', { params: { q } });
      setSearchResults(res.data.products || res.data.data || res.data);
    } catch {
      setSearchResults([]);
    }
  }, []);

  const handleSearchChange = (value) => {
    setSearchQuery(value);
    setShowDropdown(true);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => searchProducts(value), 300);
  };

  const addItem = (product) => {
    const existing = items.find(
      (i) => (i.product_id === product._id || i.product_id === product.id)
    );
    if (existing) {
      setItems((prev) =>
        prev.map((i) =>
          (i.product_id === product._id || i.product_id === product.id)
            ? { ...i, quantity: i.quantity + 1, line_total: (i.quantity + 1) * i.unit_price }
            : i
        )
      );
    } else {
      const unitPrice = Number(product.selling_price) || 0;
      setItems((prev) => [
        ...prev,
        {
          product_id: product._id || product.id,
          product_name: product.name,
          sku: product.sku,
          unit_price: unitPrice,
          quantity: 1,
          tax_percent: product.tax_percent || 0,
          line_total: unitPrice,
        },
      ]);
    }
    setSearchQuery('');
    setSearchResults([]);
    setShowDropdown(false);
  };

  useEffect(() => {
    function handleClickOutside(e) {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const updateItem = (productId, field, value) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.product_id !== productId) return item;
        const updated = { ...item, [field]: value };
        if (field === 'quantity' || field === 'unit_price') {
          updated.line_total = Number(updated.quantity) * Number(updated.unit_price);
        }
        if (field === 'tax_percent') {
          updated.line_total = Number(updated.quantity) * Number(updated.unit_price);
        }
        return updated;
      })
    );
  };

  const removeItem = (productId) => {
    setItems((prev) => prev.filter((i) => i.product_id !== productId));
  };

  const subtotal = items.reduce((sum, i) => sum + i.line_total, 0);
  const taxMap = {};
  items.forEach((i) => {
    const rate = i.tax_percent || 0;
    taxMap[rate] = (taxMap[rate] || 0) + i.line_total * rate / 100;
  });
  const totalTax = Object.values(taxMap).reduce((s, v) => s + v, 0);
  const disc = Number(discount) || 0;
  const grandTotal = subtotal + totalTax - disc;

  const buildPayload = () => ({
    customer_id: null,
    customer_name: customerName,
    customer_phone: customerPhone,
    date,
    items: items.map((i) => ({
      product_id: i.product_id,
      product_name: i.product_name,
      quantity: Number(i.quantity),
      unit_price: Number(i.unit_price),
      tax_percent: Number(i.tax_percent),
      line_total: i.line_total,
    })),
    discount: disc,
    payment_mode: paymentMode,
    payment_status: paymentStatus,
    subtotal,
    total_tax: totalTax,
    grand_total: grandTotal,
  });

  const handleSave = async (andPrint = false) => {
    if (!customerName.trim()) {
      toast.error('Customer name is required');
      return;
    }
    if (items.length === 0) {
      toast.error('Add at least one item to the bill');
      return;
    }
    setSaving(true);
    try {
      const res = await api.post('/bills', buildPayload());
      const bill = res.data.bill || res.data.data || res.data;
      toast.success('Bill saved successfully');
      if (andPrint) {
        generatePDF(bill);
      }
      navigate(`/bills/${bill._id || bill.id}`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save bill');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-800">New Bill</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column */}
        <div className="lg:col-span-2 space-y-6">
          {/* Customer & Date */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Customer Details</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="text-sm font-medium text-slate-700">Customer Name *</label>
                  <Input
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Enter customer name"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-slate-700">Phone</label>
                  <Input
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Optional"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-slate-700">Date</label>
                  <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Product search */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Add Items</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="relative" ref={searchRef}>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Search products by name or SKU..."
                    value={searchQuery}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    onFocus={() => searchQuery && setShowDropdown(true)}
                    className="pl-9"
                  />
                </div>
                {showDropdown && searchResults.length > 0 && (
                  <div className="absolute z-10 mt-1 w-full bg-white border rounded-md shadow-lg max-h-60 overflow-auto">
                    {searchResults.map((p) => (
                      <button
                        key={p._id || p.id}
                        type="button"
                        onClick={() => addItem(p)}
                        className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center justify-between border-b last:border-b-0"
                      >
                        <div>
                          <p className="text-sm font-medium">{p.name}</p>
                          <p className="text-xs text-slate-500">SKU: {p.sku}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-semibold">{formatCurrency(p.selling_price)}</p>
                          <p className={`text-xs ${p.current_stock > 0 ? 'text-green-600' : 'text-red-600'}`}>
                            Stock: {p.current_stock}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Items table */}
          {items.length > 0 && (
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">#</TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead>Unit Price</TableHead>
                      <TableHead>Qty</TableHead>
                      <TableHead>Tax %</TableHead>
                      <TableHead>Line Total</TableHead>
                      <TableHead className="w-12"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((item, idx) => (
                      <TableRow key={item.product_id}>
                        <TableCell className="text-slate-500">{idx + 1}</TableCell>
                        <TableCell className="font-medium">{item.product_name}</TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.unit_price}
                            onChange={(e) => updateItem(item.product_id, 'unit_price', Number(e.target.value))}
                            className="w-24 h-8 text-sm"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) => updateItem(item.product_id, 'quantity', Number(e.target.value))}
                            className="w-20 h-8 text-sm"
                          />
                        </TableCell>
                        <TableCell>
                          <Select
                            value={String(item.tax_percent)}
                            onValueChange={(v) => updateItem(item.product_id, 'tax_percent', Number(v))}
                          >
                            <SelectTrigger className="w-20 h-8">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {[0, 5, 12, 18, 28].map((t) => (
                                <SelectItem key={t} value={String(t)}>{t}%</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell className="font-semibold">{formatCurrency(item.line_total)}</TableCell>
                        <TableCell>
                          <Button variant="ghost" size="icon" onClick={() => removeItem(item.product_id)}>
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right column - Summary */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Bill Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2 text-sm">
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">Subtotal</span>
                  <span className="font-medium">{formatCurrency(subtotal)}</span>
                </div>
                {Object.entries(taxMap).length > 0 && (
                  <div className="border-t pt-2">
                    <p className="text-xs text-slate-400 mb-1">Tax Breakdown</p>
                    {Object.entries(taxMap).map(([rate, amount]) => (
                      <div key={rate} className="flex justify-between py-0.5 text-xs">
                        <span className="text-slate-500">GST {rate}%</span>
                        <span>{formatCurrency(amount)}</span>
                      </div>
                    ))}
                    <div className="flex justify-between py-1 font-medium text-sm border-t mt-1">
                      <span>Total Tax</span>
                      <span>{formatCurrency(totalTax)}</span>
                    </div>
                  </div>
                )}
                <div className="flex items-center justify-between border-t pt-2">
                  <span className="text-slate-500">Discount</span>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={discount}
                    onChange={(e) => setDiscount(Number(e.target.value))}
                    className="w-28 h-8 text-sm text-right"
                  />
                </div>
                <div className="flex justify-between py-2 border-t border-b text-lg font-bold">
                  <span>Grand Total</span>
                  <span>{formatCurrency(grandTotal)}</span>
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <div>
                  <label className="text-sm font-medium text-slate-700">Payment Mode</label>
                  <div className="flex gap-2 mt-1">
                    {['cash', 'card', 'upi'].map((mode) => (
                      <Button
                        key={mode}
                        type="button"
                        variant={paymentMode === mode ? 'default' : 'outline'}
                        size="sm"
                        className="flex-1"
                        onClick={() => setPaymentMode(mode)}
                      >
                        {mode === 'upi' ? 'UPI' : mode.charAt(0).toUpperCase() + mode.slice(1)}
                      </Button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-slate-700">Payment Status</label>
                  <Select value={paymentStatus} onValueChange={setPaymentStatus}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="paid">Paid</SelectItem>
                      <SelectItem value="unpaid">Unpaid</SelectItem>
                      <SelectItem value="partial">Partial</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <Button
                  className="w-full gap-2"
                  onClick={() => handleSave(false)}
                  disabled={saving || items.length === 0}
                >
                  <Save className="h-4 w-4" />
                  {saving ? 'Saving...' : 'Save Bill'}
                </Button>
                <Button
                  variant="outline"
                  className="w-full gap-2"
                  onClick={() => handleSave(true)}
                  disabled={saving || items.length === 0}
                >
                  <Printer className="h-4 w-4" />
                  {saving ? 'Saving...' : 'Save & Print'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
