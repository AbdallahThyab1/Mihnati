import { localState } from '../messages';
import { Image } from 'react-native';
import * as Picker from 'expo-image-picker';
import { Button, Card, Label, useAction, useUI } from '../ui';
import { read, rpc, useRows } from '../data';
import { supabase as db } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
type Photo = { path: string; id: string; status: string };
export default function Portfolio(
  { id, owner = false, staff = false }: { id?: string; owner?: boolean; staff?: boolean },
) {
  const { user } = useAuth(), { t } = useUI(), { run, notice, busy } = useAction();
  const data = useRows<Photo & { uri: string }>([id, owner, staff, user?.id].join(), async () => {
    const q = db.from('portfolio').select('path,id,status').order('created_at', {
      ascending: false,
    }).limit(staff ? 30 : 6);
    const photos = await read<Photo[]>(
      staff
        ? q.eq('status', 'pending')
        : owner
        ? q.eq('listing', id).neq('status', 'hidden')
        : q.eq('listing', id).eq('status', 'approved'),
    );
    return Promise.all(photos.map(async (p) => {
      const r = await db.storage.from('portfolio').createSignedUrl(p.path, 300);
      if (!r.data) throw Error();
      return { ...p, uri: r.data.signedUrl };
    }));
  });
  const upload = () =>
    run(async () => {
      const result = await Picker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        base64: true,
        exif: false,
        quality: .6,
      });
      if (result.canceled) return;
      const raw = result.assets[0].base64;
      if (!raw || !raw.startsWith('/9j/') || raw.length > 2666668) throw Error();
      const bytes = Uint8Array.from(atob(raw), (v) => v.charCodeAt(0));
      const r = await db.functions.invoke('portfolio?listing=' + encodeURIComponent(id!), {
        body: bytes.buffer,
        headers: { 'Content-Type': 'image/jpeg' },
      });
      if (r.error || !r.data?.ok) throw Error();
      data.reload();
    });
  const decide = (target: string, approve: boolean) =>
    run(async () => {
      await rpc('review_photo', { target, approve });
      data.reload();
    });
  return (
    <>
      {owner && (
        <Button
          disabled={busy}
          title={t(
            'إرسال صورة أعمال للمراجعة · JPEG حتى ٢ م.ب.',
            'Submit portfolio photo · JPEG up to 2 MB',
          )}
          on={upload}
        />
      )}
      {notice}
      {data.error && <Button title={t('إعادة تحميل الصور', 'Retry photos')} on={data.reload} />}
      {data.rows.map((photo) => (
        <Card key={photo.id}>
          <Image
            accessibilityLabel={t('نموذج عمل', 'Portfolio example')}
            source={{ uri: photo.uri }}
            style={{ height: 200, borderRadius: 12 }}
          />
          {owner && <Label muted>{localState(photo.status, t)}</Label>}
          {staff && <Button title={t('موافقة', 'Approve')} on={() => decide(photo.id, true)} />}
          {(owner || staff) && photo.status !== 'hidden' && (
            <Button
              title={t('إخفاء', 'Hide')}
              on={() => decide(photo.id, false)}
            />
          )}
        </Card>
      ))}
    </>
  );
}
