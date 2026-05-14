import { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import api from '../utils/axios';
import { toast } from 'sonner';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Skeleton } from '../components/ui/skeleton';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '../components/ui/table';
import { formatCurrency } from '../lib/utils';
import { Download, Search, Package, DollarSign } from 'lucide-react';

const today = () => new Date().toISOString().split('T')[0];
const thirtyDaysAgo = () => {
  const d = new Date();
  d.setDate(d.getDate() - 30);
  return d.toISOString().split('T')[0];
};

export default function ProductSalesReportPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [from, setFrom] = useState(thirtyDaysAgo());
  const [to, setTo] = useState(today());
  const [products, setProducts] = useState([]);
  const [summary, setSummary] = useState(null);

  const fetchReport = async () => {
    if (!from || !to) {
      toast.error('Please select both from and to dates');
      return;
    }
    setLoading(true);
    try {
      const res = await api.get('/reports/product-sales', { params: { from, to } });
      const data = res.data;
      const items = data.products || data.data || data;
      setProducts(Array.isArray(items) ? items : []);
      setSummary({
        totalUnits: data.totalUnits ?? data.total_units ?? 0,
        totalRevenue: data.totalRevenue ?? data.total_revenue ?? 0,
      });
    } catch (err) {
      toast.error('Failed to fetch product sales report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, []);

  const handleExport = () => {
    const token = localStorage.getItem('token');
    window.open(`/api/reports/export/product-sales?from=${from}&to=${to}&token=${token}`, '_blank');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-800">Product Sales Report</h1>
        <Button onClick={handleExport} variant="outline" className="gap-2">
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
      </div>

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

      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="border-l-4 border-l-blue-500">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500">Total Units Sold</p>
                  <p className="text-2xl font-bold text-slate-800 mt-1">{summary.totalUnits}</p>
                </div>
                <div className="p-3 rounded-lg bg-blue-100 text-blue-600">
                  <Package className="h-6 w-6" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-l-4 border-l-green-500">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500">Total Revenue</p>
                  <p className="text-2xl font-bold text-slate-800 mt-1">{formatCurrency(summary.totalRevenue)}</p>
                </div>
                <div className="p-3 rounded-lg bg-green-100 text-green-600">
                  <DollarSign className="h-6 w-6" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-4 space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400">
              <Package className="h-16 w-16 mb-4" />
              <p className="text-lg font-medium">No product sales data</p>
              <p className="text-sm">Try adjusting your date range</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product Name</TableHead>
                  <TableHead>SKU</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Units Sold</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((product, idx) => (
                  <TableRow key={product._id || product.id || idx}>
                    <TableCell className="font-medium">{product.name || product.product_name}</TableCell>
                    <TableCell className="font-mono text-xs">{product.sku}</TableCell>
                    <TableCell>{product.category?.name || product.category}</TableCell>
                    <TableCell>{product.quantity || product.qty || 0}</TableCell>
                    <TableCell className="font-semibold text-right">{formatCurrency(product.revenue || product.total || 0)}</TableCell>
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
