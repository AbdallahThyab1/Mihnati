import { router } from 'expo-router';
import { Button, Page, useUI } from '../features/ui';
export default function Missing() {
  const { t } = useUI();
  return (
    <Page title={t('الصفحة غير موجودة', 'Page unavailable')}>
      <Button title={t('استكشف', 'Explore')} on={() => router.replace('/')} />
    </Page>
  );
}
