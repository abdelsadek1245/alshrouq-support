// ============================================
// AlShrouq Express — Status Mapping
// Based on: https://documenter.getpostman.com/view/11012879/2sB2iwFENo
// ============================================

// Order Status mapping (from AlShrouq API docs)
const ORDER_STATUSES = {
  1:  { en: 'Order Created',              ar: 'تم إنشاء الطلب' },
  2:  { en: 'Pending Driver Acceptance',   ar: 'بانتظار قبول المندوب' },
  4:  { en: 'Pending Preparation',         ar: 'بانتظار التحضير' },
  16: { en: 'Arrived to Pickup',           ar: 'وصل لنقطة الاستلام' },
  6:  { en: 'Order Picked Up',             ar: 'تم استلام الطلب' },
  8:  { en: 'Arrived to Dropoff',          ar: 'وصل لنقطة التسليم' },
  9:  { en: 'Order Delivered',             ar: 'تم توصيل الطلب' },
  10: { en: 'Order Cancelled',             ar: 'تم إلغاء الطلب' },
  17: { en: 'Driver Accepted',             ar: 'المندوب قبل الطلب' },
  21: { en: 'Cancellation Processing',     ar: 'جاري معالجة الإلغاء' },
};

function getStatusText(statusId, lang = 'ar') {
  const s = ORDER_STATUSES[statusId];
  return s ? s[lang] : `Unknown (${statusId})`;
}

module.exports = { ORDER_STATUSES, getStatusText };
