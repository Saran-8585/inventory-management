import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../hooks/useAuth';
import api from '../utils/axios';
import { toast } from 'sonner';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Badge } from '../components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '../components/ui/select';
import { formatCurrency } from '../lib/utils';
import { Package, Search, ArrowDown, ArrowUp, RotateCcw } from 'lucide-react';

const REASONS = ['Purchase', 'Return', 'Damage', 'Correction', 'Sale'];

const emptyForm = {
  product_id: '',
  type: 'IN',
  quantity: '',
  reason: '',
  notes: '',
};

export default function StockAdjustPage() {
  const { user } = useAuth();
  const [form, setForm] = useState(emptyForm);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [saving, setSaving] = useState(false);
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
    setForm((prev) => ({ ...prev, product_id: product._id || product.id }));
    setSearchQuery(`${product.name} (${product.sku})`);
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

  const resetForm = () => {
    setForm(emptyForm);
    setSelectedProduct(null);
    setSearchQuery('');
    setSearchResults([]);
  };

  const handleSubmit = async () => {
    if (!form.product_id) {
      toast.error('Please select a product');
      return;
    }
    if (!form.quantity || Number(form.quantity) <= 0) {
      toast.error('Quantity must be greater than 0');
      return;
    }
    if (!form.reason) {
      toast.error('Please select a reason');
      return;
    }
    setSaving(true);
    try {
      await api.post('/stock/adjust', {
        product_id: form.product_id,
        type: form.type,
        quantity: Number(form.quantity),
        reason: form.reason,
        notes: form.notes,
      });
      toast.success('Stock adjusted successfully');
      // refresh product's current stock
      try {
        const res = await api.get(`/products/${form.product_id}`);
        const updated = res.data.product || res.data.data || res.data;
        setSelectedProduct(updated);
      } catch {
        // silent
      }
      setForm((prev) => ({ ...prev, quantity: '', reason: '', notes: '' }));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to adjust stock');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-800">Stock Adjustment</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Select Product</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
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
                        onClick={() => selectProduct(p)}
                        className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center justify-between border-b last:border-b-0"
                      >
                        <div>
                          <p className="text-sm font-medium">{p.name}</p>
                          <p className="text-xs text-slate-500">SKU: {p.sku}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-semibold">{formatCurrency(p.selling_price)}</p>
                          <p className="text-xs text-slate-500">Stock: {p.current_stock}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {selectedProduct && (
                <div className="bg-slate-50 rounded-lg p-4 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-lg">{selectedProduct.name}</p>
                    <p className="text-sm text-slate-500">SKU: {selectedProduct.sku}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-slate-500">Current Stock</p>
                    <p className="text-2xl font-bold">{selectedProduct.current_stock}</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Adjustment Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-slate-700">Type</label>
                  <div className="flex gap-3 mt-1">
                    <Button
                      type="button"
                      variant={form.type === 'IN' ? 'success' : 'outline'}
                      className="flex-1 gap-2"
                      onClick={() => setForm((prev) => ({ ...prev, type: 'IN' }))}
                    >
                      <ArrowDown className="h-4 w-4" />
                      Stock In
                    </Button>
                    <Button
                      type="button"
                      variant={form.type === 'OUT' ? 'destructive' : 'outline'}
                      className="flex-1 gap-2"
                      onClick={() => setForm((prev) => ({ ...prev, type: 'OUT' }))}
                    >
                      <ArrowUp className="h-4 w-4" />
                      Stock Out
                    </Button>
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-slate-700">Quantity</label>
                  <Input
                    type="number"
                    min="1"
                    value={form.quantity}
                    onChange={(e) => setForm((prev) => ({ ...prev, quantity: e.target.value }))}
                    placeholder="Enter quantity"
                  />
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-slate-700">Reason</label>
                <Select value={form.reason} onValueChange={(v) => setForm((prev) => ({ ...prev, reason: v }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select reason" />
                  </SelectTrigger>
                  <SelectContent>
                    {REASONS.map((r) => (
                      <SelectItem key={r} value={r}>{r}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium text-slate-700">Notes</label>
                <textarea
                  className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  value={form.notes}
                  onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
                  placeholder="Additional notes (optional)"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <Button onClick={handleSubmit} disabled={saving || !form.product_id} className="gap-2">
                  {saving ? 'Processing...' : 'Submit Adjustment'}
                </Button>
                <Button variant="outline" onClick={resetForm} className="gap-2">
                  <RotateCcw className="h-4 w-4" />
                  Reset
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <div>
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {selectedProduct ? (
                <>
                  <div className="text-center py-6">
                    <Package className="h-12 w-12 mx-auto text-slate-300 mb-2" />
                    <p className="text-sm text-slate-500">{selectedProduct.name}</p>
                    <p className="text-3xl font-bold mt-2">{selectedProduct.current_stock}</p>
                    <p className="text-xs text-slate-400">current stock</p>
                  </div>
                  <div className="border-t pt-4 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-500">SKU</span>
                      <span className="font-mono">{selectedProduct.sku}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Price</span>
                      <span>{formatCurrency(selectedProduct.selling_price)}</span>
                    </div>
                    {form.type && form.quantity && (
                      <div className="flex justify-between font-medium">
                        <span>After adjustment</span>
                        <span className={form.type === 'IN' ? 'text-green-600' : 'text-red-600'}>
                          {form.type === 'IN'
                            ? Number(selectedProduct.current_stock) + Number(form.quantity)
                            : Number(selectedProduct.current_stock) - Number(form.quantity)}
                        </span>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="text-center py-12 text-slate-400">
                  <Package className="h-16 w-16 mx-auto mb-4" />
                  <p className="text-sm">Select a product to begin</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
