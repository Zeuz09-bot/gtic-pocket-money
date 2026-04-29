'use client';

import * as React from 'react';
import { Package, Filter, Download, Plus, Edit2, Trash2, AlertTriangle, Wallet, Loader2, Save, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table';
import { SlideOver } from '@/components/ui/SlideOver';
import { ItemForm } from '@/components/forms/ItemForm';
import { formatCurrency } from '@/lib/utils';

interface Item {
  id: number;
  name: string;
  price: number;
  stock_quantity: number;
  status: string;
}

export default function InventoryPage() {
  const [isPanelOpen, setIsPanelOpen] = React.useState(false);
  const [items, setItems] = React.useState<Item[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [editingItem, setEditingItem] = React.useState<Item | null>(null);
  const [editForm, setEditForm] = React.useState({ name: '', price: '', stock_quantity: '' });
  const [editLoading, setEditLoading] = React.useState(false);

  const fetchItems = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/items?status=active');
      const json = await res.json();
      if (json.data) setItems(json.data);
    } catch {
      // error
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  // Client-side search filter
  const filteredItems = React.useMemo(() => {
    if (!searchQuery.trim()) return items;
    const q = searchQuery.toLowerCase();
    return items.filter(i => i.name.toLowerCase().includes(q));
  }, [items, searchQuery]);

  // Computed stats
  const totalProducts = items.length;
  const lowStockCount = items.filter(i => i.stock_quantity > 0 && i.stock_quantity < 10).length;
  const outOfStockCount = items.filter(i => i.stock_quantity === 0).length;
  const inventoryValue = items.reduce((sum, i) => sum + i.price * i.stock_quantity, 0);

  // Delete (soft-delete by setting status to inactive)
  const handleDelete = async (item: Item) => {
    if (!confirm(`Remove "${item.name}" from inventory? This sets it to inactive.`)) return;
    try {
      const res = await fetch(`/api/items/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'inactive' }),
      });
      if (res.ok) fetchItems();
    } catch { /* error */ }
  };

  // Edit inline
  const startEdit = (item: Item) => {
    setEditingItem(item);
    setEditForm({
      name: item.name,
      price: String(item.price),
      stock_quantity: String(item.stock_quantity),
    });
  };

  const saveEdit = async () => {
    if (!editingItem) return;
    setEditLoading(true);
    try {
      const res = await fetch(`/api/items/${editingItem.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editForm.name,
          price: parseFloat(editForm.price),
          stock_quantity: parseInt(editForm.stock_quantity),
        }),
      });
      if (res.ok) {
        setEditingItem(null);
        fetchItems();
      }
    } catch { /* error */ } finally {
      setEditLoading(false);
    }
  };

  const getStockStatus = (stock: number) => {
    if (stock === 0) return { label: 'Out of Stock', variant: 'out_of_stock' as const };
    if (stock < 10) return { label: 'Low Stock', variant: 'low_stock' as const };
    return { label: 'Active', variant: 'active' as const };
  };

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white mb-1">Products &amp; Stock</h1>
        <p className="text-[#A0AEC0] text-sm">Manage inventory, product pricing, and availability status.</p>
      </div>

      {/* Overview Metric Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-5 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-[#1F2937] text-blue-400 rounded-lg">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-xs font-semibold text-[#A0AEC0]">Total Products</h3>
            <div className="font-bold text-xl text-white mt-1">{totalProducts}</div>
          </div>
        </div>
        <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-5 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-red-500/10 text-red-500 rounded-lg">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-xs font-semibold text-[#A0AEC0]">Low / Out of Stock</h3>
            <div className="font-bold text-xl text-white mt-1">
              {lowStockCount + outOfStockCount}
              {(lowStockCount + outOfStockCount) > 0 && (
                <span className="text-sm font-medium text-red-500 ml-2">Action required</span>
              )}
            </div>
          </div>
        </div>
        <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-5 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-[#1F2937] text-green-400 rounded-lg">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-xs font-semibold text-[#A0AEC0]">Inventory Value</h3>
            <div className="font-bold text-xl text-white mt-1">{formatCurrency(inventoryValue)}</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div className="xl:col-span-2 space-y-6">
          {/* Main Table Card */}
          <div className="bg-[#151A23] border border-[#2D3748] rounded-xl shadow-sm overflow-hidden flex flex-col">

            {/* Filter Bar Inside Card */}
            <div className="p-4 border-b border-[#2D3748] flex flex-col sm:flex-row gap-4 justify-between items-center">
              <input
                type="text"
                placeholder="Search products..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full sm:w-64 bg-[#0E1217] border border-[#2D3748] rounded-lg px-3 py-2 text-sm text-white placeholder:text-[#555555] focus:outline-none focus:border-[#C0392B]"
              />
              <div className="flex gap-3 w-full sm:w-auto">
                <Button variant="outline" className="flex-1 sm:flex-none gap-2" size="sm">
                  <Filter className="w-4 h-4" /> Filter
                </Button>
                <Button variant="outline" className="flex-1 sm:flex-none gap-2" size="sm">
                  <Download className="w-4 h-4" /> Export
                </Button>
              </div>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="w-6 h-6 text-[#C0392B] animate-spin" />
                <span className="ml-3 text-[#A0AEC0]">Loading products...</span>
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <p className="text-[#A0AEC0] font-medium mb-1">No products found</p>
                <p className="text-xs text-[#555555]">Add a product using the form on the right.</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product Name</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead>Stock Level</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredItems.map((item) => {
                    const stockStatus = getStockStatus(item.stock_quantity);
                    const isEditing = editingItem?.id === item.id;

                    return (
                      <TableRow key={item.id}>
                        <TableCell>
                          {isEditing ? (
                            <input
                              className="bg-[#0E1217] border border-[#2D3748] rounded px-2 py-1 text-sm text-white w-full"
                              value={editForm.name}
                              onChange={(e) => setEditForm(f => ({ ...f, name: e.target.value }))}
                            />
                          ) : (
                            <div className="font-bold text-white">{item.name}</div>
                          )}
                        </TableCell>
                        <TableCell>
                          {isEditing ? (
                            <input
                              className="bg-[#0E1217] border border-[#2D3748] rounded px-2 py-1 text-sm text-white w-20"
                              type="number"
                              value={editForm.price}
                              onChange={(e) => setEditForm(f => ({ ...f, price: e.target.value }))}
                            />
                          ) : (
                            <span className="font-bold text-white tracking-wide">{formatCurrency(item.price)}</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {isEditing ? (
                            <input
                              className="bg-[#0E1217] border border-[#2D3748] rounded px-2 py-1 text-sm text-white w-16"
                              type="number"
                              value={editForm.stock_quantity}
                              onChange={(e) => setEditForm(f => ({ ...f, stock_quantity: e.target.value }))}
                            />
                          ) : (
                            <span className={item.stock_quantity === 0 ? 'text-red-500 font-bold' : item.stock_quantity < 10 ? 'text-yellow-500 font-bold' : 'text-[#A0AEC0]'}>
                              {item.stock_quantity} <span className="font-normal text-xs text-[#555555]">units</span>
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={stockStatus.variant as any}>
                            {stockStatus.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {isEditing ? (
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={saveEdit}
                                disabled={editLoading}
                                className="p-1.5 rounded-md hover:bg-[#38A169]/20 text-[#38A169] border border-[#38A169]/20 transition-colors"
                              >
                                <Save className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setEditingItem(null)}
                                className="p-1.5 rounded-md hover:bg-[#1F2937] text-[#A0AEC0] border border-[#2D3748] transition-colors"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => startEdit(item)}
                                className="p-1.5 rounded-md hover:bg-[#1F2937] text-[#A0AEC0] border border-[#2D3748] transition-colors"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDelete(item)}
                                className="p-1.5 rounded-md hover:bg-red-500/20 text-red-500 border border-red-500/20 transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </div>
        </div>

        {/* Right Side Constant Form */}
        <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-6 shadow-sm hidden xl:block sticky top-28">
           <h2 className="text-sm font-semibold text-white mb-6 flex items-center gap-2">
            <Plus className="w-4 h-4" /> Add New Product
           </h2>
           <ItemForm onClose={() => {}} onSuccess={fetchItems} />
        </div>

        {/* Mobile Button Fallback */}
        <div className="xl:hidden">
           <Button variant="primary" className="w-full gap-2 py-6" onClick={() => setIsPanelOpen(true)}>
            <Plus className="w-5 h-5" /> Add New Product
          </Button>
        </div>
      </div>

      <SlideOver
        isOpen={isPanelOpen}
        onClose={() => setIsPanelOpen(false)}
        title="Add New Product"
      >
        <ItemForm onClose={() => setIsPanelOpen(false)} onSuccess={fetchItems} />
      </SlideOver>
    </div>
  );
}
