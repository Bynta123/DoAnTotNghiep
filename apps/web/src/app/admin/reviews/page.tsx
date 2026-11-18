'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../../../context/auth-context';
import { formatDateTime } from '../../../lib/format';
import { fetchApi } from '../../../lib/api-client';
import { useToast } from '../../../components/ui/toast';
import { StatusBadge } from '../../../components/status-badge';

interface Review {
  id: string;
  dishId: string;
  dish?: { name: string };
  customerId: string;
  customer?: { fullName: string; email?: string };
  rating: number;
  comment: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'VISIBLE' | 'HIDDEN';
  adminReply: string | null;
  createdAt: string;
}

export default function AdminReviewsPage() {
  const { user, isLoading } = useAuth();
  const appToast = useToast();

  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>('PENDING');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Reply modal
  const [replyModal, setReplyModal] = useState<Review | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyLoading, setReplyLoading] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const load = async () => {
    setLoading(true);
    try {
      const data = await fetchApi<Review[]>(
        `/reviews/admin/all${filterStatus !== 'ALL' ? `?status=${filterStatus}` : ''}`,
      );
      setReviews(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'ADMIN') load();
  }, [user, filterStatus]);

  if (isLoading || !user || user.role !== 'ADMIN') return null;

  const handleModerate = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    setActionLoading(id + status);
    try {
      await fetchApi(`/reviews/admin/${id}/moderate`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      showToast(status === 'APPROVED' ? '✅ Đã duyệt đánh giá' : '❌ Đã từ chối đánh giá');
      await load();
    } catch (err: any) {
      appToast.error(err instanceof Error ? err.message : 'Không thể cập nhật đánh giá');
    } finally {
      setActionLoading(null);
    }
  };

  const handleReply = async () => {
    if (!replyModal || !replyText.trim()) return;
    setReplyLoading(true);
    try {
      await fetchApi(`/reviews/admin/${replyModal.id}/reply`, {
        method: 'POST',
        body: JSON.stringify({ reply: replyText.trim() }),
      });
      showToast('✅ Đã gửi phản hồi!');
      setReplyModal(null);
      setReplyText('');
      await load();
    } catch (err: any) {
      appToast.error(err instanceof Error ? err.message : 'Lỗi gửi phản hồi');
    } finally {
      setReplyLoading(false);
    }
  };

  const pendingCount = reviews.filter((r) => r.status === 'PENDING').length;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Toast */}
      {toast && (
        <div className="fixed top-4 right-4 z-50 bg-emerald-700 text-white px-5 py-3 rounded-xl shadow-lg text-sm font-medium">
          {toast}
        </div>
      )}

      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-display font-bold text-river-900">
            ⭐ Quản lý đánh giá món ăn
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Kiểm duyệt và phản hồi đánh giá của khách hàng
          </p>
        </div>

        {/* Status tabs */}
        <div className="flex flex-wrap gap-1 bg-white p-1 rounded-xl shadow-sm border border-gray-200">
          {[
            { key: 'PENDING', label: '⏳ Chờ duyệt', urgent: true },
            { key: 'APPROVED', label: '✅ Đã duyệt', urgent: false },
            { key: 'REJECTED', label: '❌ Đã từ chối', urgent: false },
            { key: 'ALL', label: '📋 Tất cả', urgent: false },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilterStatus(tab.key)}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition ${
                filterStatus === tab.key
                  ? 'bg-river-800 text-white shadow'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Reviews grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-44 bg-gray-200 rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : reviews.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center text-gray-400 shadow-sm border border-gray-200">
            <p className="text-4xl mb-2">⭐</p>
            <p>Không có đánh giá nào</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reviews.map((review) => (
              <div
                key={review.id}
                className={`bg-white rounded-2xl shadow-sm border p-5 space-y-3 ${
                  review.status === 'PENDING' ? 'border-amber-300' : 'border-gray-200'
                }`}
              >
                {/* Header */}
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-bold text-gray-900">
                      {review.dish?.name || 'Món ăn'}
                    </p>
                    <p className="text-xs text-gray-500">{review.customer?.fullName || 'Khách hàng'}</p>
                  </div>
                  <StatusBadge type="review" status={review.status} />
                </div>

                {/* Rating */}
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <span
                      key={star}
                      className={`text-lg ${star <= review.rating ? 'text-yellow-400' : 'text-gray-200'}`}
                    >
                      ★
                    </span>
                  ))}
                  <span className="text-sm text-gray-500 ml-1">{review.rating}/5</span>
                </div>

                {/* Comment */}
                <p className="text-sm text-gray-700 bg-gray-50 p-3 rounded-xl">
                  "{review.comment}"
                </p>

                {/* Admin reply */}
                {review.adminReply && (
                  <div className="text-xs text-river-700 bg-river-50 p-2 rounded-lg border border-river-200">
                    <span className="font-semibold">💬 Phản hồi: </span>
                    {review.adminReply}
                  </div>
                )}

                {/* Date */}
                <p className="text-xs text-gray-400">
                  {formatDateTime(review.createdAt)}
                </p>

                {/* Actions */}
                <div className="flex flex-wrap gap-2 pt-1 border-t border-gray-100">
                  {review.status === 'PENDING' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleModerate(review.id, 'APPROVED')}
                        disabled={actionLoading === review.id + 'APPROVED'}
                        className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition disabled:opacity-50"
                      >
                        ✅ Duyệt
                      </button>
                      <button
                        type="button"
                        onClick={() => handleModerate(review.id, 'REJECTED')}
                        disabled={actionLoading === review.id + 'REJECTED'}
                        className="flex-1 py-1.5 bg-red-100 hover:bg-red-200 text-red-700 text-xs font-semibold rounded-lg transition"
                      >
                        ❌ Từ chối
                      </button>
                    </>
                  )}
                  {review.status === 'APPROVED' && (
                    <button
                      type="button"
                      onClick={() => {
                        setReplyModal(review);
                        setReplyText(review.adminReply || '');
                      }}
                      className="flex-1 py-1.5 bg-sky-100 hover:bg-sky-200 text-sky-800 text-xs font-semibold rounded-lg transition"
                    >
                      💬 {review.adminReply ? 'Sửa phản hồi' : 'Phản hồi'}
                    </button>
                  )}
                  {review.status === 'APPROVED' && (
                    <button
                      type="button"
                      onClick={() => handleModerate(review.id, 'REJECTED')}
                      className="py-1.5 px-3 bg-gray-100 hover:bg-gray-200 text-gray-600 text-xs font-semibold rounded-lg transition"
                    >
                      Thu hồi
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Reply modal */}
      {replyModal && (
        <div
          className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
          onClick={() => setReplyModal(null)}
        >
          <div
            className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-bold text-river-900 text-lg mb-1">💬 Phản hồi đánh giá</h3>
            <p className="text-sm text-gray-500 mb-4">
              {replyModal.customer?.fullName} đánh giá <strong>{replyModal.dish?.name}</strong>:{' '}
              <em>"{replyModal.comment}"</em>
            </p>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                Nội dung phản hồi của nhà hàng
              </label>
              <textarea
                rows={4}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-river-400 outline-none"
                placeholder="Cảm ơn bạn đã đánh giá! Chúng tôi sẽ..."
                autoFocus
              />
            </div>
            <div className="flex gap-2 mt-4">
              <button
                type="button"
                onClick={() => setReplyModal(null)}
                className="flex-1 py-2 rounded-lg border border-gray-300 text-sm text-gray-600"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleReply}
                disabled={replyLoading || !replyText.trim()}
                className="flex-1 py-2 rounded-lg bg-river-700 hover:bg-river-800 text-white text-sm font-semibold transition disabled:opacity-50"
              >
                {replyLoading ? 'Đang gửi...' : 'Gửi phản hồi'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
