import { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import api from '../utils/axios';
import { toast } from 'sonner';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Skeleton } from '../components/ui/skeleton';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '../components/ui/table';
import { getStockStatus } from '../lib/utils';
import { Download, Package, AlertTriangle, Box } from 'lucide-react';

export default function StockReportPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState([]);

  useEffect(() => {
    const fetchReport = async () => {
      setLoading(true);
      try {
        const res = await api.get('/reports/stock');
        const data = res.data;
        setProducts(data.products || data.data || data);
      } catch (err) {
        toast.error('Failed to fetch stock report');
      } finally {
        setLoading(false);
      }
    };
    fetchReport();
  }, []);

  const handleExport = () => {
    const token = localStorage.getItem('token');
    window.open(`/api/reports/export/stock?token=${token}`, '_blank');
  };

  const getStatusBadge = (stock, reorder) => {
    const status = getStockStatus(stock, reorder);
    const variantMap = { success: 'success', warning: 'warning', destructive: 'destructive' };
    return <Badge variant={variantMap[status.variant]}>{status.label}</Badge>;
  };

  const getRowClass = (stock, reorder) => {
    if (stock === 0) return 'bg-red-50 border-l-4 border-l-red-500';
    if (stock <= reorder) return 'bg-amber-50 border-l-4 border-l-amber-500';
    return '';
  };

  const lowStockCount = products.filter(
    (p) => p.current_stock > 0 && p.current_stock <= (p.reorder_level || 0)
  ).length;
  const outOfStockCount = products.filter((p) => (p.current_stock || 0) === 0).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-800">Stock Report</h1>
        <Button onClick={handleExport} variant="outline" className="gap-2">
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-l-4 border-l-green-500">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">In Stock</p>
                <p className="text-2xl font-bold text-slate-800 mt-1">
                  {products.length - lowStockCount - outOfStockCount}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-green-100 text-green-600">
                <Package className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-amber-500">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">Low Stock</p>
                <p className="text-2xl font-bold text-slate-800 mt-1">{lowStockCount}</p>
              </div>
              <div className="p-3 rounded-lg bg-amber-100 text-amber-600">
                <AlertTriangle className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-red-500">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">Out of Stock</p>
                <p className="text-2xl font-bold text-slate-800 mt-1">{outOfStockCount}</p>
              </div>
              <div className="p-3 rounded-lg bg-red-100 text-red-600">
                <Box className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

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
              <p className="text-lg font-medium">No products found</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product Name</TableHead>
                  <TableHead>SKU</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Current Stock</TableHead>
                  <TableHead>Reorder Level</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((product) => {
                  const stock = product.current_stock || 0;
                  const reorder = product.reorder_level || 0;
                  return (
                    <TableRow
                      key={product._id || product.id}
                      className={getRowClass(stock, reorder)}
                    >
                      <TableCell className="font-medium">{product.name}</TableCell>
                      <TableCell className="font-mono text-xs">{product.sku}</TableCell>
                      <TableCell>{product.category?.name || product.category}</TableCell>
                      <TableCell>
                        <span className={`font-semibold ${stock === 0 ? 'text-red-600' : stock <= reorder ? 'text-amber-600' : ''}`}>
                          {stock}
                        </span>
                      </TableCell>
                      <TableCell>{reorder}</TableCell>
                      <TableCell>{getStatusBadge(stock, reorder)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
