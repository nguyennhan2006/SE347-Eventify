import { Compass, TriangleAlert } from 'lucide-react';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/misc';

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20">
      <title>Không tìm thấy trang · Eventify</title>
      <EmptyState
        icon={Compass}
        title="Trang này không tồn tại"
        description="Có thể đường dẫn đã cũ hoặc gõ nhầm. Thử tìm sự kiện từ trang Khám phá."
        action={<ButtonLink to="/explore">Đi tới Khám phá</ButtonLink>}
      />
    </div>
  );
}

/** Shown when a route throws while rendering (instead of a blank screen). */
export function RouteErrorPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20">
      <EmptyState
        icon={TriangleAlert}
        title="Đã có lỗi xảy ra"
        description="Trang gặp sự cố ngoài dự kiến. Tải lại trang hoặc quay về trang chủ."
        action={<ButtonLink to="/">Về trang chủ</ButtonLink>}
      />
    </div>
  );
}
