import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import api from '../utils/axios';
import { toast } from 'sonner';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Badge } from '../components/ui/badge';
import { Skeleton } from '../components/ui/skeleton';
import { Card, CardContent } from '../components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '../components/ui/table';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '../components/ui/select';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '../components/ui/alert-dialog';
import { formatCurrency, formatDate, getPaymentStatusVariant } from '../lib/utils';
import { Search, Eye, Printer, Trash2, FileText, X, Filter } from 'lucide-react';
import jsPDF from 'jspdf';
import 'jspdf-autotable';

const PAYMENT_STATUSES = ['All', 'Paid', 'Unpaid', 'Partial'];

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

export default function BillsPage() {
  const { user } = useAuth();
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const debounceRef = useRef(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [alertOpen, setAlertOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchBills = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page };
      if (search) params.search = search;
      if (paymentStatus && paymentStatus !== 'All') params.payment_status = paymentStatus;
      if (from) params.from = from;
      if (to) params.to = to;
      const res = await api.get('/bills', { params });
      const data = res.data;
      setBills(data.bills || data.data || data);
      setTotalPages(data.totalPages || data.pages || 1);
      setTotal(data.total || 0);
    } catch (err) {
      toast.error('Failed to fetch bills');
    } finally {
      setLoading(false);
    }
  }, [page, search, paymentStatus, from, to]);

  useEffect(() => {
    fetchBills();
  }, [fetchBills]);

  useEffect(() => {
    setPage(1);
  }, [search, paymentStatus, from, to]);

  const handleSearchChange = (value) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setSearch(value), 300);
  };

  const openDeleteDialog = (bill) => {
    setDeleteTarget(bill);
    setAlertOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/bills/${deleteTarget._id || deleteTarget.id}`);
      toast.success('Bill deleted successfully');
      setAlertOpen(false);
      setDeleteTarget(null);
      fetchBills();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete bill');
    } finally {
      setDeleting(false);
    }
  };

  const handlePrint = async (bill) => {
    try {
      const res = await api.get(`/bills/${bill._id || bill.id}`);
      const data = res.data.bill || res.data.data || res.data;
      generatePDF(data);
    } catch {
      generatePDF(bill);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-800">Bills</h1>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search bill no. or customer..."
                defaultValue={search}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="pl-9"
              />
            </div>
            <div className="w-36">
              <Select value={paymentStatus} onValueChange={setPaymentStatus}>
                <SelectTrigger>
                  <div className="flex items-center gap-2">
                    <Filter className="h-4 w-4 text-slate-400" />
                    <SelectValue placeholder="Status" />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-slate-500 block mb-1">From</label>
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" />
            </div>
            <div>
              <label className="text-xs text-slate-500 block mb-1">To</label>
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" />
            </div>
            {(search || paymentStatus || from || to) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => { setSearch(''); setPaymentStatus(''); setFrom(''); setTo(''); }}
                className="gap-1 mt-5"
              >
                <X className="h-4 w-4" />
                Clear
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-4 space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : bills.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400">
              <FileText className="h-16 w-16 mb-4" />
              <p className="text-lg font-medium">No bills found</p>
              <p className="text-sm">Try adjusting your search or filters</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bill#</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Payment Mode</TableHead>
                  <TableHead>Payment Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bills.map((bill) => (
                  <TableRow key={bill._id || bill.id}>
                    <TableCell className="font-mono text-xs font-medium">
                      {bill.bill_number || (bill._id || bill.id).toString().slice(-6).toUpperCase()}
                    </TableCell>
                    <TableCell className="font-medium">{bill.customer_name || 'Walk-in'}</TableCell>
                    <TableCell className="whitespace-nowrap">{formatDate(bill.date || bill.createdAt)}</TableCell>
                    <TableCell>{(bill.items || []).length}</TableCell>
                    <TableCell className="font-semibold">{formatCurrency(bill.grand_total || 0)}</TableCell>
                    <TableCell className="capitalize">{bill.payment_mode}</TableCell>
                    <TableCell>
                      <Badge variant={getPaymentStatusVariant(bill.payment_status)}>
                        {bill.payment_status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Link to={`/bills/${bill._id || bill.id}`}>
                          <Button variant="ghost" size="icon">
                            <Eye className="h-4 w-4 text-blue-600" />
                          </Button>
                        </Link>
                        <Button variant="ghost" size="icon" onClick={() => handlePrint(bill)}>
                          <Printer className="h-4 w-4 text-slate-600" />
                        </Button>
                        {user?.role === 'admin' && (
                          <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(bill)}>
                            <Trash2 className="h-4 w-4 text-red-600" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-slate-500">
            Showing page {page} of {totalPages} ({total} total)
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      <AlertDialog open={alertOpen} onOpenChange={setAlertOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete bill #
              <strong>{deleteTarget?.bill_number || (deleteTarget?._id || deleteTarget?.id || '').toString().slice(-6).toUpperCase()}</strong>.
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleting} className="bg-red-600 hover:bg-red-700">
              {deleting ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
