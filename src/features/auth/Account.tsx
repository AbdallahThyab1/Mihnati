import {
  Bell,
  BriefcaseBusiness,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Gem,
  History,
  ShieldCheck,
  Star,
} from 'lucide-react-native';
import { Platform, Pressable, View } from 'react-native';
import { useEffect, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { authRedirect } from './redirect';

import { useAuth } from '../../context/AuthContext';
import { Button, Card, Field, Label, Page, useAction, useUI } from '../ui';
import { supabase } from '../../lib/supabase';
import { read, useRows } from '../data';
export default function Account() {
  const { user, profile, signIn, signUp, signOut, refreshProfile } = useAuth(),
    { t, c, ar } = useUI(),
    Arrow = ar ? ChevronLeft : ChevronRight,
    { busy, run, notice } = useAction();
  const [email, E] = useState(''),
    [pass, P] = useState(''),
    [name, N] = useState<string>(),
    [phone, H] = useState<string>(),
    [city, C] = useState<string>(),
    [register, R] = useState(false);
  const { code } = useLocalSearchParams<{ code?: string }>();
  const handled = useRef('');
  const [editing, edit] = useState(false);
  const [closing, close] = useState(false), [confirmation, confirm] = useState('');
  const [callbackError, setCallbackError] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web' || typeof code !== 'string' || !code || handled.current === code) {
      return;
    }
    handled.current = code;
    supabase.auth.exchangeCodeForSession(code).then(({ error }) => {
      setCallbackError(!!error);
      router.replace('/account');
    }).catch(() => setCallbackError(true));
  }, [code]);
  const staff = useRows<boolean>(
    user?.id ?? '',
    async () => [await read<boolean>(supabase.rpc('is_staff'))],
    !!user,
  );
  const details = (
    <>
      <Field
        value={name ?? profile?.full_name ?? ''}
        onChangeText={N}
        placeholder={t('الاسم', 'Name')}
      />
      <Field
        keyboardType='phone-pad'
        value={phone ?? profile?.phone ?? ''}
        onChangeText={H}
        placeholder={t('هاتف بصيغة دولية (+970…)', 'International phone (+970…)')}
      />
      <Field
        value={city ?? profile?.city ?? ''}
        onChangeText={C}
        placeholder={t('المدينة', 'City')}
      />
    </>
  );
  const password = (
    <Field
      value={pass}
      secureTextEntry
      onChangeText={P}
      placeholder={t('كلمة المرور', 'Password')}
    />
  );
  const reset = () => {
    N(undefined);
    H(undefined);
    C(undefined);
    P('');
  };
  return (
    <Page
      back={false}
      title={user ? profile?.full_name || t('حسابي', 'Account') : t('مرحبًا بك', 'Welcome')}
    >
      {callbackError && (
        <Label>{t('الرابط غير صالح أو منتهي الصلاحية', 'Invalid or expired link')}</Label>
      )}
      {!user
        ? (
          <Card>
            {register && details}
            <Field
              keyboardType='email-address'
              autoCapitalize='none'
              value={email}
              onChangeText={E}
              placeholder={t('البريد الإلكتروني', 'Email')}
            />
            {password}
            <Button
              primary
              disabled={busy}
              title={register ? t('إنشاء حساب', 'Register') : t('تسجيل الدخول', 'Sign in')}
              on={() =>
                run(
                  async () => {
                    if (register && (!name?.trim() || !valid(phone))) throw Error();
                    const r = register
                      ? await signUp(email, pass, name!, phone, 'customer', city)
                      : await signIn(email, pass);
                    if (r.error) throw Error();
                    reset();
                  },
                  register
                    ? t('تحقق من بريدك لتأكيد الحساب', 'Check your inbox for verification')
                    : '',
                )}
            />
            <Button
              title={register ? t('لديّ حساب', 'Already registered') : t('إنشاء حساب', 'Register')}
              on={() => R(!register)}
            />
            <Button
              title={t('نسيت كلمة المرور', 'Forgot password')}
              on={() =>
                run(
                  async () => {
                    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
                      redirectTo: authRedirect(),
                    });
                    if (error) throw error;
                  },
                  t(
                    'تحقق من بريدك ثم عيّن كلمة مرور جديدة',
                    'Check your email, then set a new password',
                  ),
                )}
            />
            {notice}
          </Card>
        )
        : (
          <>
            <Card>
              <Label>{user.email}</Label>
              <Button
                title={editing
                  ? t('إلغاء التعديل', 'Cancel editing')
                  : t('تعديل الحساب وكلمة المرور', 'Edit account and password')}
                on={() => {
                  reset();
                  close(false);
                  edit(!editing);
                }}
              />
              {editing && (
                <>
                  {details}
                  <Button
                    primary
                    title={t('حفظ التعديلات', 'Save changes')}
                    on={() =>
                      run(async () => {
                        const full_name = name ?? profile?.full_name, num = phone ?? profile?.phone;
                        if (!full_name?.trim() || !valid(num)) throw Error();
                        await read(
                          supabase.from('profiles').update({
                            full_name,
                            phone: num,
                            city: city ?? profile?.city,
                          }).eq('id', user.id).select('id').single(),
                        );
                        await refreshProfile();
                        reset();
                        edit(false);
                      }, t('تم الحفظ', 'Saved'))}
                  />
                  {!closing && password}
                  <Button
                    disabled={closing}
                    title={t('تعيين كلمة مرور جديدة', 'Set new password')}
                    on={() =>
                      run(async () => {
                        if (!pass) throw Error();
                        const { error } = await supabase.auth.updateUser({ password: pass });
                        if (error) throw error;
                        P('');
                      }, t('تم التحديث', 'Updated'))}
                  />
                </>
              )}
              {!closing && notice}
            </Card>
            <Card>
              {([
                ['/bookings', CalendarDays, t('حجوزاتي', 'Bookings')],
                ['/services', History, t('خدماتي وتذكيراتي', 'Services and reminders')],
                ['/reviews', Star, t('تقييماتي', 'Reviews')],
                ['/inbox', Bell, t('الإشعارات', 'Inbox')],
                ['/dashboard', BriefcaseBusiness, t('لوحة المهني والأعمال', 'Provider dashboard')],
                ['/pro', Gem, 'Mihnati Pro'],
                ['/admin', ShieldCheck, t('الإدارة', 'Moderation')],
              ] as const).map(([path, Icon, title]) =>
                path === '/admin' && !staff.rows[0] ? null : (
                  <Pressable
                    key={path}
                    accessibilityRole='button'
                    onPress={() => router.push(path)}
                    style={({ pressed }) => ({
                      backgroundColor: pressed ? c.tint : c.paper,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 14,
                      minHeight: 50,
                      borderRadius: 14,
                    })}
                  >
                    <View style={{ backgroundColor: c.tint, padding: 10, borderRadius: 14 }}>
                      <Icon size={20} color={c.accent} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Label bold>{title}</Label>
                    </View>
                    <Arrow color={c.soft} size={18} />
                  </Pressable>
                )
              )}
            </Card>
            <Button
              title={t('طلب حذف الحساب', 'Request account deletion')}
              on={() => {
                P('');
                confirm('');
                edit(false);
                close(!closing);
              }}
            />
            {closing && (
              <Card>
                <Label>
                  {t(
                    'احذف حسابك نهائيًا بعد إنهاء الحجوزات. اكتب DELETE وأدخل كلمة المرور الحالية للتأكيد.',
                    'Close all bookings first. Type DELETE and enter your current password to permanently delete your account.',
                  )}
                </Label>
                <Field placeholder='DELETE' value={confirmation} onChangeText={confirm} />
                {password}
                <Button
                  title={t('الحذف النهائي', 'Permanently delete')}
                  disabled={busy || confirmation !== 'DELETE' || !pass}
                  on={() =>
                    run(async () => {
                      if (!user.email) throw Error();
                      const login = await signIn(user.email, pass);
                      P('');
                      if (login.error) throw Error();
                      const r = await supabase.functions.invoke('close-account', {
                        body: { confirm: 'DELETE' },
                      });
                      if (r.error || !r.data?.ok) throw Error();
                      await supabase.auth.signOut({ scope: 'local' });
                      reset();
                      close(false);
                      confirm('');
                    })}
                />
                {notice}
                <Button
                  title={t('طلب مساعدة في الحذف', 'Request deletion support')}
                  on={() => router.push('/support?kind=delete')}
                />
              </Card>
            )}
            <Button
              title={t('تسجيل الخروج', 'Sign out')}
              on={() =>
                run(async () => {
                  await signOut();
                  edit(false);
                  close(false);
                  confirm('');
                  reset();
                })}
            />
          </>
        )}
      <Button title={t('الدعم والخصوصية', 'Help and privacy')} on={() => router.push('/support')} />
    </Page>
  );
}
function valid(value?: string | null) {
  return /^\+[1-9]\d{7,14}$/.test(value ?? '');
}
