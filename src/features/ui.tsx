import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import React, { useContext, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, usePathname } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ArrowLeft, ArrowRight, Moon, Sun } from 'lucide-react-native';

const light = {
  bg: '#F4F5FA',
  input: '#FFFFFF',
  stroke: '#848CA0',
  primary: '#6037CC',
  paper: '#fff',
  ink: '#101627',
  soft: '#566175',
  line: '#DCE0EA',
  accent: '#6241CA',
  tint: '#EEE9FF',
};
const dark = {
  bg: '#0B0F19',
  input: '#101623',
  stroke: '#63728D',
  primary: '#6844D6',
  paper: '#161D2C',
  ink: '#F5F7FA',
  soft: '#B8C0D3',
  line: '#353B4A',
  accent: '#C6B6FF',
  tint: '#2D2648',
};
const Context = React.createContext({
  c: dark,
  isDark: true,
  changeTheme: () => {},
  ar: true,
  t: (a: string, e: string) => a,
  toggle: () => {},
});
export const useUI = () => useContext(Context);
export function Shell({ children }: React.PropsWithChildren) {
  const [ar, set] = useState(true),
    [isDark, setDark] = useState(true),
    [ready, setReady] = useState(false);
  const c = isDark ? dark : light;
  useEffect(() => {
    let active = true;
    AsyncStorage.multiGet(['language', 'theme']).then(([[, language], [, mode]]) => {
      if (active) {
        set(language !== 'en');
        setDark(mode !== 'light');
      }
    }).catch(() => {}).finally(() => {
      if (active) setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
      document.documentElement.style.backgroundColor = c.bg;
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', c.bg);
      document.documentElement.lang = ar ? 'ar' : 'en';
      document.documentElement.dir = ar ? 'rtl' : 'ltr';
      document.title = ar
        ? 'مهنتي • خدمات محلية في فلسطين'
        : 'Mihnati • Local services in Palestine';
    }
  }, [ar, isDark, c.bg]);
  if (!ready) return null;
  return (
    <Context.Provider
      value={{
        ar,
        c,
        isDark,
        changeTheme() {
          void AsyncStorage.setItem('theme', isDark ? 'light' : 'dark').catch(() => {});
          setDark(!isDark);
        },
        t: (a, e) => ar ? a : e,
        toggle() {
          void AsyncStorage.setItem('language', ar ? 'en' : 'ar').catch(() => {});
          set(!ar);
        },
      }}
    >
      <View style={{ flex: 1, direction: ar ? 'rtl' : 'ltr', backgroundColor: c.bg }}>
        {children}
      </View>
    </Context.Provider>
  );
}
export function Label(
  { children, size = 15, muted = false, bold = false, color }: React.PropsWithChildren<
    { size?: number; muted?: boolean; bold?: boolean; color?: string }
  >,
) {
  const { ar, c } = useUI();
  return (
    <Text
      style={{
        fontFamily: bold ? 'Cairo_700Bold' : 'Cairo_500Medium',
        fontSize: size,
        lineHeight: Math.ceil(size * 1.65),
        textAlign: ar ? 'right' : 'left',
        color: color ?? (muted ? c.soft : c.ink),
        flexShrink: 1,
      }}
    >
      {children}
    </Text>
  );
}
export function Button(
  { title, on, primary = false, disabled = false, icon }: {
    title: string;
    on: () => void;
    primary?: boolean;
    disabled?: boolean;
    icon?: React.ReactNode;
  },
) {
  const { c } = useUI();
  return (
    <Pressable
      accessibilityRole='button'
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={() => {
        if (primary && Platform.OS !== 'web') void Haptics.selectionAsync().catch(() => {});
        on();
      }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 46,
        paddingHorizontal: 14,
        gap: 7,
        borderRadius: 14,
        backgroundColor: primary ? c.primary : c.tint,
        transform: [{ scale: pressed ? .98 : 1 }],
        opacity: disabled ? .55 : pressed ? .85 : 1,
      })}
    >
      {icon}
      <Label size={14} bold color={primary ? 'white' : c.accent}>{title}</Label>
    </Pressable>
  );
}
export function Field(props: TextInputProps) {
  const { ar, c } = useUI();
  const [focused, focus] = useState(false);
  return (
    <TextInput
      maxLength={160}
      accessibilityLabel={props.placeholder}
      placeholderTextColor={c.soft}
      {...props}
      onFocus={(e) => {
        focus(true);
        props.onFocus?.(e);
      }}
      onBlur={(e) => {
        focus(false);
        props.onBlur?.(e);
      }}
      selectionColor={c.accent}
      style={{
        fontFamily: 'Cairo_500Medium',
        fontSize: 16,
        textAlign: ar ? 'right' : 'left',
        borderColor: focused ? c.accent : c.stroke,
        borderWidth: 1,
        borderRadius: 14,
        minHeight: props.multiline ? 96 : 52,
        textAlignVertical: props.multiline ? 'top' : 'center',
        paddingHorizontal: 14,
        backgroundColor: c.input,
        color: c.ink,
        ...(props.style as object),
      }}
    />
  );
}
export function Card({ children }: React.PropsWithChildren) {
  const { c } = useUI();
  return (
    <View
      style={{
        gap: 10,
        padding: 16,
        borderRadius: 20,
        backgroundColor: c.paper,
        borderWidth: 1,
        borderColor: c.line,
      }}
    >
      {children}
    </View>
  );
}
export function Brand() {
  const { t, toggle, isDark, changeTheme, c } = useUI();
  const ThemeIcon = isDark ? Sun : Moon;
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
      <Image
        source={require('../../assets/brand/mark.png')}
        style={{ width: 48, height: 48 }}
        accessible={false}
      />
      <View style={{ flex: 1 }}>
        <Label size={22} bold>{t('مهنتي', 'Mihnati')}</Label>
        <Label muted size={11}>ADREEM</Label>
      </View>
      <Pressable
        onPress={changeTheme}
        accessibilityLabel={isDark
          ? t('الوضع الفاتح', 'Light mode')
          : t('الوضع الداكن', 'Dark mode')}
        accessibilityRole='button'
        style={({ pressed }) => ({
          width: 46,
          height: 46,
          borderRadius: 14,
          backgroundColor: pressed ? c.tint : c.bg,
          alignItems: 'center',
          justifyContent: 'center',
        })}
      >
        <ThemeIcon size={21} color={c.ink} />
      </Pressable>
      <Button title={t('EN', 'عربي')} on={toggle} />
    </View>
  );
}
export function Page(
  { title, children, back = true }: React.PropsWithChildren<{ title: string; back?: boolean }>,
) {
  const { c, ar, t } = useUI();
  const Arrow = ar ? ArrowRight : ArrowLeft;
  const route = usePathname().split('/')[1];
  const illustration = route === 'inbox'
    ? require('../../assets/experience/bell.jpg')
    : ['dashboard', 'services', 'join', 'pro', 'admin'].includes(route)
    ? require('../../assets/experience/case.jpg')
    : ['booking', 'bookings', 'account', 'saved', 'reviews', 'support'].includes(route)
    ? require('../../assets/experience/area.jpg')
    : undefined;
  return (
    <SafeAreaView
      edges={back ? ['top', 'bottom'] : ['top']}
      style={{ flex: 1, backgroundColor: c.bg }}
    >
      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps='handled'
        contentContainerStyle={{
          width: '100%',
          maxWidth: 760,
          alignSelf: 'center',
          padding: 20,
          gap: 14,
          paddingBottom: 60,
        }}
      >
        {back
          ? (
            <View style={{ alignSelf: 'flex-start' }}>
              <Button
                icon={<Arrow size={18} color={c.accent} />}
                title={t('رجوع', 'Back')}
                on={() => router.canGoBack() ? router.back() : router.replace('/')}
              />
            </View>
          )
          : <Brand />}
        {illustration
          ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                backgroundColor: '#0A0E1C',
                borderRadius: 22,
                paddingHorizontal: 20,
                paddingVertical: 10,
              }}
            >
              <View style={{ flex: 1 }}>
                <Label size={12} bold color='#C8B6FF'>MIHNATI</Label>
                <Label bold size={24} color='white'>{title}</Label>
              </View>
              <Image
                accessible={false}
                source={illustration}
                style={{ width: 86, height: 86, borderRadius: 32 }}
              />
            </View>
          )
          : <Label bold size={26}>{title}</Label>}
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
export function useAction() {
  const { t, c: { accent } } = useUI(),
    [busy, set] = useState(false),
    [message, say] = useState(''),
    lock = React.useRef(false);
  async function run(fn: () => Promise<unknown>, success = '') {
    if (lock.current) return;
    lock.current = true;
    set(true);
    say('');
    try {
      await fn();
      say(success);
    } catch {
      say(
        t(
          'تعذّر إتمام الطلب. تحقق من البيانات والاتصال وحاول مجددًا.',
          'Request failed. Check your details and connection and retry.',
        ),
      );
    } finally {
      set(false);
      lock.current = false;
    }
  }
  return {
    run,
    busy,
    say,
    notice: busy
      ? <ActivityIndicator color={accent} />
      : message
      ? (
        <View accessibilityLiveRegion='polite'>
          <Label>{message}</Label>
        </View>
      )
      : null,
  };
}
