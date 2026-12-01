import { Loader2 } from 'lucide-react';

export default function AdminLoading() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-12 min-h-[55vh] gap-3">
      <Loader2 className="w-7 h-7 text-emerald-700 animate-spin" />
      <p className="text-sm font-medium text-slate-500">Đang tải dữ liệu quản trị...</p>
    </div>
  );
}
