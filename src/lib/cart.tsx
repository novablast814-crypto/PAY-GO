import React, { createContext, useContext, useEffect, useState } from 'react';

export interface CartItem {
  id: string;
  productName: string;
  targetNumber: string;
  amount: number;
  quantity: number;
  selected?: boolean;
  notes?: string;
}

interface CartContextValue {
  items: CartItem[];
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  addItem: (item: Omit<CartItem, 'id' | 'quantity' | 'selected'>) => void;
  updateQuantity: (id: string, delta: number) => void;
  toggleSelect: (id: string) => void;
  toggleSelectAll: (checked: boolean) => void;
  removeItem: (id: string) => void;
  removeSelected: () => void;
  clearCart: () => void;
  selectedItems: CartItem[];
  totalAmount: number;
}

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = 'paygo_yellow_cart';

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore storage quota errors
    }
  }, [items]);

  const addItem = (item: Omit<CartItem, 'id' | 'quantity' | 'selected'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setItems((prev) => [...prev, { ...item, id, quantity: 1, selected: true }]);
    setIsOpen(true);
  };

  const updateQuantity = (id: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((i) => (i.id === id ? { ...i, quantity: (i.quantity || 1) + delta } : i))
        .filter((i) => i.quantity > 0)
    );
  };

  const toggleSelect = (id: string) => {
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, selected: i.selected === false } : i))
    );
  };

  const toggleSelectAll = (checked: boolean) => {
    setItems((prev) => prev.map((i) => ({ ...i, selected: checked })));
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const removeSelected = () => {
    setItems((prev) => prev.filter((i) => i.selected === false));
  };

  const clearCart = () => setItems([]);

  const selectedItems = items.filter((i) => i.selected !== false);
  const totalAmount = selectedItems.reduce((sum, i) => sum + i.amount * (i.quantity || 1), 0);

  return (
    <CartContext.Provider
      value={{
        items,
        isOpen,
        setIsOpen,
        addItem,
        updateQuantity,
        toggleSelect,
        toggleSelectAll,
        removeItem,
        removeSelected,
        clearCart,
        selectedItems,
        totalAmount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}

export async function submitCartOrdersToSupabase(
  items: CartItem[],
  customerName: string,
  customerPhone: string
): Promise<string[]> {
  const supabaseUrl = (import.meta as unknown as { env?: Record<string, string> }).env
    ?.VITE_SUPABASE_URL;
  const supabaseAnonKey = (import.meta as unknown as { env?: Record<string, string> }).env
    ?.VITE_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY belum diatur di Railway');
  }

  const createdCodes: string[] = [];
  const payload = items.map((item, idx) => {
    const code = `PG-${Date.now().toString().slice(-6)}${idx + 1}`;
    createdCodes.push(code);
    return {
      order_code: code,
      customer_name: customerName.trim() || 'Guest',
      customer_phone: customerPhone.trim() || '',
      product_name:
        (item.quantity || 1) > 1 ? `${item.productName} (x${item.quantity})` : item.productName,
      target_number: item.targetNumber,
      amount: item.amount * (item.quantity || 1),
      status: 'MENUNGGU_KONFIRMASI',
      notes: item.notes || null,
    };
  });

  const res = await fetch(`${supabaseUrl}/rest/v1/orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${supabaseAnonKey}`,
      Prefer: 'return=minimal',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gagal mengirim pesanan ke Supabase: ${errText}`);
  }

  return createdCodes;
}
