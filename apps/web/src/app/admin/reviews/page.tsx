'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  CheckCircle2,
  MessageSquare,
  Star,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../../context/auth-context';
import { formatDateTime } from '../../../lib/format';
import { fetchApi } from '../../../lib/api-client';
import { useToast } from '../../../components/ui/toast';
import { LUXURY_EASE } from '../../../components/motion/PageTransition';
import { REVIEW_STATUS_LABEL } from '../../../lib/status';

interface Review {
  id: string;
  target?: 'DISH' | 'STORE';
  dishId: string | null;
  dish?: { name: string } | null;
  userId?: string;
  customerId?: string;
  user?: { fullName: string; email?: string } | null;
  customer?: { fullName: string; email?: string } | null;
  rating: number;
  comment: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'VISIBLE' | 'HIDDEN';
  adminReply: string | null;
  createdAt: string;
}

const REVIEW_STATUS_LIGHT: Record<Review['status'], string> = {
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
  APPROVED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  VISIBLE: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  REJECTED: 'bg-rose-50 text-rose-800 border-rose-200',
  HIDDEN: 'bg-slate-100 text-slate-600 border-slate-200',
};

export default function AdminReviewsPage() {
  const { user, isLoading } = useAuth();
  const appToast = useToast();

  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<'PENDING' | 'VISIBLE' | 'HIDDEN' | 'ALL'>('PENDING');
  const [filterTarget, setFilterTarget] = useState<'ALL' | 'STORE' | 'DISH'>('ALL');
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
      const params = new URLSearchParams();
      if (filterStatus !== 'ALL') params.set('status', filterStatus);
      if (filterTarget !== 'ALL') params.set('target', filterTarget);
      const qs = params.toString();
      const data = await fetchApi<Review[]>(
        `/reviews/admin/all${qs ? `?${qs}` : ''}`,
      );
      setReviews(Array.isArray(data) ? data : []);
    } catch (err) {
      appToast.error(
        err instanceof Error ? err.message : 'Không thể tải danh sách đánh giá',
      );
      setReviews([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'ADMIN') load();
  }, [user, filterStatus, filterTarget]);

  if (isLoading || !user || user.role !== 'ADMIN') return null;

  const handleModerate = async (id: string, status: 'VISIBLE' | 'HIDDEN') => {
    setActionLoading(id + status);
    try {
      await fetchApi(`/reviews/admin/${id}/moderate`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      showToast(status === 'VISIBLE' ? 'Đã duyệt hiển thị đánh giá' : 'Đã ẩn / từ chối đánh giá');
      await load();
    } catch (err: unknown) {
      appToast.error(
        err instanceof Error ? err.message : 'Không thể cập nhật đánh giá',
      );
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
      showToast('Đã gửi phản hồi thành công!');
      setReplyModal(null);
      setReplyText('');
      await load();
    } catch (err: unknown) {
      appToast.error(err instanceof Error ? err.message : 'Lỗi gửi phản hồi');
    } finally {
      setReplyLoading(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6 font-sans">
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="fixed top-20 right-6 z-50 bg-emerald-700 text-white px-4 py-3 rounded-xl shadow-lg text-sm font-medium flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-200" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="flex items-start gap-3.5">
        <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200/80 text-amber-600 flex items-center justify-center shrink-0">
          <Star className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Kiểm Duyệt Đánh Giá Món Ăn
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Phê duyệt nhận xét và gửi phản hồi chính thức từ nhà hàng Hương Quê
          </p>
        </div>
      </div>

      {/* Status & Target tabs */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="bg-white p-2 rounded-2xl shadow-xs border border-slate-200/80 flex flex-wrap gap-1 w-fit">
          {(
            [
              { key: 'PENDING', label: 'Chờ duyệt' },
              { key: 'VISIBLE', label: 'Đã duyệt' },
              { key: 'HIDDEN', label: 'Đã ẩn / Từ chối' },
              { key: 'ALL', label: 'Tất cả' },
            ] as const
          ).map((tab) => {
            const active = filterStatus === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilterStatus(tab.key)}
                className={`relative px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                  active ? 'text-white' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="reviews-tab-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-emerald-700 shadow-xs"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="bg-white p-2 rounded-2xl shadow-xs border border-slate-200/80 flex flex-wrap gap-1 w-fit">
          {(
            [
              { key: 'ALL', label: 'Mọi loại' },
              { key: 'STORE', label: 'Đánh giá cửa hàng' },
              { key: 'DISH', label: 'Đánh giá món ăn' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilterTarget(tab.key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                filterTarget === tab.key
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Reviews grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-44 bg-white border border-slate-200 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : reviews.length === 0 ? (
        <div className="bg-white rounded-2xl p-14 text-center text-slate-400 shadow-xs border border-slate-200/80 flex flex-col items-center">
          <Star className="w-9 h-9 text-slate-300 mb-2" />
          <p className="text-sm font-medium text-slate-600">Không có đánh giá nào</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reviews.map((review) => {
            const reviewerName =
              review.user?.fullName || review.customer?.fullName || 'Khách hàng';
            const isApproved =
              review.status === 'VISIBLE' || review.status === 'APPROVED';
            const isHidden =
              review.status === 'HIDDEN' || review.status === 'REJECTED';

            return (
              <article
                key={review.id}
                className={`bg-white rounded-2xl shadow-xs border p-5 space-y-3.5 transition hover:shadow-md ${
                  review.status === 'PENDING' ? 'border-amber-300' : 'border-slate-200/80'
                }`}
              >
                <div className="flex justify-between items-start gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-slate-900">
                        {review.target === 'STORE' || !review.dishId
                          ? 'Đánh giá cửa hàng Hương Quê'
                          : review.dish?.name || 'Đánh giá món ăn'}
                      </p>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          review.target === 'STORE' || !review.dishId
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-sky-50 text-sky-700'
                        }`}
                      >
                        {review.target === 'STORE' || !review.dishId
                          ? 'Cửa hàng'
                          : 'Món ăn'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {reviewerName} ·{' '}
                      <span className="tabular-nums">{formatDateTime(review.createdAt)}</span>
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border shrink-0 ${REVIEW_STATUS_LIGHT[review.status]}`}
                  >
                    {REVIEW_STATUS_LABEL[review.status] || review.status}
                  </span>
                </div>

                {/* Rating */}
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`w-4 h-4 ${
                        star <= review.rating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-200'
                      }`}
                    />
                  ))}
                  <span className="text-xs font-semibold text-slate-500 ml-1.5 tabular-nums">
                    {review.rating}/5
                  </span>
                </div>

                {/* Comment */}
                {review.comment ? (
                  <p className="text-sm text-slate-700 bg-slate-50 border border-slate-100 p-3.5 rounded-xl leading-relaxed">
                    &ldquo;{review.comment}&rdquo;
                  </p>
                ) : (
                  <p className="text-xs text-slate-400 italic">Khách hàng không để lại bình luận</p>
                )}

                {/* Admin reply */}
                {review.adminReply && (
                  <div className="text-xs text-emerald-900 bg-emerald-50 p-3 rounded-xl border border-emerald-200/80 flex items-start gap-2">
                    <MessageSquare className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold">Phản hồi Hương Quê: </span>
                      {review.adminReply}
                    </div>
                  </div>
                )}

                {/* Actions */}
                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                  {review.status === 'PENDING' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleModerate(review.id, 'VISIBLE')}
                        disabled={actionLoading === review.id + 'VISIBLE'}
                        className="flex-1 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-xl transition disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Duyệt hiển thị</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleModerate(review.id, 'HIDDEN')}
                        disabled={actionLoading === review.id + 'HIDDEN'}
                        className="flex-1 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold rounded-xl transition inline-flex items-center justify-center gap-1.5"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Ẩn / Từ chối</span>
                      </button>
                    </>
                  )}
                  {isApproved && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setReplyModal(review);
                          setReplyText(review.adminReply || '');
                        }}
                        className="flex-1 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold rounded-xl transition inline-flex items-center justify-center gap-1.5"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{review.adminReply ? 'Sửa phản hồi' : 'Phản hồi khách'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleModerate(review.id, 'HIDDEN')}
                        disabled={actionLoading === review.id + 'HIDDEN'}
                        className="py-2 px-3.5 bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold rounded-xl transition disabled:opacity-50"
                      >
                        Ẩn đánh giá
                      </button>
                    </>
                  )}
                  {isHidden && (
                    <button
                      type="button"
                      onClick={() => handleModerate(review.id, 'VISIBLE')}
                      disabled={actionLoading === review.id + 'VISIBLE'}
                      className="flex-1 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold rounded-xl transition disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Khôi phục hiển thị</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Reply modal */}
      <AnimatePresence>
        {replyModal && (
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
            onClick={() => setReplyModal(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2, ease: LUXURY_EASE }}
              className="bg-white border border-slate-200 rounded-2xl p-6 max-w-md w-full shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
                <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-emerald-700" />
                  <span>Phản hồi đánh giá</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setReplyModal(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200/80 rounded-xl p-3 mb-4 leading-relaxed">
                <strong className="text-slate-800">
                  {replyModal.user?.fullName || replyModal.customer?.fullName || 'Khách hàng'}
                </strong>{' '}
                đánh giá{' '}
                <strong className="text-slate-800">
                  {replyModal.dish?.name || 'đơn hàng'}
                </strong>
                {replyModal.comment ? (
                  <>
                    : <em>&ldquo;{replyModal.comment}&rdquo;</em>
                  </>
                ) : null}
              </p>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nội dung phản hồi của nhà hàng
                </label>
                <textarea
                  rows={4}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none"
                  placeholder="Cảm ơn bạn đã thưởng thức và góp ý cho Hương Quê..."
                  autoFocus
                />
              </div>
              <div className="flex gap-2.5 mt-4">
                <button
                  type="button"
                  onClick={() => setReplyModal(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleReply}
                  disabled={replyLoading || !replyText.trim()}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition disabled:opacity-50"
                >
                  {replyLoading ? 'Đang gửi...' : 'Gửi phản hồi'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
