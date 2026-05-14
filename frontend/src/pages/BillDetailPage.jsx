import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../utils/axios';
import { toast } from 'sonner';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Skeleton } from '../components/ui/skeleton';
import { Card, CardContent } from '../components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '../components/ui/table';
import { formatCurrency, formatDate, getPaymentStatusVariant } from '../lib/utils';
import { ArrowLeft, Download, FileText } from 'lucide-react';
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
  const billNum = bill.bill_number || bill._id?.slice(-6).toUpperCase() || '#';
  const billDate = bill.date ? new Date(bill.date).toLocaleDateString('en-IN') : '';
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

export default function BillDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [bill, setBill] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchBill = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/bills/${id}`);
      setBill(res.data.bill || res.data.data || res.data);
    } catch (err) {
      toast.error('Failed to fetch bill details');
      navigate('/bills');
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => {
    fetchBill();
  }, [fetchBill]);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Card>
          <CardContent className="p-6 space-y-4">
            <Skeleton className="h-6 w-64" />
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-6 w-32" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!bill) return null;

  const items = bill.items || [];
  const taxMap = {};
  items.forEach((item) => {
    const rate = item.tax_percent || 0;
    const tax = (item.line_total || 0) * rate / 100;
    taxMap[rate] = (taxMap[rate] || 0) + tax;
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between no-print">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/bills')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-2xl font-bold text-slate-800">
            Bill #{bill.bill_number || id.toString().slice(-6).toUpperCase()}
          </h1>
        </div>
        <div className="flex gap-2">
          <Link to="/bills">
            <Button variant="outline" className="gap-2">
              <ArrowLeft className="h-4 w-4" />
              Back to Bills
            </Button>
          </Link>
          <Button variant="default" onClick={() => generatePDF(bill)} className="gap-2">
            <Download className="h-4 w-4" />
            Download PDF
          </Button>
        </div>
      </div>

      {/* Invoice */}
      <Card className="print:shadow-none print:border-0">
        <CardContent className="p-8">
          {/* Header */}
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-slate-800">StorePro</h2>
            <p className="text-xl text-slate-500 mt-1">INVOICE</p>
          </div>

          {/* Bill meta */}
          <div className="flex justify-between items-start mb-8">
            <div>
              <p className="text-sm text-slate-500">Bill No:</p>
              <p className="font-semibold">{bill.bill_number || id.toString().slice(-6).toUpperCase()}</p>
            </div>
            <div className="text-right">
              <p className="text-sm text-slate-500">Date:</p>
              <p className="font-semibold">{formatDate(bill.date || bill.createdAt)}</p>
            </div>
          </div>

          {/* Customer & Payment info */}
          <div className="grid grid-cols-2 gap-8 mb-8 p-4 bg-slate-50 rounded-lg">
            <div>
              <p className="text-sm text-slate-500">Customer</p>
              <p className="font-semibold">{bill.customer_name || 'Walk-in Customer'}</p>
              {bill.customer_phone && (
                <p className="text-sm text-slate-600">{bill.customer_phone}</p>
              )}
            </div>
            <div className="text-right">
              <p className="text-sm text-slate-500">Payment</p>
              <p className="font-semibold capitalize">{bill.payment_mode}</p>
              <Badge variant={getPaymentStatusVariant(bill.payment_status)}>
                {bill.payment_status}
              </Badge>
            </div>
          </div>

          {/* Items table */}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">#</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Quantity</TableHead>
                <TableHead>Unit Price</TableHead>
                <TableHead>Tax %</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item, idx) => (
                <TableRow key={idx}>
                  <TableCell className="text-slate-500">{idx + 1}</TableCell>
                  <TableCell className="font-medium">{item.product_name || item.product?.name || '-'}</TableCell>
                  <TableCell>{item.quantity}</TableCell>
                  <TableCell>{formatCurrency(item.unit_price)}</TableCell>
                  <TableCell>{item.tax_percent || 0}%</TableCell>
                  <TableCell className="text-right font-semibold">{formatCurrency(item.line_total)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {/* Totals */}
          <div className="flex justify-end mt-6">
            <div className="w-72 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">Subtotal</span>
                <span>{formatCurrency(bill.subtotal || 0)}</span>
              </div>
              {Object.entries(taxMap).length > 0 && (
                <>
                  <div className="border-t pt-2">
                    <p className="text-xs text-slate-400 mb-1">Tax Breakdown</p>
                    {Object.entries(taxMap).map(([rate, amount]) => (
                      <div key={rate} className="flex justify-between text-sm">
                        <span className="text-slate-500">GST {rate}%</span>
                        <span>{formatCurrency(amount)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-between text-sm border-t pt-1">
                    <span className="text-slate-500">Total Tax</span>
                    <span>{formatCurrency(bill.total_tax || Object.values(taxMap).reduce((s, v) => s + v, 0))}</span>
                  </div>
                </>
              )}
              {Number(bill.discount) > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Discount</span>
                  <span className="text-red-600">-{formatCurrency(bill.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-bold border-t pt-2">
                <span>Grand Total</span>
                <span>{formatCurrency(bill.grand_total || 0)}</span>
              </div>
            </div>
          </div>

          {/* Payment details */}
          <div className="mt-8 pt-6 border-t flex justify-between text-sm text-slate-500">
            <div>
              <span className="font-medium text-slate-700">Payment Mode: </span>
              <span className="capitalize">{bill.payment_mode}</span>
            </div>
            <div>
              <span className="font-medium text-slate-700">Payment Status: </span>
              <Badge variant={getPaymentStatusVariant(bill.payment_status)}>
                {bill.payment_status}
              </Badge>
            </div>
          </div>

          {/* Footer */}
          <div className="mt-8 text-center text-sm text-slate-400">
            Thank you for your business!
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
