import { Spinner } from '../../components/ui/spinner';

export default function CustomerLoading() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-12 min-h-[50vh]">
      <Spinner size="lg" label="Đang chuẩn bị mâm cỗ..." />
    </div>
  );
}

