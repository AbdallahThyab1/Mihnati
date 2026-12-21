import { supabase as db } from '../lib/supabase';
import { Card, Label, Page, useUI } from '../features/ui';
import { read, useRows } from '../features/data';
import { useAuth } from '../context/AuthContext';
import { Guard, Status } from '../features/State';
export default function Pro() {
  const { t } = useUI(), { user } = useAuth();
  const data = useRows<{ plan: string; state: string; expires_at: string }>(
    user?.id ?? '',
    () => read(db.from('subscriptions').select('plan,state,expires_at')),
    !!user,
  );
  const history = useRows<
    { id: string; currency: string; minor: number; state: string; refunded: number }
  >(
    user?.id ?? '',
    () =>
      read(
        db.from('receipts').select('id,currency,minor,state,refunded').order('created_at', {
          ascending: false,
        }).limit(50),
      ),
    !!user,
  );
  return (
    <Guard>
      <Page title='Mihnati Pro'>
        <Card>
          <Label>
            {t(
              'الدفع والاشتراكات الجديدة غير متاحة حاليًا.',
              'Payments and new subscriptions are unavailable.',
            )}
          </Label>
          <Status data={data} />
          {data.rows.map((s) => (
            <Label key={s.plan}>{s.plan} · {s.state} · {s.expires_at.slice(0, 10)}</Label>
          ))}
        </Card>
        <Label bold>{t('سجل الفواتير', 'Billing history')}</Label>
        <Status data={history} />
        {history.rows.map((r) => (
          <Label key={r.id}>
            {r.state} · {r.minor - r.refunded} {r.currency} {t('بالوحدات الصغرى', 'minor units')}
          </Label>
        ))}
      </Page>
    </Guard>
  );
}
