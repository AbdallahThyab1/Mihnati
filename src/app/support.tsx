import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import { Button, Card, Field, Label, Page, useAction, useUI } from '../features/ui';
import { supabase } from '../lib/supabase';
import { read } from '../features/data';
export default function Support() {
  const { kind = 'support', id } = useLocalSearchParams<{ kind?: string; id?: string }>(),
    { user } = useAuth(),
    { t } = useUI(),
    [body, B] = useState(''),
    { run, notice, busy } = useAction();
  return (
    <Page title={t('الدعم والخصوصية', 'Help & privacy')}>
      <Card>
        <Label>
          {t(
            'الموقع اختياري. بيانات التواصل العامة ظاهرة للجميع. شارك عنوانك فقط مع مقدم الخدمة الذي تختاره.',
            'Location is optional. Public contact details are visible to everyone. Share your address only with your chosen provider.',
          )}
        </Label>
        <Label muted>
          {t(
            'نصوص الخصوصية والشروط ووسائل الاتصال قيد الاعتماد.',
            'Privacy policy, terms and contact channels await approval.',
          )}
        </Label>
        {kind === 'delete' && (
          <Label bold>
            {t(
              'طلب حذف للمراجعة. لن يُحذف حسابك فورًا.',
              'Deletion request for review. Your account will remain active for now.',
            )}
          </Label>
        )}
        {user
          ? (
            <>
              <Field
                multiline
                maxLength={850}
                value={body}
                onChangeText={B}
                placeholder={t('اكتب طلبك هنا', 'Describe your request')}
              />
              <Button
                primary
                disabled={busy || !body.trim()}
                title={t('إرسال', 'Submit')}
                on={() =>
                  run(async () => {
                    await read(
                      supabase.from('issues').insert({ kind, body: (id ? id + ' ' : '') + body }),
                    );
                    B('');
                  }, t('تم إرسال الطلب', 'Request sent'))}
              />
              {notice}
            </>
          )
          : (
            <Button
              title={t('سجّل دخولك لإرسال طلب', 'Sign in to submit a request')}
              on={() => router.push('/account')}
            />
          )}
      </Card>
    </Page>
  );
}
