import { useReducedMotion } from 'react-native-reanimated';
import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { Camera, ImagePlus, Mic, Pause, Play, Sparkles, Square } from 'lucide-react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { canRecord, readRecording } from './audio';
import * as Picker from 'expo-image-picker';
import { Button, Card, Field, Label, Page, useAction, useUI } from '../ui';
import { categories, suggestions } from './domain';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
type Media = { data: string; mime: string };

function Playback({ media }: { media: Media }) {
  const { c, t } = useUI();
  const player = useAudioPlayer('data:' + media.mime + ';base64,' + media.data);
  const state = useAudioPlayerStatus(player);
  const { run, notice } = useAction();
  return (
    <>
      <Button
        disabled={!state.isLoaded}
        icon={state.playing
          ? <Pause size={18} color={c.accent} />
          : <Play size={18} color={c.accent} />}
        title={(state.playing ? t('إيقاف مؤقت', 'Pause') : t('استمع للتسجيل', 'Play recording')) +
          ' · ' + Math.floor(state.currentTime || 0) + ' / ' + Math.ceil(state.duration || 0) +
          ' s'}
        on={() =>
          run(async () => {
            if (state.playing) player.pause();
            else {
              if (state.didJustFinish || state.currentTime >= state.duration) {
                await player.seekTo(0);
              }
              player.play();
            }
          })}
      />
      {notice}
    </>
  );
}
function Wave({ level }: { level?: number }) {
  const { c } = useUI();
  const reduced = useReducedMotion();
  const [samples, set] = useState(() => Array<number>(24).fill(0));
  useEffect(() => {
    if (reduced) return;
    const timer = setInterval(
      () =>
        set((old) => [
          ...old.slice(1),
          level == null ? 0 : Math.max(0, Math.min(1, 1 + level / 60)),
        ]),
      100,
    );
    return () => clearInterval(timer);
  }, [level, reduced]);
  return (
    <View
      accessible
      accessibilityRole='progressbar'
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        height: 44,
        justifyContent: 'center',
      }}
    >
      {samples.map((v, i) => (
        <View
          key={i}
          style={{ width: 4, height: 4 + 34 * v, borderRadius: 4, backgroundColor: c.accent }}
        />
      ))}
    </View>
  );
}
export default function Assistant() {
  const { q } = useLocalSearchParams<{ q?: string }>(),
    { t, ar, c } = useUI(),
    { user } = useAuth();
  const [text, T] = useState(typeof q === 'string' ? q.slice(0, 500) : ''),
    [media, M] = useState<Media>(),
    [consent, C] = useState(false),
    [result, R] = useState<string[]>();
  const [analyzing, analyze] = useState(false);
  const [unavailable, offline] = useState(false);
  const { run, notice, busy } = useAction(),
    recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true }),
    state = useAudioRecorderState(recorder, 150);
  const choose = (camera = false) =>
    run(async () => {
      if (camera && !(await Picker.requestCameraPermissionsAsync()).granted) throw Error();
      const launch = camera ? Picker.launchCameraAsync : Picker.launchImageLibraryAsync;
      const res = await launch({
        mediaTypes: ['images'],
        base64: true,
        quality: .55,
        exif: false,
      });
      if (res.canceled) return;
      offline(false);
      const data = res.assets[0]?.base64;
      if (!data || data.length > 2700000 || !data.startsWith('/9j/')) throw Error();
      M({ data, mime: 'image/jpeg' });
      R(undefined);
    });
  const record = (discard = false) =>
    run(async () => {
      if (state.isRecording) {
        try {
          await recorder.stop();
          if (!recorder.uri) throw Error();
          const clip = await readRecording(recorder.uri);
          if (!discard) M(clip);
          offline(false);
          R(undefined);
        } finally {
          await setAudioModeAsync({ allowsRecording: false });
        }
      } else {
        if (!(await AudioModule.requestRecordingPermissionsAsync()).granted) throw Error();
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        try {
          await recorder.prepareToRecordAsync();
          M(undefined);
          recorder.record({ forDuration: 20 });
          R(undefined);
          offline(false);
        } catch {
          await setAudioModeAsync({ allowsRecording: false });
          throw Error();
        }
      }
    });
  useEffect(() => {
    if (!state.isRecording) return;
    const timer = setTimeout(() => {
      void record();
    }, 18500);
    return () => clearTimeout(timer);
    // Capture the recording session, not subsequent duration ticks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.isRecording]);
  const send = () =>
    run(async () => {
      R(undefined);
      analyze(true);
      try {
        const { data, error } = await supabase.functions.invoke('mihnati-ai', {
          body: { text, consent, media, mediaConsent: !!media && consent },
        });
        const match = categories.find((c) => c[0] === data?.category);
        if (error || !match) {
          offline(true);
          return;
        }
        offline(false);
        R(match);
        M(undefined);
      } catch {
        offline(true);
      } finally {
        analyze(false);
      }
    });
  return (
    <Page title={t('مساعد البحث', 'Search assistant')}>
      <View
        style={{
          backgroundColor: '#0A0D1C',
          borderRadius: 22,
          padding: 14,
          flexDirection: 'row',
          gap: 12,
          alignItems: 'center',
        }}
      >
        <Image
          accessible={false}
          source={require('../../../assets/experience/ai.jpg')}
          style={{ height: 90, width: 90, borderRadius: 28 }}
        />
        <View style={{ flex: 1 }}>
          <Label color='white' bold size={19}>{t('شو المشكلة؟', 'What’s going on?')}</Label>
          <Label color='#D6CBFF'>
            {t('اوصفها بلهجتك، بالصوت أو بصورة', 'Use your own words, voice or a photo')}
          </Label>
        </View>
      </View>
      <Field
        editable={!busy && !state.isRecording}
        multiline
        value={text}
        onChangeText={(v) => {
          T(v);
          offline(false);
          R(undefined);
        }}
        maxLength={500}
        placeholder={t('صف المشكلة', 'Describe the problem')}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(text
          ? suggestions(text).slice(0, 3).map((v) => v[ar ? 1 : 2])
          : [t('الحنفية بتنقّط', 'My tap is leaking'), t('المكيّف مش مبرّد', 'AC isn’t cooling')]).map(
            (v) => (
              <Button
                key={v}
                disabled={busy || state.isRecording}
                title={v}
                on={() => {
                  T(v);
                  R(undefined);
                  offline(false);
                }}
              />
            ),
          )}
      </View>
      <Button
        disabled={busy || state.isRecording}
        primary={unavailable}
        title={t('البحث العادي', 'Ordinary search')}
        on={() => router.push({ pathname: '/results', params: { q: text.slice(0, 100) } })}
      />
      {unavailable && (
        <Label>
          {t(
            'لم نتمكن من تحديد الفئة. جرّب البحث العادي أو وضّح طلبك.',
            'Could not determine a category. Try ordinary search or add detail.',
          )}
        </Label>
      )}
      <Card>
        <Label bold size={18}>{t('اقتراح فئة الخدمة', 'Suggest a service category')}</Label>
        <Label muted>
          {t(
            'عند الإرسال، يُرسل الوصف والمرفق المختار إلى Gemini لاقتراح فئة فقط. تجنب المعلومات الشخصية.',
            'Sending shares your description and selected attachment with Gemini to suggest a category. Avoid personal details.',
          )}
        </Label>
        {!user
          ? (
            <Button
              title={t('تسجيل الدخول للمساعد', 'Sign in for AI')}
              on={() => router.push('/account')}
            />
          )
          : (
            <>
              <Button
                disabled={state.isRecording || busy}
                title={consent ? t('إلغاء الموافقة', 'Withdraw consent') : t(
                  'أوافق على مشاركة الطلب والمرفق',
                  'I consent to sharing the request and attachment',
                )}
                on={() => {
                  C(!consent);
                  R(undefined);
                  offline(false);
                  M(undefined);
                }}
              />
              {consent && (
                <>
                  <Button
                    disabled={busy || state.isRecording}
                    icon={<ImagePlus size={18} color={c.accent} />}
                    title={t('اختيار صورة JPEG حتى ٢ م.ب.', 'Choose JPEG up to 2 MB')}
                    on={() => choose()}
                  />
                  <Button
                    disabled={busy || state.isRecording}
                    icon={<Camera size={18} color={c.accent} />}
                    title={t('التقط صورة', 'Take a photo')}
                    on={() => choose(true)}
                  />
                  {state.isRecording && (
                    <>
                      <Wave level={state.metering} />
                      <Button
                        disabled={busy}
                        title={t('إلغاء التسجيل', 'Cancel recording')}
                        on={() => record(true)}
                      />
                    </>
                  )}
                  {canRecord && (
                    <Button
                      disabled={busy}
                      icon={state.isRecording
                        ? <Square size={16} color={c.accent} />
                        : <Mic size={18} color={c.accent} />}
                      title={state.isRecording
                        ? t('إيقاف وإرفاق', 'Stop & attach') + ' · ' +
                          (state.durationMillis / 1000).toFixed(0) + ' s'
                        : t('تسجيل صوتي حتى ٢٠ ثانية', 'Record up to 20s')}
                      on={() => record()}
                    />
                  )}
                  {media?.mime === 'image/jpeg' && (
                    <Image
                      source={{ uri: 'data:image/jpeg;base64,' + media.data }}
                      style={{ height: 160, borderRadius: 14 }}
                      resizeMode='contain'
                      accessibilityLabel={t('معاينة المرفق', 'Photo preview')}
                    />
                  )}
                  {media?.mime.startsWith('audio/') && <Playback media={media} />}
                  {media && (
                    <Button
                      title={t('إزالة المرفق', 'Remove attachment')}
                      disabled={busy || state.isRecording}
                      on={() => {
                        M(undefined);
                        R(undefined);
                        offline(false);
                      }}
                    />
                  )}
                  <Button
                    primary
                    icon={<Sparkles size={18} color='white' />}
                    disabled={busy || state.isRecording || (!text.trim() && !media)}
                    title={t('إرسال للتحليل', 'Send for analysis')}
                    on={send}
                  />
                </>
              )}
            </>
          )}
        {analyzing && (
          <View accessibilityLiveRegion='polite'>
            <Label bold color={c.accent}>
              {t('جارٍ تحديد الخدمة المناسبة…', 'Finding the right service…')}
            </Label>
          </View>
        )}
        {notice}
        {result && (
          <>
            <Label>
              {t('الفئة المقترحة بناءً على طلبك', 'Suggested category for your request')}
            </Label>
            <Button
              primary
              title={result[ar ? 1 : 2]}
              on={() => router.push({ pathname: '/results', params: { category: result[0] } })}
            />
            <Button
              title={t('عرض على الخريطة', 'Show on map')}
              on={() => router.push({ pathname: '/map', params: { category: result[0] } })}
            />
          </>
        )}
      </Card>
    </Page>
  );
}
