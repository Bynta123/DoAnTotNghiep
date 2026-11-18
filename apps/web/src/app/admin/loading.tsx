import { Spinner } from '../../components/ui/spinner';

export default function AdminLoading() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-12 min-h-[50vh]">
      <Spinner size="lg" label="Đang tải dữ liệu quản trị..." />
    </div>
  );
}

