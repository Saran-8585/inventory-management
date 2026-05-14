import { useState, useEffect, useCallback, useRef } from 'react';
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
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '../components/ui/select';
import { formatDateTime } from '../lib/utils';
import { Search, History, Filter, X } from 'lucide-react';

const REASONS = ['All', 'Sale', 'Purchase', 'Return', 'Damage', 'Correction'];

export default function StockHistoryPage() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [reason, setReason] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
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

  const selectProduct = (product) => {
    setSelectedProduct(product);
    setSearchQuery(`${product.name} (${product.sku})`);
    setShowDropdown(false);
    setPage(1);
  };

  const clearProductFilter = () => {
    setSelectedProduct(null);
    setSearchQuery('');
    setSearchResults([]);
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

  useEffect(() => {
    setPage(1);
  }, [reason, from, to, selectedProduct]);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page };
      if (selectedProduct) params.product_id = selectedProduct._id || selectedProduct.id;
      if (reason && reason !== 'All') params.reason = reason;
      if (from) params.from = from;
      if (to) params.to = to;
      const res = await api.get('/stock/history', { params });
      const data = res.data;
      setHistory(data.history || data.data || data);
      setTotalPages(data.totalPages || data.pages || 1);
      setTotal(data.total || 0);
    } catch (err) {
      toast.error('Failed to fetch stock history');
    } finally {
      setLoading(false);
    }
  }, [page, reason, from, to, selectedProduct]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-800">Stock History</h1>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]" ref={searchRef}>
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search product..."
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                onFocus={() => searchQuery && setShowDropdown(true)}
                className="pl-9"
              />
              {selectedProduct && (
                <button
                  onClick={clearProductFilter}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              {showDropdown && searchResults.length > 0 && (
                <div className="absolute z-10 mt-1 w-full bg-white border rounded-md shadow-lg max-h-60 overflow-auto">
                  {searchResults.map((p) => (
                    <button
                      key={p._id || p.id}
                      type="button"
                      onClick={() => selectProduct(p)}
                      className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center justify-between border-b last:border-b-0"
                    >
                      <div>
                        <p className="text-sm font-medium">{p.name}</p>
                        <p className="text-xs text-slate-500">SKU: {p.sku}</p>
                      </div>
                      <p className="text-xs text-slate-400">Stock: {p.current_stock}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="w-36">
              <Select value={reason} onValueChange={setReason}>
                <SelectTrigger>
                  <div className="flex items-center gap-2">
                    <Filter className="h-4 w-4 text-slate-400" />
                    <SelectValue placeholder="Reason" />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  {REASONS.map((r) => (
                    <SelectItem key={r} value={r}>{r}</SelectItem>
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
            {(searchQuery || reason || from || to) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => { setSearchQuery(''); setSelectedProduct(null); setReason(''); setFrom(''); setTo(''); }}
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
          ) : history.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400">
              <History className="h-16 w-16 mb-4" />
              <p className="text-lg font-medium">No history found</p>
              <p className="text-sm">Try adjusting your filters</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date / Time</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Quantity</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Notes</TableHead>
                  <TableHead>Adjusted By</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((entry) => (
                  <TableRow key={entry._id || entry.id}>
                    <TableCell className="whitespace-nowrap">{formatDateTime(entry.createdAt)}</TableCell>
                    <TableCell className="font-medium">{entry.product?.name || entry.product_name || '-'}</TableCell>
                    <TableCell>
                      <Badge variant={entry.type === 'IN' ? 'success' : entry.type === 'OUT' ? 'destructive' : 'default'}>
                        {entry.type}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-semibold">{entry.quantity}</TableCell>
                    <TableCell className="capitalize">{entry.reason}</TableCell>
                    <TableCell className="max-w-[200px] truncate text-slate-500">{entry.notes || '-'}</TableCell>
                    <TableCell>{entry.adjusted_by?.name || entry.adjusted_by || '-'}</TableCell>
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
    </div>
  );
}
