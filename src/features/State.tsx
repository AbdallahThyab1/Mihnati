import { AlertCircle, Inbox } from 'lucide-react-native';
import { ActivityIndicator, View } from 'react-native';
import { router } from 'expo-router';
import { Button, Label, Page, useUI } from './ui';
import { useAuth } from '../context/AuthContext';
export function Status(
  { data }: { data: { error?: boolean; loading: boolean; rows: unknown[]; reload: () => void } },
) {
  const { t, c } = useUI();
  return data.loading ? <ActivityIndicator color={c.accent} /> : data.error
    ? (
      <Button
        icon={<AlertCircle color={c.accent} size={18} />}
        title={t('تعذّر التحميل · أعد المحاولة', 'Load failed · Retry')}
        on={data.reload}
      />
    )
    : !data.rows.length
    ? (
      <View
        style={{
          alignItems: 'center',
          padding: 24,
          gap: 9,
          borderRadius: 18,
          borderStyle: 'dashed',
          borderColor: c.stroke,
          borderWidth: 1,
        }}
      >
        <Inbox color={c.accent} size={26} />
        <Label muted>{t('لا توجد عناصر لعرضها', 'Nothing to show yet')}</Label>
      </View>
    )
    : null;
}
export function Guard({ children }: React.PropsWithChildren) {
  const { user, loading } = useAuth(), { t, c } = useUI();
  return user ? <>{children}</> : (
    <Page title={t('سجّل دخولك للمتابعة', 'Sign in to continue')}>
      {loading
        ? <ActivityIndicator color={c.accent} />
        : <Button primary title={t('حسابي', 'Account')} on={() => router.push('/account')} />}
    </Page>
  );
}
