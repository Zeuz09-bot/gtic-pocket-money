'use client';

import * as React from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ImageIcon } from 'lucide-react';

interface ItemFormProps {
  onClose: () => void;
  onSuccess?: () => void;
}

export function ItemForm({ onClose, onSuccess }: ItemFormProps) {
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [name, setName] = React.useState('');
  const [price, setPrice] = React.useState('');
  const [stockQuantity, setStockQuantity] = React.useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          price: parseFloat(price),
          stock_quantity: parseInt(stockQuantity),
        }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to create product');

      // Reset form
      setName('');
      setPrice('');
      setStockQuantity('');
      onSuccess?.();
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 flex flex-col h-full">
      <div className="flex-1 space-y-6">

        {/* Image Upload Area (cosmetic) */}
        <div className="border border-dashed border-[#4A5568] rounded-xl p-8 flex flex-col items-center justify-center text-center bg-[#0E1217] hover:bg-[#151A23] transition-colors cursor-pointer">
          <div className="w-12 h-12 rounded-full bg-[#1F2937] flex items-center justify-center mb-3">
            <ImageIcon className="w-6 h-6 text-[#A0AEC0]" />
          </div>
          <h4 className="text-sm font-semibold text-white">Upload Product Image</h4>
          <p className="text-xs text-[#555555] mt-1">PNG, JPG up to 2MB</p>
        </div>

        {error && (
          <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-sm text-red-500 font-medium">
            {error}
          </div>
        )}

        <div className="space-y-4">
          <Input
            label="Product Name"
            placeholder="e.g. Meat Pie"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Price (₦)"
              placeholder="0.00"
              type="number"
              step="50"
              min="0"
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
            <Input
              label="Initial Stock"
              placeholder="0"
              type="number"
              required
              value={stockQuantity}
              onChange={(e) => setStockQuantity(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="pt-6 border-t border-[#2D3748] flex gap-3 mt-auto pb-4">
        <Button
          type="submit"
          variant="primary"
          className="w-full font-semibold"
          disabled={loading}
        >
          {loading ? 'Processing...' : 'Save Product'}
        </Button>
      </div>
    </form>
  );
}
