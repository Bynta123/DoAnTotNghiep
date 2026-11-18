'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../../context/auth-context';
import { fetchApi } from '../../../lib/api-client';
import { formatVnd } from '../../../lib/format';
import type { PaginatedDishes } from '../../../lib/menu-types';

export default function AdminDishesPage() {
  const { user, isLoading } = useAuth();
  const [data, setData] = useState<PaginatedDishes | null>(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchApi<PaginatedDishes>(
        '/admin/dishes?limit=50&page=1',
      );
      setData(res);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Lỗi tải danh sách');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'ADMIN') {
      load();
    }
  }, [user, isLoading, load]);

  const toggleAvailability = async (id: string, current: boolean) => {
    setMsg(null);
    try {
      await fetchApi(`/dishes/${id}/availability`, {
        method: 'PATCH',
        body: JSON.stringify({ isAvailable: !current }),
      });
      setMsg('Đã cập nhật trạng thái món');
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Cập nhật thất bại');
    }
  };

  if (isLoading || !user || user.role !== 'ADMIN') {
    return null;
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-gray-900">Quản lý món ăn</h1>
          <p className="text-sm text-gray-500 opacity-90">
            Phase 2 — bật/tắt còn hàng (CRUD đầy đủ qua API)
          </p>
        </div>
        <Link
          href="/menu"
          className="text-sm bg-gray-100 px-4 py-2 rounded-lg border border-gray-200 hover:bg-gray-200 transition"
        >
          Xem thực đơn khách
        </Link>
      </div>

      {msg && (
        <p className="mb-4 text-sm bg-river-50 text-river-800 px-4 py-2 rounded-lg border border-river-100">
          {msg}
        </p>
      )}

      <div className="bg-white rounded-2xl shadow-lg overflow-hidden border border-river-100">
          {loading ? (
            <p className="p-8 text-river-500">Đang tải...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-river-50 text-river-800 uppercase text-xs">
                  <tr>
                    <th className="px-4 py-3">Tên món</th>
                    <th className="px-4 py-3">Giá</th>
                    <th className="px-4 py-3">Còn hàng</th>
                    <th className="px-4 py-3">Hiển thị</th>
                    <th className="px-4 py-3">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {data?.items.map((d) => (
                    <tr key={d.id} className="border-t border-river-100">
                      <td className="px-4 py-3 font-medium text-river-900">
                        {d.name}
                        <span className="block text-xs text-river-500 font-normal">
                          /menu/{d.slug}
                        </span>
                      </td>
                      <td className="px-4 py-3">{formatVnd(d.price)}</td>
                      <td className="px-4 py-3">
                        {d.isAvailable ? (
                          <span className="text-green-700">Có</span>
                        ) : (
                          <span className="text-wood-700">Hết</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {d.isActive ? 'Đang bán' : 'Đã ẩn'}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() =>
                            toggleAvailability(d.id, d.isAvailable)
                          }
                          className="text-river-700 underline hover:text-river-900"
                        >
                          {d.isAvailable ? 'Đánh dấu hết' : 'Mở bán lại'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {data && data.items.length === 0 && (
                <p className="p-8 text-center text-river-500">
                  Chưa có món — chạy seed Phase 2
                </p>
              )}
            </div>
          )}
        </div>
      </div>
  );
}
