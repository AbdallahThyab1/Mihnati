import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { read, rpc, useRows } from '../data';
import { Button, Card, Field, Label, useAction, useUI } from '../ui';
import { Status } from '../State';
type Service = { id: string; title: string; price_range: string | null };
export function useCatalog(id: string) {
  return useRows<Service>(
    id,
    () =>
      read(
        supabase.from('craftsman_services').select('id,title,price_range').eq('craftsman_id', id)
          .eq('is_active', true).order('created_at').limit(12),
      ),
  );
}
export function Catalog(
  { id, edit = false, refresh }: { id: string; edit?: boolean; refresh?: () => void },
) {
  const { t } = useUI(), data = useCatalog(id), { run, notice, busy } = useAction();
  const [title, T] = useState(''), [price, P] = useState(''), [open, O] = useState(false);
  const save = (items: Omit<Service, 'id'>[]) =>
    run(async () => {
      await rpc('save_catalog', {
        target: id,
        items: items.map(({ title, price_range }) => ({ title, price_range })),
      });
      T('');
      P('');
      data.reload();
      refresh?.();
    });
  if (data.error) return <Status data={data} />;
  return (
    <>
      {edit && <Button title={t('إدارة قائمة الخدمات', 'Manage catalog')} on={() => O(!open)} />}
      {(!edit || open) && (
        <>
          {edit && (
            <Label muted>
              {t(
                'أي تغيير يعيد النشاط للمراجعة ويخفيه مؤقتًا.',
                'A change hides the listing pending a new review.',
              )}
            </Label>
          )}
          {data.rows.map((row) => (
            <Card key={row.id}>
              <Label bold>{row.title}</Label>
              <Label>{row.price_range}</Label>
              {edit && (
                <Button
                  title={t('حذف وإعادة التقديم', 'Remove and resubmit')}
                  disabled={busy}
                  on={() => save(data.rows.filter((v) => v.id !== row.id))}
                />
              )}
            </Card>
          ))}
          {edit && (
            <>
              <Field
                value={title}
                onChangeText={T}
                maxLength={100}
                placeholder={t('خدمة إضافية لمدة ساعة', 'Additional one-hour service')}
              />
              <Field
                value={price}
                onChangeText={P}
                maxLength={100}
                placeholder={t('السعر بالشيكل', 'Price in ILS')}
              />
              <Button
                title={t('إضافة وإعادة التقديم', 'Add and resubmit')}
                disabled={busy || title.trim().length < 2 || data.loading || data.rows.length >= 12}
                on={() => save([...data.rows, { title, price_range: price }])}
              />
              {notice}
            </>
          )}
        </>
      )}
    </>
  );
}
