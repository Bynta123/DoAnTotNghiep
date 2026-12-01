'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowDownToLine,
  CheckCircle2,
  History,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../../../context/auth-context';
import { fetchApi } from '../../../lib/api-client';
import { useToast } from '../../../components/ui/toast';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { LUXURY_EASE } from '../../../components/motion/PageTransition';

interface Ingredient {
  id: string;
  name: string;
  unit: string;
  stockQty?: number;
  stockQuantity?: number;
  lowStockThreshold?: number;
  minimumStock?: number;
  costPerUnit?: number;
  isActive?: boolean;
}

interface StockMovement {
  id: string;
  ingredientId: string;
  ingredient?: { name: string; unit: string };
  type: string;
  qtyChange?: number;
  quantity?: number;
  note?: string | null;
  createdAt: string;
}

const MOVEMENT_TYPE_LABEL: Record<string, string> = {
  IMPORT: 'Nhập kho',
  CONSUME: 'Tiêu thụ',
  ORDER_DEDUCT: 'Xuất đơn',
  ADJUST: 'Điều chỉnh',
  WASTE: 'Hao hụt',
};

const MOVEMENT_TYPE_STYLE: Record<string, string> = {
  IMPORT: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CONSUME: 'bg-amber-50 text-amber-800 border-amber-200',
  ORDER_DEDUCT: 'bg-amber-50 text-amber-800 border-amber-200',
  ADJUST: 'bg-sky-50 text-sky-700 border-sky-200',
  WASTE: 'bg-rose-50 text-rose-700 border-rose-200',
};

const UNITS = ['kg', 'g', 'lít', 'ml', 'quả', 'cái', 'bó', 'túi', 'hộp', 'chai'];

export default function AdminInventoryPage() {
  const { user, isLoading } = useAuth();
  const toast = useToast();

  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loadingIng, setLoadingIng] = useState(true);
  const [loadingMov, setLoadingMov] = useState(false);
  const [activeTab, setActiveTab] = useState<'ingredients' | 'movements' | 'low'>('ingredients');
  const [search, setSearch] = useState('');

  // Import modal
  const [importModal, setImportModal] = useState<Ingredient | null>(null);
  const [importQty, setImportQty] = useState('');
  const [importNote, setImportNote] = useState('');
  const [importLoading, setImportLoading] = useState(false);

  // Create modal
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newUnit, setNewUnit] = useState('kg');
  const [newMin, setNewMin] = useState('');
  const [createLoading, setCreateLoading] = useState(false);

  // Edit modal
  const [editModal, setEditModal] = useState<Ingredient | null>(null);
  const [editName, setEditName] = useState('');
  const [editUnit, setEditUnit] = useState('kg');
  const [editMin, setEditMin] = useState('');
  const [editLoading, setEditLoading] = useState(false);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<Ingredient | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const getStock = (ing: Ingredient) => Number(ing.stockQty ?? ing.stockQuantity ?? 0);
  const getThreshold = (ing: Ingredient) =>
    Number(ing.lowStockThreshold ?? ing.minimumStock ?? 0);
  const isLowStock = (ing: Ingredient) => {
    const s = getStock(ing);
    const t = getThreshold(ing);
    return t > 0 && s <= t;
  };

  const loadIngredients = async () => {
    setLoadingIng(true);
    try {
      const data = await fetchApi<Ingredient[]>('/admin/ingredients');
      setIngredients(Array.isArray(data) ? data : []);
    } catch {
      // ignore
    } finally {
      setLoadingIng(false);
    }
  };

  const loadMovements = async () => {
    setLoadingMov(true);
    try {
      const data = await fetchApi<StockMovement[]>('/admin/ingredients/movements?limit=50');
      setMovements(Array.isArray(data) ? data : []);
    } catch {
      // ignore
    } finally {
      setLoadingMov(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'ADMIN') {
      loadIngredients();
    }
  }, [user]);

  useEffect(() => {
    if (activeTab === 'movements' && user?.role === 'ADMIN') {
      loadMovements();
    }
  }, [activeTab, user]);

  if (isLoading || !user || user.role !== 'ADMIN') return null;

  const filteredIngredients = ingredients.filter((i) =>
    (i.name || '').toLowerCase().includes(search.toLowerCase()),
  );
  const lowStockItems = ingredients.filter(isLowStock);

  const handleImport = async () => {
    if (!importModal || !importQty) return;
    setImportLoading(true);
    try {
      await fetchApi(`/admin/ingredients/${importModal.id}/import`, {
        method: 'POST',
        body: JSON.stringify({ qty: Number(importQty), note: importNote || undefined }),
      });
      toast.success(`Đã nhập ${importQty} ${importModal.unit} ${importModal.name}`);
      setImportModal(null);
      setImportQty('');
      setImportNote('');
      await loadIngredients();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Lỗi nhập kho');
    } finally {
      setImportLoading(false);
    }
  };

  const handleCreate = async () => {
    if (!newName.trim()) return;
    setCreateLoading(true);
    try {
      await fetchApi('/admin/ingredients', {
        method: 'POST',
        body: JSON.stringify({
          name: newName.trim(),
          unit: newUnit,
          stockQty: 0,
          lowStockThreshold: Number(newMin) || 0,
        }),
      });
      toast.success(`Đã thêm nguyên liệu "${newName.trim()}"`);
      setShowCreate(false);
      setNewName('');
      setNewUnit('kg');
      setNewMin('');
      await loadIngredients();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Lỗi tạo nguyên liệu');
    } finally {
      setCreateLoading(false);
    }
  };

  const openEdit = (ing: Ingredient) => {
    setEditModal(ing);
    setEditName(ing.name);
    setEditUnit(ing.unit);
    setEditMin(String(getThreshold(ing) || ''));
  };

  const handleEdit = async () => {
    if (!editModal || !editName.trim()) return;
    setEditLoading(true);
    try {
      await fetchApi(`/admin/ingredients/${editModal.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editName.trim(),
          unit: editUnit,
          lowStockThreshold: Number(editMin) || 0,
        }),
      });
      toast.success('Đã cập nhật nguyên liệu');
      setEditModal(null);
      await loadIngredients();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Lỗi cập nhật');
    } finally {
      setEditLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      await fetchApi(`/admin/ingredients/${deleteTarget.id}`, { method: 'DELETE' });
      toast.success(`Đã xóa nguyên liệu "${deleteTarget.name}"`);
      setDeleteTarget(null);
      await loadIngredients();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Lỗi xóa nguyên liệu');
    } finally {
      setDeleteLoading(false);
    }
  };

  const displayItems = activeTab === 'low' ? lowStockItems : filteredIngredients;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200/80 text-amber-600 flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Quản Lý Kho Nguyên Liệu
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 tabular-nums">
              {ingredients.length} nguyên liệu ·{' '}
              <span className="text-amber-600 font-semibold">
                {lowStockItems.length} sắp hết hàng
              </span>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-semibold text-xs sm:text-sm shadow-xs transition self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm nguyên liệu</span>
        </button>
      </div>

      {/* Tabs & Search */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex gap-1 overflow-x-auto pb-1 md:pb-0">
          {(
            [
              { key: 'ingredients', label: 'Tất cả nguyên liệu', count: ingredients.length },
              { key: 'low', label: 'Sắp hết hàng', count: lowStockItems.length },
              { key: 'movements', label: 'Lịch sử nhập / xuất', count: null },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`relative px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                  active
                    ? 'text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="inventory-tab-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-emerald-700 shadow-xs"
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  {tab.key === 'movements' && <History className="w-3.5 h-3.5" />}
                  {tab.label}
                </span>
                {tab.count !== null && (
                  <span
                    className={`relative z-10 px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {activeTab !== 'movements' && (
          <div className="relative min-w-[240px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm nguyên liệu..."
              className="w-full pl-10 pr-8 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Danh sách nguyên liệu */}
      {activeTab !== 'movements' && (
        <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 overflow-hidden">
          {loadingIng ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 bg-slate-100 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : displayItems.length === 0 ? (
            <div className="py-16 text-center flex flex-col items-center text-slate-400">
              <Package className="w-9 h-9 text-slate-300 mb-2" />
              <p className="text-sm font-medium text-slate-600">
                {activeTab === 'low'
                  ? 'Không có nguyên liệu nào sắp hết hàng'
                  : 'Không tìm thấy nguyên liệu'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50/90 border-b border-slate-200/80">
                  <tr>
                    <th className="text-left px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Nguyên liệu
                    </th>
                    <th className="text-right px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Tồn kho
                    </th>
                    <th className="text-right px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Ngưỡng cảnh báo
                    </th>
                    <th className="text-center px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Trạng thái
                    </th>
                    <th className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {displayItems.map((ing) => {
                    const stock = getStock(ing);
                    const threshold = getThreshold(ing);
                    const isLow = isLowStock(ing);
                    return (
                      <tr key={ing.id} className="hover:bg-slate-50/80 transition">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-slate-900">{ing.name}</p>
                          <p className="text-xs text-slate-400">Đơn vị: {ing.unit}</p>
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums">
                          <span
                            className={`font-bold ${isLow ? 'text-rose-600' : 'text-emerald-700'}`}
                          >
                            {stock.toLocaleString('vi-VN')}
                          </span>
                          <span className="text-slate-400 ml-1">{ing.unit}</span>
                        </td>
                        <td className="px-4 py-3.5 text-right text-slate-500 tabular-nums">
                          {threshold > 0
                            ? `${threshold.toLocaleString('vi-VN')} ${ing.unit}`
                            : 'Chưa đặt'}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          {isLow ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-rose-50 text-rose-700 border border-rose-200 rounded-full text-xs font-semibold">
                              <AlertTriangle className="w-3 h-3" />
                              Sắp hết
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-xs font-semibold">
                              <CheckCircle2 className="w-3 h-3" />
                              Đủ hàng
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setImportModal(ing)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg transition"
                            >
                              <ArrowDownToLine className="w-3.5 h-3.5" />
                              <span>Nhập kho</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(ing)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold rounded-lg transition"
                            >
                              <Pencil className="w-3.5 h-3.5 text-amber-600" />
                              <span>Sửa</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(ing)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold rounded-lg transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Xóa</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Lịch sử nhập/xuất */}
      {activeTab === 'movements' && (
        <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 overflow-hidden">
          {loadingMov ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 bg-slate-100 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : movements.length === 0 ? (
            <div className="py-16 text-center flex flex-col items-center text-slate-400">
              <History className="w-9 h-9 text-slate-300 mb-2" />
              <p className="text-sm font-medium text-slate-600">Chưa có lịch sử nhập/xuất</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50/90 border-b border-slate-200/80">
                  <tr>
                    <th className="text-left px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Nguyên liệu
                    </th>
                    <th className="text-left px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Loại
                    </th>
                    <th className="text-right px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Số lượng
                    </th>
                    <th className="text-left px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Ghi chú
                    </th>
                    <th className="text-right px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Thời gian
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {movements.map((m) => {
                    const qty = Number(m.qtyChange ?? m.quantity ?? 0);
                    const isPositive = qty >= 0;
                    return (
                      <tr key={m.id} className="hover:bg-slate-50/80">
                        <td className="px-5 py-3.5 font-medium text-slate-900">
                          {m.ingredient?.name || m.ingredientId}
                          <span className="text-slate-400 text-xs ml-1">
                            ({m.ingredient?.unit || ''})
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                              MOVEMENT_TYPE_STYLE[m.type] ||
                              'bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            {MOVEMENT_TYPE_LABEL[m.type] || m.type}
                          </span>
                        </td>
                        <td
                          className={`px-4 py-3.5 text-right font-bold tabular-nums ${
                            isPositive ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {isPositive ? '+' : ''}
                          {qty.toLocaleString('vi-VN')}
                        </td>
                        <td className="px-4 py-3.5 text-slate-500 text-xs italic">
                          {m.note || '—'}
                        </td>
                        <td className="px-5 py-3.5 text-right text-slate-400 text-xs tabular-nums">
                          {new Date(m.createdAt).toLocaleString('vi-VN')}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Modal Nhập kho */}
      <AnimatePresence>
        {importModal && (
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
            onClick={() => setImportModal(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2, ease: LUXURY_EASE }}
              className="bg-white border border-slate-200 rounded-2xl p-6 max-w-sm w-full shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
                <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2">
                  <ArrowDownToLine className="w-5 h-5 text-emerald-700" />
                  <span>Nhập kho</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setImportModal(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm text-slate-500 mb-4">
                Nguyên liệu: <strong className="text-slate-900">{importModal.name}</strong> (Tồn:{' '}
                <span className="tabular-nums">
                  {getStock(importModal).toLocaleString('vi-VN')} {importModal.unit}
                </span>
                )
              </p>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Số lượng nhập ({importModal.unit}) *
                  </label>
                  <input
                    type="number"
                    min="0.001"
                    step="0.001"
                    value={importQty}
                    onChange={(e) => setImportQty(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none tabular-nums"
                    placeholder="VD: 10"
                    autoFocus
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Ghi chú
                  </label>
                  <input
                    type="text"
                    value={importNote}
                    onChange={(e) => setImportNote(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none"
                    placeholder="VD: Nhập từ chợ Cần Thơ"
                  />
                </div>
              </div>
              <div className="flex gap-2.5 mt-5">
                <button
                  type="button"
                  onClick={() => setImportModal(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleImport}
                  disabled={importLoading || !importQty}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition disabled:opacity-50"
                >
                  {importLoading ? 'Đang nhập...' : 'Xác nhận nhập'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal Thêm nguyên liệu */}
      <AnimatePresence>
        {showCreate && (
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
            onClick={() => setShowCreate(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2, ease: LUXURY_EASE }}
              className="bg-white border border-slate-200 rounded-2xl p-6 max-w-sm w-full shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2">
                  <Plus className="w-5 h-5 text-emerald-700" />
                  <span>Thêm nguyên liệu mới</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tên nguyên liệu *
                  </label>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none"
                    placeholder="VD: Thịt ba chỉ, Rau muống..."
                    autoFocus
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Đơn vị
                    </label>
                    <select
                      value={newUnit}
                      onChange={(e) => setNewUnit(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none bg-white"
                    >
                      {UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Ngưỡng cảnh báo
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={newMin}
                      onChange={(e) => setNewMin(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none tabular-nums"
                      placeholder="VD: 5"
                    />
                  </div>
                </div>
              </div>
              <div className="flex gap-2.5 mt-5">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleCreate}
                  disabled={createLoading || !newName.trim()}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition disabled:opacity-50"
                >
                  {createLoading ? 'Đang tạo...' : 'Thêm'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal Sửa nguyên liệu */}
      <AnimatePresence>
        {editModal && (
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
            onClick={() => setEditModal(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2, ease: LUXURY_EASE }}
              className="bg-white border border-slate-200 rounded-2xl p-6 max-w-sm w-full shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2">
                  <Pencil className="w-4 h-4 text-amber-600" />
                  <span>Sửa nguyên liệu</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setEditModal(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tên nguyên liệu *
                  </label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none"
                    autoFocus
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Đơn vị
                    </label>
                    <select
                      value={editUnit}
                      onChange={(e) => setEditUnit(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none bg-white"
                    >
                      {UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Ngưỡng cảnh báo
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={editMin}
                      onChange={(e) => setEditMin(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none tabular-nums"
                      placeholder="VD: 5"
                    />
                  </div>
                </div>
              </div>
              <div className="flex gap-2.5 mt-5">
                <button
                  type="button"
                  onClick={() => setEditModal(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleEdit}
                  disabled={editLoading || !editName.trim()}
                  className="flex-1 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold transition disabled:opacity-50"
                >
                  {editLoading ? 'Đang lưu...' : 'Lưu thay đổi'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Confirm xóa */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Xóa nguyên liệu"
        message={`Bạn có chắc muốn xóa nguyên liệu "${deleteTarget?.name}"? Hành động này không thể hoàn tác.`}
        confirmText="Xóa"
        variant="danger"
        theme="light"
        loading={deleteLoading}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
