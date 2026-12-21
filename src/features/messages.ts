const states: Record<string, [string, string]> = {
  draft: ['مسودة', 'Draft'],
  submitted: ['قيد المراجعة', 'Under review'],
  published: ['منشور', 'Published'],
  rejected: ['مرفوض', 'Rejected'],
  suspended: ['موقوف', 'Suspended'],
  approved: ['مقبول', 'Approved'],
  pending: ['قيد الانتظار', 'Pending'],
  hidden: ['مخفي', 'Hidden'],
  legacy: ['سابق', 'Historical'],
  confirmed: ['تأكيد حجز', 'Booking confirmed'],
  completed: ['اكتملت الخدمة', 'Service completed'],
  cancelled: ['أُلغي الحجز', 'Booking cancelled'],
  reminder: ['تذكير بالخدمة', 'Service reminder'],
  Listings: ['طلبات النشر', 'Listings'],
  Reviews: ['التقييمات', 'Reviews'],
  Issues: ['طلبات الدعم', 'Issues'],
  Published: ['الأنشطة المنشورة', 'Published'],
  Suspended: ['الأنشطة الموقوفة', 'Suspended'],
  Audit: ['سجل القرارات', 'Audit'],
  resolve: ['إغلاق الطلب', 'Resolve'],
};
export function localState(key: string, t: (ar: string, en: string) => string) {
  const pair = states[key];
  return pair ? t(...pair) : key;
}
