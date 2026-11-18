import {
  ORDER_STATUS_COLOR,
  ORDER_STATUS_LABEL,
  RESERVATION_STATUS_COLOR,
  RESERVATION_STATUS_LABEL,
  REVIEW_STATUS_COLOR,
  REVIEW_STATUS_LABEL,
  DELIVERY_STATUS_COLOR,
  DELIVERY_STATUS_LABEL,
  PAYMENT_STATUS_COLOR,
  PAYMENT_STATUS_LABEL,
  type OrderStatus,
  type ReservationStatus,
  type ReviewStatus,
  type DeliveryStatus,
  type PaymentStatus,
} from '../lib/status';

type BadgeType = 'order' | 'reservation' | 'review' | 'delivery' | 'payment';

interface StatusBadgeProps {
  type: BadgeType;
  status: string;
  className?: string;
}

export function StatusBadge({ type, status, className = '' }: StatusBadgeProps) {
  let label = status;
  let color = 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30';

  if (type === 'order') {
    const s = status as OrderStatus;
    label = ORDER_STATUS_LABEL[s] || status;
    color = ORDER_STATUS_COLOR[s] || color;
  } else if (type === 'reservation') {
    const s = status as ReservationStatus;
    label = RESERVATION_STATUS_LABEL[s] || status;
    color = RESERVATION_STATUS_COLOR[s] || color;
  } else if (type === 'review') {
    const s = status as ReviewStatus;
    label = REVIEW_STATUS_LABEL[s] || status;
    color = REVIEW_STATUS_COLOR[s] || color;
  } else if (type === 'delivery') {
    const s = status as DeliveryStatus;
    label = DELIVERY_STATUS_LABEL[s] || status;
    color = DELIVERY_STATUS_COLOR[s] || color;
  } else if (type === 'payment') {
    const s = status as PaymentStatus;
    label = PAYMENT_STATUS_LABEL[s] || status;
    color = PAYMENT_STATUS_COLOR[s] || color;
  }

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${color} ${className}`}
    >
      {label}
    </span>
  );
}

