'use client';

import * as React from 'react';
import {
  Search, Plus, Minus, ShoppingCart, Trash2, ArrowRight,
  CheckCircle2, XCircle, Loader2, X, ChevronDown, Package,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { formatCurrency } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';

/* ─── Types ───────────────────────────────────────────────────────────── */
interface StudentResult {
  id: number;
  student_id: string;
  first_name: string;
  last_name: string;
  class_name: string;
  balance: number;
}

interface ItemResult {
  id: number;
  name: string;
  price: number;
  stock_quantity: number;
}

/** A single item in the current student's cart (before being sent to queue) */
interface CartItem {
  id: string;          // unique key
  item_id: number;
  item_name: string;
  qty: number;
  unit_price: number;
  total: number;
}

interface QueueEntry {
  id: string;
  student_id: number;
  student_name: string;
  items: CartItem[];
  total: number;
}

interface OrderResult {
  student_id: number;
  item_id: number;
  qty: number;
  status: 'success' | 'failed';
  order_id?: number;
  reason?: string;
}

/* ─── Constants ───────────────────────────────────────────────────────── */
const CLASSES = ['JSS1', 'JSS2', 'JSS3', 'SS1', 'SS2', 'SS3'] as const;
const CLASS_LABELS: Record<string, string> = {
  JSS1: 'JSS 1', JSS2: 'JSS 2', JSS3: 'JSS 3',
  SS1: 'SS 1', SS2: 'SS 2', SS3: 'SS 3',
};

/* ═══════════════════════════════════════════════════════════════════════ */
export default function RapidOrderPage() {
  /* ── Form state ─────────────────────────────────────────────────────── */
  const [activeClass, setActiveClass] = React.useState<string>('JSS1');
  const [studentQuery, setStudentQuery] = React.useState('');
  const [studentResults, setStudentResults] = React.useState<StudentResult[]>([]);
  const [selectedStudent, setSelectedStudent] = React.useState<StudentResult | null>(null);
  const [showStudentDropdown, setShowStudentDropdown] = React.useState(false);
  const [studentLoading, setStudentLoading] = React.useState(false);

  const [items, setItems] = React.useState<ItemResult[]>([]);
  const [itemQuery, setItemQuery] = React.useState('');
  const [selectedItem, setSelectedItem] = React.useState<ItemResult | null>(null);
  const [showItemDropdown, setShowItemDropdown] = React.useState(false);

  const [qty, setQty] = React.useState(1);

  /* ── Cart state (items for current student, before queuing) ─────────── */
  const [cart, setCart] = React.useState<CartItem[]>([]);

  /* ── Queue state ────────────────────────────────────────────────────── */
  const [queue, setQueue] = React.useState<QueueEntry[]>([]);
  const [processing, setProcessing] = React.useState(false);
  const [results, setResults] = React.useState<OrderResult[] | null>(null);

  /* ── Refs ────────────────────────────────────────────────────────────── */
  const studentInputRef = React.useRef<HTMLInputElement>(null);
  const itemInputRef = React.useRef<HTMLInputElement>(null);
  const qtyInputRef = React.useRef<HTMLInputElement>(null);
  const studentDropdownRef = React.useRef<HTMLDivElement>(null);
  const itemDropdownRef = React.useRef<HTMLDivElement>(null);

  /* ── Computed ────────────────────────────────────────────────────────── */
  const currentLineTotal = selectedItem ? qty * selectedItem.price : 0;
  const cartTotal = cart.reduce((sum, c) => sum + c.total, 0);
  const queueTotal = queue.reduce((sum, e) => sum + e.total, 0);
  const canAddToCart = selectedStudent && selectedItem && qty >= 1;
  const canSendToQueue = selectedStudent && cart.length > 0;

  /* ── Fetch items on mount ───────────────────────────────────────────── */
  React.useEffect(() => {
    fetch('/api/items?status=active')
      .then(r => r.json())
      .then(res => { if (res.data) setItems(res.data); })
      .catch(() => {});
  }, []);

  /* ── Student search ─────────────────────────────────────────────────── */
  React.useEffect(() => {
    if (selectedStudent) return;
    if (!studentQuery.trim()) { setStudentResults([]); return; }

    setStudentLoading(true);
    const controller = new AbortController();

    fetch(`/api/students/search?class=${activeClass}&q=${encodeURIComponent(studentQuery)}`, {
      signal: controller.signal,
    })
      .then(r => r.json())
      .then(res => {
        if (res.data) setStudentResults(res.data);
        setStudentLoading(false);
      })
      .catch(() => setStudentLoading(false));

    return () => controller.abort();
  }, [studentQuery, activeClass, selectedStudent]);

  /* ── Close dropdowns on outside click ───────────────────────────────── */
  React.useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (studentDropdownRef.current && !studentDropdownRef.current.contains(e.target as Node)) {
        setShowStudentDropdown(false);
      }
      if (itemDropdownRef.current && !itemDropdownRef.current.contains(e.target as Node)) {
        setShowItemDropdown(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  /* ── Filtered items (client-side) ───────────────────────────────────── */
  const filteredItems = React.useMemo(() => {
    if (!itemQuery.trim()) return items;
    const q = itemQuery.toLowerCase();
    return items.filter(i => i.name.toLowerCase().includes(q));
  }, [items, itemQuery]);

  /* ── Handlers ───────────────────────────────────────────────────────── */
  function handleSelectStudent(s: StudentResult) {
    setSelectedStudent(s);
    setStudentQuery('');
    setStudentResults([]);
    setShowStudentDropdown(false);
    setTimeout(() => itemInputRef.current?.focus(), 0);
  }

  function handleClearStudent() {
    setSelectedStudent(null);
    setStudentQuery('');
    setCart([]); // Clear cart when switching student
    setTimeout(() => studentInputRef.current?.focus(), 0);
  }

  function handleSelectItem(item: ItemResult) {
    setSelectedItem(item);
    setItemQuery('');
    setShowItemDropdown(false);
    setTimeout(() => qtyInputRef.current?.focus(), 0);
  }

  function handleClearItem() {
    setSelectedItem(null);
    setItemQuery('');
    setTimeout(() => itemInputRef.current?.focus(), 0);
  }

  function handleClassChange(c: string) {
    setActiveClass(c);
    setSelectedStudent(null);
    setStudentQuery('');
    setCart([]); // Clear cart when switching class
    setTimeout(() => studentInputRef.current?.focus(), 0);
  }

  /** Add the selected item to the CART (not the queue) */
  function addToCart() {
    if (!canAddToCart) return;

    // Check if same item already exists in cart — if so, merge quantities
    const existingIdx = cart.findIndex(c => c.item_id === selectedItem!.id);
    if (existingIdx >= 0) {
      setCart(prev => prev.map((c, i) => {
        if (i !== existingIdx) return c;
        const newQty = c.qty + qty;
        return { ...c, qty: newQty, total: newQty * c.unit_price };
      }));
    } else {
      const entry: CartItem = {
        id: crypto.randomUUID(),
        item_id: selectedItem!.id,
        item_name: selectedItem!.name,
        qty,
        unit_price: selectedItem!.price,
        total: qty * selectedItem!.price,
      };
      setCart(prev => [...prev, entry]);
    }

    // Reset item selection but KEEP the student
    setSelectedItem(null);
    setItemQuery('');
    setQty(1);
    setTimeout(() => itemInputRef.current?.focus(), 0);
  }

  function removeFromCart(id: string) {
    setCart(prev => prev.filter(c => c.id !== id));
  }

  /** Send the entire cart to queue as one grouped entry */
  function sendCartToQueue() {
    if (!canSendToQueue) return;
    const entry: QueueEntry = {
      id: crypto.randomUUID(),
      student_id: selectedStudent!.id,
      student_name: `${selectedStudent!.first_name} ${selectedStudent!.last_name}`,
      items: [...cart],
      total: cartTotal,
    };
    setQueue(prev => [entry, ...prev]);
    // Clear cart but keep student selected for quick follow-up
    setCart([]);
    setSelectedItem(null);
    setItemQuery('');
    setQty(1);
    setResults(null);
    setTimeout(() => itemInputRef.current?.focus(), 0);
  }

  function removeFromQueue(id: string) {
    setQueue(prev => prev.filter(e => e.id !== id));
  }

  async function processQueue() {
    if (queue.length === 0 || processing) return;
    setProcessing(true);
    setResults(null);

    // Flatten queue entries into individual order lines for the API
    const payload = queue.flatMap(entry =>
      entry.items.map(item => ({
        student_id: entry.student_id,
        item_id: item.item_id,
        qty: item.qty,
        unit_price: item.unit_price,
      }))
    );

    try {
      const res = await fetch('/api/orders/process-queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (json.data?.results) {
        const orderResults: OrderResult[] = json.data.results;
        setResults(orderResults);

        // Remove successful orders from queue (by student_id match)
        const successStudents = new Set(
          orderResults
            .filter(r => r.status === 'success')
            .map(r => Number(r.student_id))
        );
        setQueue(prev =>
          prev.filter(e => !successStudents.has(Number(e.student_id)))
        );
      }
    } catch {
      // Network error — keep queue intact
    } finally {
      setProcessing(false);
    }
  }

  function handleQtyKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter') { e.preventDefault(); addToCart(); }
  }

  /* ═══════════════════════════════════════════════════════════════════ */
  return (
    <div className="max-w-[1600px] mx-auto h-[calc(100vh-8rem)] flex flex-col">
      {/* Header */}
      <div className="mb-6 flex-shrink-0">
        <h1 className="text-2xl font-bold text-white mb-1">Rapid Order Entry</h1>
        <p className="text-[#A0AEC0] text-sm">High-speed point of sale — add multiple items per student, then queue.</p>
      </div>

      <div className="flex-1 flex flex-col lg:flex-row gap-6 min-h-0">

        {/* ════════════════════════════════════════════════════════════ */}
        {/* LEFT PANEL: Quick Entry Form (60%)                          */}
        {/* ════════════════════════════════════════════════════════════ */}
        <div className="lg:w-[60%] flex flex-col bg-[#151A23] border border-[#2D3748] rounded-xl shadow-sm overflow-hidden min-h-0">
          <div className="p-6 border-b border-[#2D3748] bg-[#0E1217]">
            <h2 className="text-base font-semibold text-white">Order Entry</h2>
          </div>

          <div className="p-6 flex-1 overflow-y-auto space-y-7">

            {/* ── 1. Class Pills ─────────────────────────────────────── */}
            <div>
              <label className="block text-xs font-semibold text-[#A0AEC0] mb-3 uppercase tracking-wider">
                1. Filter by Class
              </label>
              <div className="flex flex-wrap gap-2">
                {CLASSES.map(c => (
                  <button
                    key={c}
                    onClick={() => handleClassChange(c)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-150 border ${
                      activeClass === c
                        ? 'bg-[#C0392B]/15 border-[#C0392B]/40 text-[#C0392B] ring-1 ring-[#C0392B]/20'
                        : 'bg-[#0E1217] border-[#2D3748] text-[#A0AEC0] hover:border-[#4A5568] hover:text-white'
                    }`}
                  >
                    {CLASS_LABELS[c]}
                  </button>
                ))}
              </div>
            </div>

            {/* ── 2. Student Autocomplete ────────────────────────────── */}
            <div>
              <label className="block text-xs font-semibold text-[#A0AEC0] mb-3 uppercase tracking-wider">
                2. Select Student
              </label>

              {selectedStudent ? (
                /* Locked-in student chip */
                <div className="flex items-center justify-between p-3.5 bg-[#1F2937] border border-[#C0392B]/30 rounded-lg animate-in">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#C0392B] to-orange-500 flex items-center justify-center text-white text-xs font-bold">
                      {selectedStudent.first_name[0]}{selectedStudent.last_name[0]}
                    </div>
                    <div>
                      <div className="text-white font-semibold text-sm">
                        {selectedStudent.first_name} {selectedStudent.last_name}
                        <span className="text-[#A0AEC0] font-normal ml-2 text-xs">#{selectedStudent.student_id}</span>
                      </div>
                      <div className="text-xs text-[#38A169] font-medium mt-0.5">
                        Balance: {formatCurrency(selectedStudent.balance)}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={handleClearStudent}
                    className="p-1.5 rounded-md text-[#A0AEC0] hover:text-red-400 hover:bg-red-500/10 transition-colors"
                    title="Change student"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                /* Search input + dropdown */
                <div className="relative" ref={studentDropdownRef}>
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#A0AEC0]" />
                  {studentLoading && (
                    <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A0AEC0] animate-spin" />
                  )}
                  <input
                    ref={studentInputRef}
                    type="text"
                    value={studentQuery}
                    onChange={e => { setStudentQuery(e.target.value); setShowStudentDropdown(true); }}
                    onFocus={() => setShowStudentDropdown(true)}
                    placeholder="Type student name or ID..."
                    autoFocus
                    className="w-full bg-[#0E1217] border border-[#2D3748] rounded-lg pl-10 pr-10 py-3 text-base text-white placeholder:text-[#555555] focus:outline-none focus:border-[#C0392B] focus:ring-1 focus:ring-[#C0392B]/30 transition-colors"
                  />

                  {/* Dropdown */}
                  {showStudentDropdown && studentQuery.trim() && (
                    <div className="absolute z-50 mt-1.5 w-full bg-[#151A23] border border-[#2D3748] rounded-lg shadow-xl shadow-black/40 max-h-64 overflow-y-auto">
                      {studentResults.length === 0 && !studentLoading ? (
                        <div className="px-4 py-6 text-center text-sm text-[#A0AEC0]">
                          No students found for &quot;{studentQuery}&quot;
                        </div>
                      ) : (
                        studentResults.map(s => (
                          <button
                            key={s.id}
                            onClick={() => handleSelectStudent(s)}
                            className="w-full flex items-center gap-3 px-4 py-3 hover:bg-[#1F2937] transition-colors text-left border-b border-[#2D3748] last:border-b-0"
                          >
                            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#C0392B] to-orange-500 flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                              {s.first_name[0]}{s.last_name[0]}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="text-white text-sm font-medium truncate">
                                {s.first_name} {s.last_name}
                              </div>
                              <div className="text-xs text-[#A0AEC0]">{s.class_name}</div>
                            </div>
                            <span className={`text-sm font-semibold shrink-0 ${s.balance > 0 ? 'text-[#38A169]' : 'text-red-400'}`}>
                              {formatCurrency(s.balance)}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* ── 3. Product (searchable dropdown) ───────────────────── */}
            <div>
              <label className="block text-xs font-semibold text-[#A0AEC0] mb-3 uppercase tracking-wider">
                3. Add Products
              </label>

              {selectedItem ? (
                <div className="flex items-center justify-between p-3.5 bg-[#1F2937] border border-[#2D3748] rounded-lg">
                  <div>
                    <div className="text-white font-semibold text-sm">{selectedItem.name}</div>
                    <div className="text-xs text-[#A0AEC0] mt-0.5">
                      {formatCurrency(selectedItem.price)} per unit · {selectedItem.stock_quantity} in stock
                    </div>
                  </div>
                  <button
                    onClick={handleClearItem}
                    className="p-1.5 rounded-md text-[#A0AEC0] hover:text-red-400 hover:bg-red-500/10 transition-colors"
                    title="Change item"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="relative" ref={itemDropdownRef}>
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A0AEC0]" />
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A0AEC0]" />
                  <input
                    ref={itemInputRef}
                    type="text"
                    value={itemQuery}
                    onChange={e => { setItemQuery(e.target.value); setShowItemDropdown(true); }}
                    onFocus={() => setShowItemDropdown(true)}
                    placeholder="Search products..."
                    className="w-full bg-[#0E1217] border border-[#2D3748] rounded-lg pl-10 pr-10 py-3 text-base text-white placeholder:text-[#555555] focus:outline-none focus:border-[#C0392B] focus:ring-1 focus:ring-[#C0392B]/30 transition-colors"
                  />

                  {showItemDropdown && (
                    <div className="absolute z-50 mt-1.5 w-full bg-[#151A23] border border-[#2D3748] rounded-lg shadow-xl shadow-black/40 max-h-64 overflow-y-auto">
                      {filteredItems.length === 0 ? (
                        <div className="px-4 py-6 text-center text-sm text-[#A0AEC0]">
                          No products found
                        </div>
                      ) : (
                        filteredItems.map(item => (
                          <button
                            key={item.id}
                            onClick={() => handleSelectItem(item)}
                            className="w-full flex items-center justify-between px-4 py-3 hover:bg-[#1F2937] transition-colors text-left border-b border-[#2D3748] last:border-b-0"
                          >
                            <div>
                              <div className="text-white text-sm font-medium">{item.name}</div>
                              <div className="text-xs text-[#A0AEC0]">{item.stock_quantity} in stock</div>
                            </div>
                            <span className="text-sm font-semibold text-[#38A169]">
                              {formatCurrency(item.price)}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* ── 4. Quantity + Add to Cart ────────────────────────────── */}
            <div>
              <label className="block text-xs font-semibold text-[#A0AEC0] mb-3 uppercase tracking-wider">
                4. Quantity
              </label>
              <div className="flex items-center gap-4">
                <div className="w-44 flex rounded-lg bg-[#0E1217] border border-[#2D3748] overflow-hidden h-12">
                  <button
                    onClick={() => setQty(Math.max(1, qty - 1))}
                    className="flex-1 flex items-center justify-center text-[#A0AEC0] hover:text-white hover:bg-[#1F2937] transition-colors active:scale-95"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    ref={qtyInputRef}
                    type="number"
                    min={1}
                    value={qty}
                    onChange={e => {
                      const v = parseInt(e.target.value);
                      if (!isNaN(v) && v >= 1) setQty(v);
                    }}
                    onKeyDown={handleQtyKeyDown}
                    className="w-16 text-center font-semibold text-white bg-transparent border-x border-[#2D3748] focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  <button
                    onClick={() => setQty(qty + 1)}
                    className="flex-1 flex items-center justify-center text-[#A0AEC0] hover:text-white hover:bg-[#1F2937] transition-colors active:scale-95"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                {selectedItem && (
                  <span className="text-sm text-[#A0AEC0]">
                    × {formatCurrency(selectedItem.price)} = <span className="text-white font-semibold">{formatCurrency(currentLineTotal)}</span>
                  </span>
                )}
                {/* ADD TO CART button inline */}
                <Button
                  onClick={addToCart}
                  disabled={!canAddToCart}
                  variant="outline"
                  className={`h-12 px-5 text-sm gap-2 transition-all duration-200 ml-auto ${
                    canAddToCart
                      ? 'border-[#38A169]/50 text-[#38A169] hover:bg-[#38A169] hover:text-white'
                      : 'border-[#2D3748] text-[#4A5568]'
                  }`}
                >
                  <Plus className="w-4 h-4" /> Add Item
                </Button>
              </div>
            </div>

            {/* ── 5. Current Cart (items for this student) ────────────── */}
            {cart.length > 0 && (
              <div className="rounded-xl border border-[#C0392B]/20 bg-[#C0392B]/5 overflow-hidden">
                <div className="px-4 py-3 bg-[#C0392B]/10 border-b border-[#C0392B]/20 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <Package className="w-4 h-4 text-[#C0392B]" />
                    Cart for {selectedStudent?.first_name} {selectedStudent?.last_name}
                  </h3>
                  <span className="text-xs text-[#A0AEC0]">{cart.length} item{cart.length !== 1 ? 's' : ''}</span>
                </div>
                <div className="divide-y divide-[#2D3748]/50">
                  {cart.map(item => (
                    <div key={item.id} className="flex items-center justify-between px-4 py-2.5 group">
                      <div className="flex items-center gap-3">
                        <span className="text-[#C0392B] font-bold text-xs w-8">{item.qty}×</span>
                        <span className="text-white text-sm">{item.item_name}</span>
                        <span className="text-[#A0AEC0] text-xs">@ {formatCurrency(item.unit_price)}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold text-[#38A169]">{formatCurrency(item.total)}</span>
                        <button
                          onClick={() => removeFromCart(item.id)}
                          className="p-1 rounded text-[#4A5568] hover:text-red-400 hover:bg-red-500/10 opacity-0 group-hover:opacity-100 transition-all"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                {/* Cart Total + Send to Queue */}
                <div className="px-4 py-3 bg-[#0E1217] border-t border-[#2D3748] flex items-center justify-between">
                  <div>
                    <p className="text-xs text-[#A0AEC0] uppercase tracking-wider">Cart Total</p>
                    <p className="text-xl font-bold text-white">{formatCurrency(cartTotal)}</p>
                  </div>
                  <Button
                    onClick={sendCartToQueue}
                    disabled={!canSendToQueue}
                    variant="outline"
                    className={`h-12 px-6 text-sm gap-2 transition-all duration-200 ${
                      canSendToQueue
                        ? 'border-[#C0392B] text-[#C0392B] hover:bg-[#C0392B] hover:text-white shadow-lg shadow-[#C0392B]/10'
                        : 'border-[#2D3748] text-[#4A5568]'
                    }`}
                  >
                    <ShoppingCart className="w-4 h-4" /> Send to Queue
                  </Button>
                </div>
              </div>
            )}

          </div>
        </div>

        {/* ════════════════════════════════════════════════════════════ */}
        {/* RIGHT PANEL: Pending Orders Queue (40%)                     */}
        {/* ════════════════════════════════════════════════════════════ */}
        <div className="lg:w-[40%] flex flex-col bg-[#151A23] border border-[#2D3748] rounded-xl shadow-sm overflow-hidden min-h-0">
          <div className="p-5 border-b border-[#2D3748] bg-[#0E1217] flex items-center justify-between">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-[#A0AEC0]" /> Pending Queue
            </h2>
            <Badge variant={queue.length > 0 ? 'active' : 'default'}>
              {queue.length} {queue.length === 1 ? 'Order' : 'Orders'}
            </Badge>
          </div>

          {/* Queue Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
            {queue.length === 0 && !results ? (
              /* Empty state */
              <div className="flex flex-col items-center justify-center h-full text-center py-16">
                <div className="w-16 h-16 rounded-full bg-[#1F2937] flex items-center justify-center mb-4">
                  <ShoppingCart className="w-7 h-7 text-[#4A5568]" />
                </div>
                <p className="text-[#A0AEC0] font-medium mb-1">No orders queued yet</p>
                <p className="text-xs text-[#4A5568]">Add items to a student&apos;s cart, then send to queue</p>
              </div>
            ) : (
              <>
                {/* Processing Results Banner */}
                {results && (
                  <div className="space-y-2 mb-3">
                    {results.map((r, i) => (
                      <div
                        key={i}
                        className={`flex items-start gap-2.5 p-3 rounded-lg border text-sm ${
                          r.status === 'success'
                            ? 'bg-[#38A169]/5 border-[#38A169]/20 text-[#38A169]'
                            : 'bg-red-500/5 border-red-500/20 text-red-400'
                        }`}
                      >
                        {r.status === 'success' ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                        ) : (
                          <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        )}
                        <span className="leading-snug">
                          {r.status === 'success'
                            ? `Order #${r.order_id} processed successfully`
                            : r.reason ?? 'Order failed'}
                        </span>
                      </div>
                    ))}
                    <button
                      onClick={() => setResults(null)}
                      className="text-xs text-[#A0AEC0] hover:text-white transition-colors underline underline-offset-2"
                    >
                      Dismiss results
                    </button>
                  </div>
                )}

                {/* Queue items (grouped by student) */}
                {queue.map(entry => (
                  <div
                    key={entry.id}
                    className="bg-[#0E1217] border border-[#2D3748] rounded-lg overflow-hidden group hover:border-[#4A5568] transition-colors"
                  >
                    {/* Student header */}
                    <div className="px-3.5 py-2.5 flex items-center justify-between border-b border-[#2D3748]/50">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-[#C0392B] to-orange-500 flex items-center justify-center text-white text-[9px] font-bold shrink-0">
                          {entry.student_name.split(' ').map(n => n[0]).join('')}
                        </div>
                        <span className="text-white text-sm font-medium">{entry.student_name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-[#38A169]">
                          {formatCurrency(entry.total)}
                        </span>
                        <button
                          onClick={() => removeFromQueue(entry.id)}
                          className="p-1 rounded text-[#4A5568] hover:text-red-400 hover:bg-red-500/10 opacity-0 group-hover:opacity-100 transition-all"
                          title="Remove from queue"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {/* Items list */}
                    <div className="px-3.5 py-2 space-y-1">
                      {entry.items.map(item => (
                        <div key={item.id} className="flex items-center justify-between text-xs">
                          <span className="text-[#A0AEC0]">
                            <span className="text-[#C0392B] font-semibold">{item.qty}×</span> {item.item_name}
                          </span>
                          <span className="text-[#A0AEC0]">{formatCurrency(item.total)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>

          {/* Queue Footer */}
          <div className="p-5 border-t border-[#2D3748] bg-[#0E1217] space-y-4">
            {queue.length > 0 && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#A0AEC0]">
                  {queue.length} {queue.length === 1 ? 'student order' : 'student orders'} · {queue.reduce((sum, e) => sum + e.items.length, 0)} items
                </span>
                <span className="text-white font-bold text-lg">{formatCurrency(queueTotal)}</span>
              </div>
            )}
            <Button
              variant="primary"
              disabled={queue.length === 0 || processing}
              onClick={processQueue}
              className="w-full h-14 text-base font-bold shadow-lg shadow-red-500/20 gap-2 disabled:shadow-none"
            >
              {processing ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" /> Processing...
                </>
              ) : (
                <>
                  Process All Orders <ArrowRight className="w-5 h-5" />
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
