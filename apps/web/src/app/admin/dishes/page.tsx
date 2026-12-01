'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../../context/auth-context';
import { fetchApi, uploadFile } from '../../../lib/api-client';
import { formatVnd, resolveUploadUrl } from '../../../lib/format';
import { useToast } from '../../../components/ui/toast';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import {
  DishImagePicker,
  isValidHttpUrl,
  type ImageInputMode,
} from '../../../components/admin/dish-image-picker';
import type { Category, Dish, PaginatedDishes, Region } from '../../../lib/menu-types';

function getPrimaryDishImage(dish: Dish): string | null {
  const images = dish.images ?? [];
  const primary = images.find((i) => i.isPrimary) ?? images[0];
  return resolveUploadUrl(primary?.url);
}

export default function AdminDishesPage() {
  const { user, isLoading } = useAuth();
  const toast = useToast();

  const [data, setData] = useState<PaginatedDishes | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [regions, setRegions] = useState<Region[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  // Create modal
  const [showCreate, setShowCreate] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createPrice, setCreatePrice] = useState('');
  const [createDescription, setCreateDescription] = useState('');
  const [createCategoryId, setCreateCategoryId] = useState('');
  const [createRegionId, setCreateRegionId] = useState('');
  const [createSpicy, setCreateSpicy] = useState('0');
  const [createTags, setCreateTags] = useState('');
  const [createImageMode, setCreateImageMode] = useState<ImageInputMode>('file');
  const [createImageFile, setCreateImageFile] = useState<File | null>(null);
  const [createImageUrl, setCreateImageUrl] = useState('');
  const [createImageError, setCreateImageError] = useState<string | null>(null);
  const [createUploading, setCreateUploading] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);

  // Edit modal
  const [editModal, setEditModal] = useState<Dish | null>(null);
  const [editName, setEditName] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCategoryId, setEditCategoryId] = useState('');
  const [editRegionId, setEditRegionId] = useState('');
  const [editSpicy, setEditSpicy] = useState('0');
  const [editTags, setEditTags] = useState('');
  const [editIsAvailable, setEditIsAvailable] = useState(true);
  const [editIsActive, setEditIsActive] = useState(true);
  const [editImageMode, setEditImageMode] = useState<ImageInputMode>('file');
  const [editImageFile, setEditImageFile] = useState<File | null>(null);
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editInitialImageUrl, setEditInitialImageUrl] = useState<string | null>(null);
  const [editImageError, setEditImageError] = useState<string | null>(null);
  const [editUploading, setEditUploading] = useState(false);
  const [editLoading, setEditLoading] = useState(false);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<Dish | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [dishesRes, catRes, regRes] = await Promise.all([
        fetchApi<PaginatedDishes>('/admin/dishes?limit=100&page=1'),
        fetchApi<Category[]>('/categories').catch(() => []),
        fetchApi<Region[]>('/regions').catch(() => []),
      ]);
      setData(dishesRes);
      setCategories(catRes);
      setRegions(regRes);
      if (catRes.length > 0) {
        setCreateCategoryId((prev) => prev || catRes[0].id);
      }
    } catch (err: any) {
      toast.error(err instanceof Error ? err.message : 'Lỗi tải danh sách món');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (user?.role === 'ADMIN') {
      loadData();
    }
  }, [user?.role, loadData]);

  if (isLoading || !user || user.role !== 'ADMIN') return null;

  const dishes = data?.items || [];
  const filteredDishes = dishes.filter((d) => {
    const matchSearch =
      d.name.toLowerCase().includes(search.toLowerCase()) ||
      d.slug.toLowerCase().includes(search.toLowerCase());
    const matchCat =
      selectedCategory === 'ALL' || d.category?.id === selectedCategory;
    return matchSearch && matchCat;
  });

  const toggleAvailability = async (id: string, current: boolean) => {
    try {
      await fetchApi(`/dishes/${id}/availability`, {
        method: 'PATCH',
        body: JSON.stringify({ isAvailable: !current }),
      });
      toast.success(current ? 'Đã đánh dấu hết món' : 'Đã mở bán lại món');
      await loadData();
    } catch (err: any) {
      toast.error(err instanceof Error ? err.message : 'Cập nhật thất bại');
    }
  };

  const resetCreateForm = () => {
    setCreateName('');
    setCreatePrice('');
    setCreateDescription('');
    setCreateSpicy('0');
    setCreateTags('');
    setCreateImageMode('file');
    setCreateImageFile(null);
    setCreateImageUrl('');
    setCreateImageError(null);
  };

  const handleCreate = async () => {
    if (!createName.trim() || !createPrice || !createCategoryId) {
      toast.error('Vui lòng điền tên món, giá và danh mục');
      return;
    }

    setCreateImageError(null);
    let finalImageUrl: string | undefined;

    if (createImageMode === 'url' && createImageUrl.trim()) {
      if (!isValidHttpUrl(createImageUrl)) {
        setCreateImageError('URL ảnh phải bắt đầu bằng http:// hoặc https://');
        return;
      }
      finalImageUrl = createImageUrl.trim();
    }

    setCreateLoading(true);
    try {
      if (createImageMode === 'file' && createImageFile) {
        setCreateUploading(true);
        try {
          const uploaded = await uploadFile<{ url: string }>('/upload', createImageFile);
          finalImageUrl = uploaded.url;
        } catch (uploadErr: any) {
          const msg = uploadErr instanceof Error ? uploadErr.message : 'Tải ảnh lên thất bại';
          setCreateImageError(msg);
          toast.error(msg);
          return;
        } finally {
          setCreateUploading(false);
        }
      }

      await fetchApi('/dishes', {
        method: 'POST',
        body: JSON.stringify({
          name: createName.trim(),
          price: Number(createPrice),
          description: createDescription.trim() || undefined,
          categoryId: createCategoryId,
          regionId: createRegionId || undefined,
          spicyLevel: Number(createSpicy) || 0,
          tasteTags: createTags.trim() || undefined,
          isAvailable: true,
          isActive: true,
          ...(finalImageUrl ? { imageUrl: finalImageUrl } : {}),
        }),
      });
      toast.success(`Đã thêm món "${createName.trim()}"`);
      setShowCreate(false);
      resetCreateForm();
      await loadData();
    } catch (err: any) {
      toast.error(err instanceof Error ? err.message : 'Lỗi thêm món mới');
    } finally {
      setCreateLoading(false);
    }
  };

  const openEdit = (d: Dish) => {
    const primaryImg = getPrimaryDishImage(d);
    setEditModal(d);
    setEditName(d.name);
    setEditPrice(String(d.price));
    setEditDescription(d.description || '');
    setEditCategoryId(d.category?.id || (categories[0]?.id ?? ''));
    setEditRegionId(d.region?.id || '');
    setEditSpicy(String(d.spicyLevel || 0));
    setEditTags(d.tasteTags || '');
    setEditIsAvailable(d.isAvailable);
    setEditIsActive(d.isActive);
    setEditInitialImageUrl(primaryImg);
    setEditImageMode('file');
    setEditImageFile(null);
    setEditImageUrl(primaryImg || '');
    setEditImageError(null);
  };

  const handleEdit = async () => {
    if (!editModal || !editName.trim() || !editPrice) {
      toast.error('Vui lòng điền tên món và giá');
      return;
    }

    setEditImageError(null);
    let finalImageUrl: string | undefined;

    if (editImageMode === 'url') {
      const trimmed = editImageUrl.trim();
      if (trimmed && trimmed !== (editInitialImageUrl || '')) {
        if (!isValidHttpUrl(trimmed)) {
          setEditImageError('URL ảnh phải bắt đầu bằng http:// hoặc https://');
          return;
        }
        finalImageUrl = trimmed;
      }
    }

    setEditLoading(true);
    try {
      if (editImageMode === 'file' && editImageFile) {
        setEditUploading(true);
        try {
          const uploaded = await uploadFile<{ url: string }>('/upload', editImageFile);
          finalImageUrl = uploaded.url;
        } catch (uploadErr: any) {
          const msg = uploadErr instanceof Error ? uploadErr.message : 'Tải ảnh lên thất bại';
          setEditImageError(msg);
          toast.error(msg);
          return;
        } finally {
          setEditUploading(false);
        }
      }

      await fetchApi(`/dishes/${editModal.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editName.trim(),
          price: Number(editPrice),
          description: editDescription.trim() || undefined,
          categoryId: editCategoryId,
          regionId: editRegionId || undefined,
          spicyLevel: Number(editSpicy) || 0,
          tasteTags: editTags.trim() || undefined,
          isAvailable: editIsAvailable,
          isActive: editIsActive,
          ...(finalImageUrl ? { imageUrl: finalImageUrl } : {}),
        }),
      });
      toast.success('Đã cập nhật thông tin món ăn');
      setEditModal(null);
      await loadData();
    } catch (err: any) {
      toast.error(err instanceof Error ? err.message : 'Lỗi cập nhật món ăn');
    } finally {
      setEditLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      await fetchApi(`/dishes/${deleteTarget.id}`, { method: 'DELETE' });
      toast.success(`Đã xóa món "${deleteTarget.name}"`);
      setDeleteTarget(null);
      await loadData();
    } catch (err: any) {
      toast.error(err instanceof Error ? err.message : 'Lỗi xóa món ăn');
    } finally {
      setDeleteLoading(false);
    }
  };

  const availableCount = dishes.filter((d) => d.isAvailable).length;
  const outOfStockCount = dishes.length - availableCount;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-river-900">
            🍽️ Quản lý món ăn
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            {dishes.length} món ·{' '}
            <span className="text-emerald-600 font-semibold">{availableCount} đang bán</span> ·{' '}
            <span className="text-amber-600 font-semibold">{outOfStockCount} hết hàng</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/menu"
            target="_blank"
            className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-semibold text-sm transition"
          >
            ↗ Xem thực đơn khách
          </Link>
          <button
            type="button"
            onClick={() => {
              resetCreateForm();
              setShowCreate(true);
            }}
            className="px-4 py-2.5 bg-river-700 hover:bg-river-800 text-white rounded-xl font-semibold text-sm shadow transition"
          >
            + Thêm món mới
          </button>
        </div>
      </div>

      {/* Filter and Search */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">🔍</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tên món ăn..."
            className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl bg-white shadow-sm text-sm focus:outline-none focus:ring-2 focus:ring-river-400"
          />
        </div>
        <div className="flex gap-1 bg-white p-1 rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition ${
              selectedCategory === 'ALL'
                ? 'bg-river-800 text-white shadow'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Tất cả danh mục
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedCategory(c.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition ${
                selectedCategory === c.id
                  ? 'bg-river-800 text-white shadow'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      {/* Dish table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 bg-gray-100 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : filteredDishes.length === 0 ? (
          <p className="text-center text-gray-400 py-16 text-sm">Không tìm thấy món ăn nào</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Món ăn</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Danh mục</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-600">Giá</th>
                  <th className="text-center px-4 py-3 font-semibold text-gray-600">Độ cay</th>
                  <th className="text-center px-4 py-3 font-semibold text-gray-600">Trạng thái</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-600">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredDishes.map((d) => {
                  const thumb = getPrimaryDishImage(d);
                  return (
                    <tr key={d.id} className="hover:bg-gray-50 transition">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-xl overflow-hidden bg-stone-100 border border-stone-200 shrink-0 flex items-center justify-center">
                            {thumb ? (
                              <img
                                src={thumb}
                                alt={d.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="text-xl">🍲</span>
                            )}
                          </div>
                          <div>
                            <p className="font-semibold text-gray-900">{d.name}</p>
                            <span className="text-xs text-gray-400 font-mono">/menu/{d.slug}</span>
                            {d.tasteTags && (
                              <p className="text-xs text-amber-700 mt-0.5">{d.tasteTags}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        <span className="px-2 py-0.5 bg-gray-100 rounded text-xs">
                          {d.category?.name || 'Chưa phân loại'}
                        </span>
                        {d.region && (
                          <span className="block text-[11px] text-gray-400 mt-0.5">
                            📍 {d.region.name}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-gray-900">
                        {formatVnd(d.price)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {d.spicyLevel > 0 ? (
                          <span className="text-red-500 font-mono text-xs">
                            {'🌶️'.repeat(Math.min(d.spicyLevel, 3))}
                          </span>
                        ) : (
                          <span className="text-gray-300 text-xs">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                              d.isAvailable
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {d.isAvailable ? '✅ Còn món' : '⚠️ Hết món'}
                          </span>
                          {!d.isActive && (
                            <span className="text-[10px] text-gray-400">(Đã ẩn)</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => toggleAvailability(d.id, d.isAvailable)}
                            className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition ${
                              d.isAvailable
                                ? 'bg-orange-50 text-orange-600 hover:bg-orange-100'
                                : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                          >
                            {d.isAvailable ? 'Báo hết' : 'Mở bán'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(d)}
                            className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold rounded-lg transition"
                          >
                            ✏️ Sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(d)}
                            className="px-2.5 py-1 bg-red-500 hover:bg-red-600 text-white text-xs font-semibold rounded-lg transition"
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
          </div>
        )}
      </div>

      {/* Modal Thêm món */}
      {showCreate && (
        <div
          className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => !createLoading && setShowCreate(false)}
        >
          <div
            className="bg-white rounded-2xl p-6 max-w-lg w-full shadow-2xl my-8 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-bold text-river-900 text-lg mb-4">+ Thêm món ăn mới</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Tên món *</label>
                <input
                  type="text"
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  placeholder="VD: Cá Lóc Nướng Trui"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-river-400 outline-none"
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Giá bán (VND) *</label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    value={createPrice}
                    onChange={(e) => setCreatePrice(e.target.value)}
                    placeholder="VD: 120000"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-river-400 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Danh mục *</label>
                  <select
                    value={createCategoryId}
                    onChange={(e) => setCreateCategoryId(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-river-400 outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Vùng miền</label>
                  <select
                    value={createRegionId}
                    onChange={(e) => setCreateRegionId(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-river-400 outline-none"
                  >
                    <option value="">-- Không chọn --</option>
                    {regions.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Độ cay (0 - 3)</label>
                  <select
                    value={createSpicy}
                    onChange={(e) => setCreateSpicy(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-river-400 outline-none"
                  >
                    <option value="0">Không cay</option>
                    <option value="1">🌶️ Cay nhẹ (1)</option>
                    <option value="2">🌶️🌶️ Cay vừa (2)</option>
                    <option value="3">🌶️🌶️🌶️ Cay nồng (3)</option>
                  </select>
                </div>
              </div>

              <DishImagePicker
                mode={createImageMode}
                onModeChange={setCreateImageMode}
                selectedFile={createImageFile}
                onFileChange={setCreateImageFile}
                imageUrl={createImageUrl}
                onImageUrlChange={setCreateImageUrl}
                uploading={createUploading}
                error={createImageError}
                onErrorChange={setCreateImageError}
              />

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Hương vị đặc trưng</label>
                <input
                  type="text"
                  value={createTags}
                  onChange={(e) => setCreateTags(e.target.value)}
                  placeholder="VD: Đậm đà, thơm mùi rơm rạ"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-river-400 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Mô tả chi tiết</label>
                <textarea
                  rows={3}
                  value={createDescription}
                  onChange={(e) => setCreateDescription(e.target.value)}
                  placeholder="Giới thiệu về món ăn, nguyên liệu đặc sản..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-river-400 outline-none"
                />
              </div>
            </div>

            <div className="flex gap-2 mt-6">
              <button
                type="button"
                disabled={createLoading}
                onClick={() => setShowCreate(false)}
                className="flex-1 py-2.5 rounded-lg border border-gray-300 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleCreate}
                disabled={createLoading}
                className="flex-1 py-2.5 rounded-lg bg-river-700 hover:bg-river-800 text-white text-sm font-semibold transition disabled:opacity-50"
              >
                {createUploading
                  ? 'Đang tải ảnh lên...'
                  : createLoading
                    ? 'Đang thêm...'
                    : 'Thêm món ăn'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Sửa món */}
      {editModal && (
        <div
          className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => !editLoading && setEditModal(null)}
        >
          <div
            className="bg-white rounded-2xl p-6 max-w-lg w-full shadow-2xl my-8 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-bold text-river-900 text-lg mb-1">✏️ Sửa món ăn</h3>
            <p className="text-xs text-gray-400 mb-4 font-mono">/menu/{editModal.slug}</p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Tên món *</label>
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
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Giá bán (VND) *</label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-river-400 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Danh mục *</label>
                  <select
                    value={editCategoryId}
                    onChange={(e) => setEditCategoryId(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-river-400 outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Vùng miền</label>
                  <select
                    value={editRegionId}
                    onChange={(e) => setEditRegionId(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-river-400 outline-none"
                  >
                    <option value="">-- Không chọn --</option>
                    {regions.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Độ cay (0 - 3)</label>
                  <select
                    value={editSpicy}
                    onChange={(e) => setEditSpicy(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-river-400 outline-none"
                  >
                    <option value="0">Không cay</option>
                    <option value="1">🌶️ Cay nhẹ (1)</option>
                    <option value="2">🌶️🌶️ Cay vừa (2)</option>
                    <option value="3">🌶️🌶️🌶️ Cay nồng (3)</option>
                  </select>
                </div>
              </div>

              <DishImagePicker
                mode={editImageMode}
                onModeChange={setEditImageMode}
                selectedFile={editImageFile}
                onFileChange={setEditImageFile}
                imageUrl={editImageUrl}
                onImageUrlChange={setEditImageUrl}
                existingImageUrl={editInitialImageUrl}
                uploading={editUploading}
                error={editImageError}
                onErrorChange={setEditImageError}
              />

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Hương vị đặc trưng</label>
                <input
                  type="text"
                  value={editTags}
                  onChange={(e) => setEditTags(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-river-400 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Mô tả chi tiết</label>
                <textarea
                  rows={3}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-river-400 outline-none"
                />
              </div>

              <div className="flex gap-4 pt-2">
                <label className="flex items-center gap-2 cursor-pointer text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={editIsAvailable}
                    onChange={(e) => setEditIsAvailable(e.target.checked)}
                    className="w-4 h-4 rounded text-river-600 focus:ring-river-500"
                  />
                  <span>Còn hàng (có thể đặt món)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={editIsActive}
                    onChange={(e) => setEditIsActive(e.target.checked)}
                    className="w-4 h-4 rounded text-river-600 focus:ring-river-500"
                  />
                  <span>Hiển thị trên thực đơn</span>
                </label>
              </div>
            </div>

            <div className="flex gap-2 mt-6">
              <button
                type="button"
                disabled={editLoading}
                onClick={() => setEditModal(null)}
                className="flex-1 py-2.5 rounded-lg border border-gray-300 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleEdit}
                disabled={editLoading}
                className="flex-1 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold transition disabled:opacity-50"
              >
                {editUploading
                  ? 'Đang tải ảnh lên...'
                  : editLoading
                    ? 'Đang lưu...'
                    : 'Lưu thay đổi'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm xóa */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Xóa món ăn"
        message={`Bạn có chắc muốn xóa món "${deleteTarget?.name}"? Hành động này không thể hoàn tác.`}
        confirmText="Xóa món ăn"
        variant="danger"
        loading={deleteLoading}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
