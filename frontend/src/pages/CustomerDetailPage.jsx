import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../utils/axios';
import { toast } from 'sonner';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Skeleton } from '../components/ui/skeleton';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '../components/ui/table';
import { formatCurrency, formatDate, getPaymentStatusVariant } from '../lib/utils';
import { ArrowLeft, Eye, FileText, Phone, Mail, User } from 'lucide-react';

export default function CustomerDetailPage() {
  const { id } = useParams();
  const [customer, setCustomer] = useState(null);
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const res = await api.get(`/customers/${id}/bills`);
        const data = res.data;
        setCustomer(data.customer || data);
        setBills(data.bills || []);
      } catch (err) {
        toast.error('Failed to fetch customer details');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [id]);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 rounded-lg" />
        <Skeleton className="h-72 rounded-lg" />
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-slate-400">
        <User className="h-16 w-16 mb-4" />
        <p className="text-lg font-medium">Customer not found</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link to="/customers">
          <Button variant="outline" size="sm" className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            Back to Customers
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5 text-blue-500" />
            {customer.name}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
              <Phone className="h-5 w-5 text-slate-400" />
              <div>
                <p className="text-xs text-slate-500">Phone</p>
                <p className="font-medium">{customer.phone || '-'}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
              <Mail className="h-5 w-5 text-slate-400" />
              <div>
                <p className="text-xs text-slate-500">Email</p>
                <p className="font-medium">{customer.email || '-'}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
              <FileText className="h-5 w-5 text-slate-400" />
              <div>
                <p className="text-xs text-slate-500">Total Bills</p>
                <p className="font-medium">{customer.total_bills ?? bills.length}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
              <FileText className="h-5 w-5 text-slate-400" />
              <div>
                <p className="text-xs text-slate-500">Total Spent</p>
                <p className="font-medium">{formatCurrency(customer.total_spent || 0)}</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Bill History</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {bills.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400">
              <FileText className="h-12 w-12 mb-3" />
              <p className="text-base font-medium">No bills yet</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bill#</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Subtotal</TableHead>
                  <TableHead>Tax</TableHead>
                  <TableHead>Discount</TableHead>
                  <TableHead>Grand Total</TableHead>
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
                    <TableCell className="whitespace-nowrap">{formatDate(bill.date || bill.createdAt)}</TableCell>
                    <TableCell>{formatCurrency(bill.subtotal || 0)}</TableCell>
                    <TableCell>{formatCurrency((bill.tax_amount || bill.tax) || 0)}</TableCell>
                    <TableCell>{formatCurrency(bill.discount || 0)}</TableCell>
                    <TableCell className="font-semibold">{formatCurrency(bill.grand_total || 0)}</TableCell>
                    <TableCell className="capitalize">{bill.payment_mode || '-'}</TableCell>
                    <TableCell>
                      <Badge variant={getPaymentStatusVariant(bill.payment_status)}>
                        {bill.payment_status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Link to={`/bills/${bill._id || bill.id}`}>
                        <Button variant="ghost" size="icon">
                          <Eye className="h-4 w-4 text-blue-600" />
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
