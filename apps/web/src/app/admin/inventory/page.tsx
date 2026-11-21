'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../../../context/auth-context';
import { fetchApi } from '../../../lib/api-client';
import { useToast } from '../../../components/ui/toast';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';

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
  IMPORT: '📥 Nhập kho',
  CONSUME: '🍽️ Tiêu thụ',
  ORDER_DEDUCT: '🍽️ Xuất đơn',
  ADJUST: '⚖️ Điều chỉnh',
  WASTE: '🗑️ Hao hụt',
};

const MOVEMENT_TYPE_COLOR: Record<string, string> = {
  IMPORT: 'text-emerald-600',
  CONSUME: 'text-orange-600',
  ORDER_DEDUCT: 'text-orange-600',
  ADJUST: 'text-blue-600',
  WASTE: 'text-red-500',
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
  const getThreshold = (ing: Ingredient) => Number(ing.lowStockThreshold ?? ing.minimumStock ?? 0);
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
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingIng(false);
    }
  };

  const loadMovements = async () => {
    setLoadingMov(true);
    try {
      const data = await fetchApi<StockMovement[]>('/admin/ingredients/movements?limit=50');
      setMovements(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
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
    } catch (err: any) {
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
    } catch (err: any) {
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
    } catch (err: any) {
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
    } catch (err: any) {
      toast.error(err instanceof Error ? err.message : 'Lỗi xóa nguyên liệu');
    } finally {
      setDeleteLoading(false);
    }
  };

  const displayItems = activeTab === 'low' ? lowStockItems : filteredIngredients;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-river-900">
            📦 Quản lý kho nguyên liệu
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            {ingredients.length} nguyên liệu ·{' '}
            <span className="text-amber-600 font-semibold">
              {lowStockItems.length} sắp hết hàng
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="px-4 py-2.5 bg-river-700 hover:bg-river-800 text-white rounded-xl font-semibold text-sm shadow transition"
        >
          + Thêm nguyên liệu
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-white p-1 rounded-xl shadow-sm border border-gray-200 w-fit">
        {(
          [
            { key: 'ingredients', label: '📋 Tất cả', count: ingredients.length },
            { key: 'low', label: '⚠️ Sắp hết', count: lowStockItems.length },
            { key: 'movements', label: '📊 Lịch sử nhập/xuất', count: null },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
              activeTab === tab.key
                ? 'bg-river-800 text-white shadow'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            {tab.label}
            {tab.count !== null && (
              <span
                className={`ml-1.5 px-1.5 py-0.5 rounded-full text-xs ${
                  activeTab === tab.key ? 'bg-white/20' : 'bg-gray-100'
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Search (chỉ ở tab ingredients & low) */}
      {activeTab !== 'movements' && (
        <div className="relative max-w-md">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">🔍</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm nguyên liệu..."
            className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl bg-white shadow-sm text-sm focus:outline-none focus:ring-2 focus:ring-river-400"
          />
        </div>
      )}

      {/* Danh sách nguyên liệu */}
      {activeTab !== 'movements' && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
          {loadingIng ? (
            <div className="p-8 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 bg-gray-100 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : displayItems.length === 0 ? (
            <p className="text-center text-gray-400 py-16 text-sm">
              {activeTab === 'low' ? 'Không có nguyên liệu nào sắp hết hàng' : 'Không tìm thấy nguyên liệu'}
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Nguyên liệu</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-600">Tồn kho</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-600">Ngưỡng cảnh báo</th>
                  <th className="text-center px-4 py-3 font-semibold text-gray-600">Trạng thái</th>
                  <th className="px-4 py-3 text-right font-semibold text-gray-600">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {displayItems.map((ing) => {
                  const stock = getStock(ing);
                  const threshold = getThreshold(ing);
                  const isLow = isLowStock(ing);
                  return (
                    <tr key={ing.id} className="hover:bg-gray-50 transition">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-gray-900">{ing.name}</p>
                        <p className="text-xs text-gray-400">{ing.unit}</p>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className={`font-bold ${isLow ? 'text-red-600' : 'text-emerald-600'}`}>
                          {stock.toLocaleString('vi-VN')}
                        </span>
                        <span className="text-gray-400 ml-1">{ing.unit}</span>
                      </td>
                      <td className="px-4 py-3 text-right text-gray-500">
                        {threshold > 0 ? `${threshold.toLocaleString('vi-VN')} ${ing.unit}` : 'Chưa đặt'}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {isLow ? (
                          <span className="px-2 py-1 bg-red-100 text-red-700 rounded-full text-xs font-semibold">
                            ⚠️ Sắp hết
                          </span>
                        ) : (
                          <span className="px-2 py-1 bg-emerald-100 text-emerald-700 rounded-full text-xs font-semibold">
                            ✅ Đủ hàng
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setImportModal(ing)}
                            className="px-2.5 py-1.5 bg-river-600 hover:bg-river-700 text-white text-xs font-semibold rounded-lg transition"
                          >
                            + Nhập kho
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(ing)}
                            className="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold rounded-lg transition"
                          >
                            ✏️ Sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(ing)}
                            className="px-2.5 py-1.5 bg-red-500 hover:bg-red-600 text-white text-xs font-semibold rounded-lg transition"
                          >
                            🗑️ Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Lịch sử nhập/xuất */}
      {activeTab === 'movements' && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
          {loadingMov ? (
            <div className="p-8">
              <div className="h-12 bg-gray-100 rounded-xl animate-pulse" />
            </div>
          ) : movements.length === 0 ? (
            <p className="text-center text-gray-400 py-16 text-sm">Chưa có lịch sử nhập/xuất</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Nguyên liệu</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Loại</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-600">Số lượng</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Ghi chú</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-600">Thời gian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {movements.map((m) => {
                  const qty = Number(m.qtyChange ?? m.quantity ?? 0);
                  const isPositive = qty >= 0;
                  return (
                    <tr key={m.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium text-gray-900">
                        {m.ingredient?.name || m.ingredientId}
                        <span className="text-gray-400 text-xs ml-1">({m.ingredient?.unit || ''})</span>
                      </td>
                      <td className={`px-4 py-3 font-semibold ${MOVEMENT_TYPE_COLOR[m.type] || 'text-gray-600'}`}>
                        {MOVEMENT_TYPE_LABEL[m.type] || m.type}
                      </td>
                      <td className={`px-4 py-3 text-right font-bold ${isPositive ? 'text-emerald-600' : 'text-orange-600'}`}>
                        {isPositive ? '+' : ''}{qty.toLocaleString('vi-VN')}
                      </td>
                      <td className="px-4 py-3 text-gray-500 text-xs italic">
                        {m.note || '—'}
                      </td>
                      <td className="px-4 py-3 text-right text-gray-400 text-xs">
                        {new Date(m.createdAt).toLocaleString('vi-VN')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Modal Nhập kho */}
      {importModal && (
        <div
          className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
          onClick={() => setImportModal(null)}
        >
          <div
            className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-bold text-river-900 text-lg mb-1">📥 Nhập kho</h3>
            <p className="text-sm text-gray-500 mb-4">
              Nguyên liệu: <strong>{importModal.name}</strong> (Tồn:{' '}
              {getStock(importModal).toLocaleString('vi-VN')} {importModal.unit})
            </p>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Số lượng nhập ({importModal.unit}) *
                </label>
                <input
                  type="number"
                  min="0.001"
                  step="0.001"
                  value={importQty}
                  onChange={(e) => setImportQty(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-river-400 outline-none"
                  placeholder="VD: 10"
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Ghi chú</label>
                <input
                  type="text"
                  value={importNote}
                  onChange={(e) => setImportNote(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-river-400 outline-none"
                  placeholder="VD: Nhập từ chợ Cần Thơ"
                />
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <button
                type="button"
                onClick={() => setImportModal(null)}
                className="flex-1 py-2 rounded-lg border border-gray-300 text-sm text-gray-600 hover:bg-gray-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleImport}
                disabled={importLoading || !importQty}
                className="flex-1 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition disabled:opacity-50"
              >
                {importLoading ? 'Đang nhập...' : 'Xác nhận nhập'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Thêm nguyên liệu */}
      {showCreate && (
        <div
          className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
          onClick={() => setShowCreate(false)}
        >
          <div
            className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-bold text-river-900 text-lg mb-4">+ Thêm nguyên liệu mới</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Tên nguyên liệu *</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-river-400 outline-none"
                  placeholder="VD: Thịt ba chỉ, Rau muống..."
                  autoFocus
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Đơn vị</label>
                  <select
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-river-400 outline-none"
                  >
                    {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Ngưỡng cảnh báo
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newMin}
                    onChange={(e) => setNewMin(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-river-400 outline-none"
                    placeholder="VD: 5"
                  />
                </div>
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="flex-1 py-2 rounded-lg border border-gray-300 text-sm text-gray-600 hover:bg-gray-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleCreate}
                disabled={createLoading || !newName.trim()}
                className="flex-1 py-2 rounded-lg bg-river-700 hover:bg-river-800 text-white text-sm font-semibold transition disabled:opacity-50"
              >
                {createLoading ? 'Đang tạo...' : 'Thêm'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Sửa nguyên liệu */}
      {editModal && (
        <div
          className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
          onClick={() => setEditModal(null)}
        >
          <div
            className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-bold text-river-900 text-lg mb-4">✏️ Sửa nguyên liệu</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Tên nguyên liệu *</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-river-400 outline-none"
                  autoFocus
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Đơn vị</label>
                  <select
                    value={editUnit}
                    onChange={(e) => setEditUnit(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-river-400 outline-none"
                  >
                    {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Ngưỡng cảnh báo
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editMin}
                    onChange={(e) => setEditMin(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-river-400 outline-none"
                    placeholder="VD: 5"
                  />
                </div>
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <button
                type="button"
                onClick={() => setEditModal(null)}
                className="flex-1 py-2 rounded-lg border border-gray-300 text-sm text-gray-600 hover:bg-gray-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleEdit}
                disabled={editLoading || !editName.trim()}
                className="flex-1 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold transition disabled:opacity-50"
              >
                {editLoading ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm xóa */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Xóa nguyên liệu"
        message={`Bạn có chắc muốn xóa nguyên liệu "${deleteTarget?.name}"? Hành động này không thể hoàn tác.`}
        confirmText="Xóa"
        variant="danger"
        loading={deleteLoading}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
