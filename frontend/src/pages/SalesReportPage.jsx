import { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import api from '../utils/axios';
import { toast } from 'sonner';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Badge } from '../components/ui/badge';
import { Skeleton } from '../components/ui/skeleton';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '../components/ui/table';
import { formatCurrency, formatDate, getPaymentStatusVariant } from '../lib/utils';
import { DollarSign, FileText, TrendingUp, Package, Search } from 'lucide-react';

const today = () => new Date().toISOString().split('T')[0];
const thirtyDaysAgo = () => {
  const d = new Date();
  d.setDate(d.getDate() - 30);
  return d.toISOString().split('T')[0];
};

export default function SalesReportPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [from, setFrom] = useState(thirtyDaysAgo());
  const [to, setTo] = useState(today());
  const [report, setReport] = useState(null);

  const fetchReport = async () => {
    if (!from || !to) {
      toast.error('Please select both from and to dates');
      return;
    }
    setLoading(true);
    try {
      const res = await api.get('/reports/sales', { params: { from, to } });
      setReport(res.data);
    } catch (err) {
      toast.error('Failed to fetch sales report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, []);

  const summaryCards = report ? [
    { label: 'Total Revenue', value: formatCurrency(report.totalRevenue || report.total_revenue || 0), icon: DollarSign, color: 'border-l-green-500', iconBg: 'bg-green-100 text-green-600' },
    { label: 'Total Bills', value: report.totalBills ?? report.total_bills ?? 0, icon: FileText, color: 'border-l-blue-500', iconBg: 'bg-blue-100 text-blue-600' },
    { label: 'Average Bill Value', value: formatCurrency(report.averageBillValue ?? report.average_bill_value ?? 0), icon: TrendingUp, color: 'border-l-purple-500', iconBg: 'bg-purple-100 text-purple-600' },
  ] : [];

  const topProduct = report?.topProduct || report?.top_product;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-800">Sales Report</h1>

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <label className="text-xs text-slate-500 block mb-1">From</label>
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-44" />
            </div>
            <div>
              <label className="text-xs text-slate-500 block mb-1">To</label>
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-44" />
            </div>
            <Button onClick={fetchReport} disabled={loading} className="gap-2">
              <Search className="h-4 w-4" />
              {loading ? 'Loading...' : 'Search'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 rounded-lg" />
          ))}
        </div>
      ) : report ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {summaryCards.map((card) => {
              const Icon = card.icon;
              return (
                <Card key={card.label} className={`border-l-4 ${card.color}`}>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-slate-500">{card.label}</p>
                        <p className="text-2xl font-bold text-slate-800 mt-1">{card.value}</p>
                      </div>
                      <div className={`p-3 rounded-lg ${card.iconBg}`}>
                        <Icon className="h-6 w-6" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {topProduct && (
            <Card className="border-l-4 border-l-amber-500">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Package className="h-4 w-4 text-amber-500" />
                  Top Selling Product
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <p className="text-xs text-slate-500">Product</p>
                    <p className="font-medium text-lg">{topProduct.name || topProduct.product_name}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Quantity Sold</p>
                    <p className="font-medium text-lg">{topProduct.quantity || topProduct.qty || 0}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Revenue</p>
                    <p className="font-medium text-lg">{formatCurrency(topProduct.revenue || topProduct.total || 0)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Bills in Range</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {(!report.bills || report.bills.length === 0) ? (
                <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                  <FileText className="h-12 w-12 mb-3" />
                  <p className="text-base font-medium">No bills in this date range</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Bill#</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Total</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(report.bills || []).map((bill) => (
                      <TableRow key={bill._id || bill.id}>
                        <TableCell className="font-mono text-xs font-medium">
                          {bill.bill_number || (bill._id || bill.id).toString().slice(-6).toUpperCase()}
                        </TableCell>
                        <TableCell>{bill.customer_name || bill.customer?.name || 'Walk-in'}</TableCell>
                        <TableCell className="whitespace-nowrap">{formatDate(bill.date || bill.createdAt)}</TableCell>
                        <TableCell className="font-semibold">{formatCurrency(bill.grand_total || 0)}</TableCell>
                        <TableCell>
                          <Badge variant={getPaymentStatusVariant(bill.payment_status)}>
                            {bill.payment_status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}
