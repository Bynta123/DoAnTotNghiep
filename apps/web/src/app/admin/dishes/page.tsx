'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Flame,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useAuth } from '../../../context/auth-context';
import { fetchApi, uploadFile } from '../../../lib/api-client';
import { formatVnd, resolveUploadUrl } from '../../../lib/format';
import { useToast } from '../../../components/ui/toast';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { LUXURY_EASE } from '../../../components/motion/PageTransition';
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

interface AdminIngredientOption {
  id: string;
  name: string;
  unit: string;
  stockQty?: number;
}

interface DishIngredientRecord {
  ingredientId: string;
  qtyPerDish: number;
  ingredient?: AdminIngredientOption;
}

interface RecipeRow {
  ingredientId: string;
  qtyPerDish: string;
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

  // Recipe (Công thức nguyên liệu) modal
  const [allIngredients, setAllIngredients] = useState<AdminIngredientOption[]>([]);
  const [recipeModal, setRecipeModal] = useState<Dish | null>(null);
  const [recipeRows, setRecipeRows] = useState<RecipeRow[]>([]);
  const [recipeLoading, setRecipeLoading] = useState(false);
  const [recipeSaving, setRecipeSaving] = useState(false);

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
    } catch (err: unknown) {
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
    } catch (err: unknown) {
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
        } catch (uploadErr: unknown) {
          const msg =
            uploadErr instanceof Error ? uploadErr.message : 'Tải ảnh lên thất bại';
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
    } catch (err: unknown) {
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
        } catch (uploadErr: unknown) {
          const msg =
            uploadErr instanceof Error ? uploadErr.message : 'Tải ảnh lên thất bại';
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
    } catch (err: unknown) {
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
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Lỗi xóa món ăn');
    } finally {
      setDeleteLoading(false);
    }
  };

  const openRecipe = async (d: Dish) => {
    setRecipeModal(d);
    setRecipeRows([]);
    setRecipeLoading(true);
    try {
      const [ingList, currentFormula] = await Promise.all([
        fetchApi<AdminIngredientOption[]>('/admin/ingredients'),
        fetchApi<DishIngredientRecord[]>(`/admin/ingredients/dish/${d.id}`),
      ]);
      setAllIngredients(Array.isArray(ingList) ? ingList : []);
      const rows = (Array.isArray(currentFormula) ? currentFormula : []).map((f) => ({
        ingredientId: f.ingredientId,
        qtyPerDish: String(Number(f.qtyPerDish)),
      }));
      setRecipeRows(rows);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Lỗi tải công thức món ăn');
    } finally {
      setRecipeLoading(false);
    }
  };

  const addRecipeRow = () => {
    const usedIds = new Set(recipeRows.map((r) => r.ingredientId));
    const nextIng =
      allIngredients.find((i) => !usedIds.has(i.id)) ?? allIngredients[0];
    if (!nextIng) {
      toast.error('Chưa có nguyên liệu nào trong kho');
      return;
    }
    setRecipeRows((prev) => [...prev, { ingredientId: nextIng.id, qtyPerDish: '0.1' }]);
  };

  const handleSaveRecipe = async () => {
    if (!recipeModal) return;
    const validItems = recipeRows
      .filter((r) => r.ingredientId && Number(r.qtyPerDish) > 0)
      .map((r) => ({
        ingredientId: r.ingredientId,
        qtyPerDish: Number(r.qtyPerDish),
      }));

    if (recipeRows.length > 0 && validItems.length !== recipeRows.length) {
      toast.error('Định lượng mỗi nguyên liệu phải lớn hơn 0');
      return;
    }

    setRecipeSaving(true);
    try {
      await fetchApi(`/admin/ingredients/dish/${recipeModal.id}`, {
        method: 'POST',
        body: JSON.stringify({ items: validItems }),
      });
      toast.success(`Đã lưu công thức định lượng cho "${recipeModal.name}"`);
      setRecipeModal(null);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Lỗi lưu công thức');
    } finally {
      setRecipeSaving(false);
    }
  };

  const availableCount = dishes.filter((d) => d.isAvailable).length;
  const outOfStockCount = dishes.length - availableCount;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200/80 text-emerald-700 flex items-center justify-center shrink-0">
            <UtensilsCrossed className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Quản Lý Thực Đơn Món Ăn
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 tabular-nums">
              {dishes.length} món ·{' '}
              <span className="text-emerald-700 font-semibold">{availableCount} đang bán</span> ·{' '}
              <span className="text-amber-600 font-semibold">{outOfStockCount} hết hàng</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <Link
            href="/menu"
            target="_blank"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl font-semibold text-xs sm:text-sm transition shadow-2xs"
          >
            <span>Xem thực đơn khách</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-60" />
          </Link>
          <button
            type="button"
            onClick={() => {
              resetCreateForm();
              setShowCreate(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-semibold text-xs sm:text-sm shadow-xs transition"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm món mới</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="flex gap-1 overflow-x-auto pb-1 lg:pb-0 scrollbar-none">
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
              selectedCategory === 'ALL'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            Tất cả danh mục
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedCategory(c.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
                selectedCategory === c.id
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        <div className="relative min-w-[260px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tên món ăn hoặc slug..."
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
      </div>

      {/* Dish table */}
      <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-16 bg-slate-100 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : filteredDishes.length === 0 ? (
          <div className="py-16 text-center flex flex-col items-center text-slate-400">
            <UtensilsCrossed className="w-9 h-9 text-slate-300 mb-2" />
            <p className="text-sm font-medium text-slate-600">Không tìm thấy món ăn nào</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50/90 border-b border-slate-200/80">
                <tr>
                  <th className="text-left px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Món ăn
                  </th>
                  <th className="text-left px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Danh mục
                  </th>
                  <th className="text-right px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Giá bán
                  </th>
                  <th className="text-center px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Độ cay
                  </th>
                  <th className="text-center px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Trạng thái
                  </th>
                  <th className="text-right px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDishes.map((d) => {
                  const thumb = getPrimaryDishImage(d);
                  return (
                    <tr key={d.id} className="hover:bg-slate-50/80 transition">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3.5">
                          <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-100 border border-slate-200/80 shrink-0 flex items-center justify-center">
                            {thumb ? (
                              <img
                                src={thumb}
                                alt={d.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <UtensilsCrossed className="w-5 h-5 text-slate-400" />
                            )}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900">{d.name}</p>
                            <span className="text-xs text-slate-400 font-mono">
                              /menu/{d.slug}
                            </span>
                            {d.tasteTags && (
                              <p className="text-xs text-amber-700 mt-0.5">{d.tasteTags}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        <span className="px-2.5 py-0.5 bg-slate-100 text-slate-700 rounded-md text-xs font-medium">
                          {d.category?.name || 'Chưa phân loại'}
                        </span>
                        {d.region && (
                          <span className="flex items-center gap-1 text-[11px] text-slate-400 mt-1">
                            <MapPin className="w-3 h-3 text-amber-600" />
                            {d.region.name}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-bold text-slate-900 tabular-nums">
                        {formatVnd(d.price)}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        {d.spicyLevel > 0 ? (
                          <span className="inline-flex items-center gap-0.5 text-orange-500">
                            {Array.from({ length: Math.min(d.spicyLevel, 3) }).map((_, i) => (
                              <Flame key={i} className="w-3.5 h-3.5 fill-orange-500" />
                            ))}
                          </span>
                        ) : (
                          <span className="text-slate-300 text-xs">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                              d.isAvailable
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            {d.isAvailable ? (
                              <>
                                <CheckCircle2 className="w-3 h-3" />
                                Còn món
                              </>
                            ) : (
                              <>
                                <AlertTriangle className="w-3 h-3" />
                                Hết món
                              </>
                            )}
                          </span>
                          {!d.isActive && (
                            <span className="text-[10px] text-slate-400">(Đã ẩn)</span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => toggleAvailability(d.id, d.isAvailable)}
                            className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition ${
                              d.isAvailable
                                ? 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                            }`}
                          >
                            {d.isAvailable ? 'Báo hết' : 'Mở bán'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openRecipe(d)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-semibold rounded-lg transition"
                          >
                            <ClipboardList className="w-3.5 h-3.5" />
                            <span>Công thức</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(d)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold rounded-lg transition"
                          >
                            <Pencil className="w-3.5 h-3.5 text-amber-600" />
                            <span>Sửa</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(d)}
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

      {/* Modal Thêm món */}
      <AnimatePresence>
        {showCreate && (
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto"
            onClick={() => !createLoading && setShowCreate(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2, ease: LUXURY_EASE }}
              className="bg-white border border-slate-200 rounded-2xl p-6 max-w-lg w-full shadow-2xl my-8 max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2">
                  <Plus className="w-5 h-5 text-emerald-700" />
                  <span>Thêm món ăn mới</span>
                </h3>
                <button
                  type="button"
                  disabled={createLoading}
                  onClick={() => setShowCreate(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tên món *
                  </label>
                  <input
                    type="text"
                    value={createName}
                    onChange={(e) => setCreateName(e.target.value)}
                    placeholder="VD: Cá Lóc Nướng Trui"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none"
                    autoFocus
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Giá bán (VND) *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      value={createPrice}
                      onChange={(e) => setCreatePrice(e.target.value)}
                      placeholder="VD: 120000"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Danh mục *
                    </label>
                    <select
                      value={createCategoryId}
                      onChange={(e) => setCreateCategoryId(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none bg-white"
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
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Vùng miền
                    </label>
                    <select
                      value={createRegionId}
                      onChange={(e) => setCreateRegionId(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none bg-white"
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
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Độ cay (0 - 3)
                    </label>
                    <select
                      value={createSpicy}
                      onChange={(e) => setCreateSpicy(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none bg-white"
                    >
                      <option value="0">Không cay (0)</option>
                      <option value="1">Cay nhẹ (1)</option>
                      <option value="2">Cay vừa (2)</option>
                      <option value="3">Cay nồng (3)</option>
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Hương vị đặc trưng
                  </label>
                  <input
                    type="text"
                    value={createTags}
                    onChange={(e) => setCreateTags(e.target.value)}
                    placeholder="VD: Đậm đà, thơm mùi rơm rạ"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mô tả chi tiết
                  </label>
                  <textarea
                    rows={3}
                    value={createDescription}
                    onChange={(e) => setCreateDescription(e.target.value)}
                    placeholder="Giới thiệu về món ăn, nguyên liệu đặc sản..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none"
                  />
                </div>
              </div>

              <div className="flex gap-2.5 mt-6">
                <button
                  type="button"
                  disabled={createLoading}
                  onClick={() => setShowCreate(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleCreate}
                  disabled={createLoading}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition disabled:opacity-50 shadow-xs"
                >
                  {createUploading
                    ? 'Đang tải ảnh lên...'
                    : createLoading
                      ? 'Đang thêm...'
                      : 'Thêm món ăn'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal Sửa món */}
      <AnimatePresence>
        {editModal && (
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto"
            onClick={() => !editLoading && setEditModal(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2, ease: LUXURY_EASE }}
              className="bg-white border border-slate-200 rounded-2xl p-6 max-w-lg w-full shadow-2xl my-8 max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between pb-3 border-b border-slate-100 mb-4">
                <div>
                  <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2">
                    <Pencil className="w-4 h-4 text-amber-600" />
                    <span>Chỉnh sửa món ăn</span>
                  </h3>
                  <p className="text-xs text-slate-400 font-mono mt-0.5">
                    /menu/{editModal.slug}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={editLoading}
                  onClick={() => setEditModal(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tên món *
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
                      Giá bán (VND) *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      value={editPrice}
                      onChange={(e) => setEditPrice(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Danh mục *
                    </label>
                    <select
                      value={editCategoryId}
                      onChange={(e) => setEditCategoryId(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none bg-white"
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
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Vùng miền
                    </label>
                    <select
                      value={editRegionId}
                      onChange={(e) => setEditRegionId(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none bg-white"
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
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Độ cay (0 - 3)
                    </label>
                    <select
                      value={editSpicy}
                      onChange={(e) => setEditSpicy(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none bg-white"
                    >
                      <option value="0">Không cay (0)</option>
                      <option value="1">Cay nhẹ (1)</option>
                      <option value="2">Cay vừa (2)</option>
                      <option value="3">Cay nồng (3)</option>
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Hương vị đặc trưng
                  </label>
                  <input
                    type="text"
                    value={editTags}
                    onChange={(e) => setEditTags(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mô tả chi tiết
                  </label>
                  <textarea
                    rows={3}
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none"
                  />
                </div>

                <div className="flex flex-wrap gap-4 pt-2">
                  <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={editIsAvailable}
                      onChange={(e) => setEditIsAvailable(e.target.checked)}
                      className="w-4 h-4 rounded accent-emerald-700"
                    />
                    <span>Còn hàng (có thể đặt món)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={editIsActive}
                      onChange={(e) => setEditIsActive(e.target.checked)}
                      className="w-4 h-4 rounded accent-emerald-700"
                    />
                    <span>Hiển thị trên thực đơn</span>
                  </label>
                </div>
              </div>

              <div className="flex gap-2.5 mt-6">
                <button
                  type="button"
                  disabled={editLoading}
                  onClick={() => setEditModal(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleEdit}
                  disabled={editLoading}
                  className="flex-1 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold transition disabled:opacity-50 shadow-xs"
                >
                  {editUploading
                    ? 'Đang tải ảnh lên...'
                    : editLoading
                      ? 'Đang lưu...'
                      : 'Lưu thay đổi'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal Công thức nguyên liệu */}
      <AnimatePresence>
        {recipeModal && (
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto"
            onClick={() => !recipeSaving && setRecipeModal(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2, ease: LUXURY_EASE }}
              className="bg-white border border-slate-200 rounded-2xl p-6 max-w-xl w-full shadow-2xl my-8 max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <div>
                  <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2">
                    <ClipboardList className="w-5 h-5 text-sky-600" />
                    <span>Công thức định lượng — {recipeModal.name}</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Hệ thống tự động trừ tồn kho theo định lượng này khi đơn hàng được xác nhận.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={recipeSaving}
                  onClick={() => setRecipeModal(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {recipeLoading ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  Đang tải công thức nguyên liệu...
                </div>
              ) : (
                <div className="space-y-3">
                  {recipeRows.length === 0 ? (
                    <div className="py-6 px-4 text-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-500">
                      Món này chưa có định lượng nguyên liệu. Bấm &ldquo;Thêm nguyên liệu&rdquo; để thiết lập trừ kho tự động.
                    </div>
                  ) : (
                    recipeRows.map((row, idx) => {
                      const selectedIng = allIngredients.find((i) => i.id === row.ingredientId);
                      return (
                        <div
                          key={idx}
                          className="flex flex-col sm:flex-row sm:items-center gap-2 p-2.5 rounded-xl border border-slate-200 bg-slate-50/60"
                        >
                          <select
                            value={row.ingredientId}
                            onChange={(e) =>
                              setRecipeRows((prev) =>
                                prev.map((r, i) =>
                                  i === idx ? { ...r, ingredientId: e.target.value } : r,
                                ),
                              )
                            }
                            className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500 outline-none"
                          >
                            {allIngredients.map((ing) => (
                              <option key={ing.id} value={ing.id}>
                                {ing.name} (tồn: {Number(ing.stockQty ?? 0)} {ing.unit})
                              </option>
                            ))}
                          </select>
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              step="0.01"
                              min="0.001"
                              value={row.qtyPerDish}
                              onChange={(e) =>
                                setRecipeRows((prev) =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, qtyPerDish: e.target.value } : r,
                                  ),
                                )
                              }
                              className="w-24 px-2.5 py-2 border border-slate-300 rounded-lg text-sm bg-white text-right tabular-nums focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500 outline-none"
                            />
                            <span className="text-xs font-medium text-slate-600 w-10">
                              {selectedIng?.unit || ''}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setRecipeRows((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 transition"
                              title="Xóa dòng"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}

                  <button
                    type="button"
                    onClick={addRecipeRow}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-dashed border-sky-300 bg-sky-50/50 hover:bg-sky-50 text-sky-700 text-xs font-semibold transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Thêm nguyên liệu</span>
                  </button>
                </div>
              )}

              <div className="flex gap-2.5 mt-6">
                <button
                  type="button"
                  disabled={recipeSaving}
                  onClick={() => setRecipeModal(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleSaveRecipe}
                  disabled={recipeSaving || recipeLoading}
                  className="flex-1 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold transition disabled:opacity-50 shadow-xs"
                >
                  {recipeSaving ? 'Đang lưu...' : 'Lưu công thức'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Confirm xóa */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Xóa món ăn"
        message={`Bạn có chắc muốn xóa món "${deleteTarget?.name}"? Hành động này không thể hoàn tác.`}
        confirmText="Xóa món ăn"
        variant="danger"
        theme="light"
        loading={deleteLoading}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
