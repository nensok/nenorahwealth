import DateTimePicker from '@react-native-community/datetimepicker';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { font, radius, space, themes, type Theme } from '@/lib/app/theme';
import { currentYM, dateLabel, isISODate, monthLabel, shiftYM, toDate, today, toISO, ymKey, type ISODate, type YM } from '@/lib/core/dates';
import { formatTyping, money } from '@/lib/core/money';
import { useApp, useCurrency } from '@/stores/app';

export const useTheme = (): Theme => themes[useApp((s) => s.settings.theme)];
export type IconName = keyof typeof MaterialIcons.glyphMap;
export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color?: string }) {
  const t = useTheme();
  return <MaterialIcons aria-hidden importantForAccessibility="no" name={name} size={size} color={color ?? t.ink} />;
}

// ── Text ──────────────────────────────────────────────────────────────────
const type = {
  display: { fontFamily: font.bold, fontSize: 40, lineHeight: 46, letterSpacing: -0.8 },
  title: { fontFamily: font.semibold, fontSize: 28, lineHeight: 34, letterSpacing: -0.3 },
  heading: { fontFamily: font.semibold, fontSize: 19, lineHeight: 25 },
  strong: { fontFamily: font.semibold, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: font.regular, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: font.regular, fontSize: 14, lineHeight: 20 },
} satisfies Record<string, TextStyle>;
type Tone = 'ink' | 'muted' | 'good' | 'bad' | 'link' | 'onPanel' | 'onPanelMuted' | 'onAction' | 'warnInk';
export function Txt({ v = 'body', tone = 'ink', style, children, fit, lines }: { v?: keyof typeof type; tone?: Tone; style?: StyleProp<TextStyle>; children: ReactNode; fit?: boolean; lines?: number }) {
  const t = useTheme();
  return <Text numberOfLines={fit ? 1 : lines} adjustsFontSizeToFit={fit} minimumFontScale={0.5} maxFontSizeMultiplier={1.4} style={[type[v], { color: t[tone] }, style]}>{children}</Text>;
}
export function Money({ n, v = 'strong', tone, sign, style, fit }: { n: number; v?: keyof typeof type; tone?: Tone; sign?: boolean; style?: StyleProp<TextStyle>; fit?: boolean }) {
  return <Txt v={v} tone={tone} style={style} fit={fit}>{money(n, useCurrency(), { sign })}</Txt>;
}

// ── Layout ────────────────────────────────────────────────────────────────
export function Page({ children, top, footer, gap = space.xl, keyboard }: { children: ReactNode; top?: ReactNode; footer?: ReactNode; gap?: number; keyboard?: boolean }) {
  const t = useTheme(), inset = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.bg }} behavior={Platform.OS === 'android' || Platform.OS === 'ios' ? 'padding' : undefined} enabled={keyboard}>
      {top}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: space.l, paddingBottom: footer ? space.xl : space.xxl + inset.bottom, gap }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      {footer ? <View style={{ padding: space.l, paddingBottom: space.l + inset.bottom, gap: space.m, borderTopWidth: 1, borderColor: t.line, backgroundColor: t.surface }}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}
export function TopBar({ title, back = true, onBack, right, children }: { title: string; back?: boolean; onBack?: () => void; right?: ReactNode; children?: ReactNode }) {
  const t = useTheme(), inset = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: inset.top + space.s, paddingHorizontal: space.l, paddingBottom: space.s, backgroundColor: t.bg, gap: space.s }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: space.xs }}>
        {back ? <IconButton name="arrow-back" label="Back" onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))} style={{ marginLeft: -12 }} /> : null}
        <View style={{ flex: 1 }}><Txt v={back ? 'heading' : 'title'} lines={1}>{title}</Txt></View>
        {right}
      </View>
      {children}
    </View>
  );
}
export function Section({ title, action, onAction, children, gap = space.m }: { title?: string; action?: string; onAction?: () => void; children: ReactNode; gap?: number }) {
  return (
    <View style={{ gap }}>
      {title ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.m }}>
          <View style={{ flexShrink: 1 }}><Txt v="heading">{title}</Txt></View>
          {action ? <LinkButton label={action} onPress={onAction!} /> : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}
/** A plain grouped list: one surface, hairlines between rows. */
export function List({ children }: { children: ReactNode }) {
  const t = useTheme();
  const rows = (Array.isArray(children) ? children.flat() : [children]).filter(Boolean);
  return <View style={{ backgroundColor: t.surface, borderRadius: radius.panel, overflow: 'hidden' }}>{rows.map((r, i) => <View key={i} style={i ? { borderTopWidth: StyleSheet.hairlineWidth * 2, borderColor: t.line } : null}>{r}</View>)}</View>;
}
export function Row({ title, detail, right, rightDetail, rightTone, detailTone, left, onPress, children, chevron }: {
  title: string; detail?: string; right?: string; rightDetail?: string; rightTone?: Tone; detailTone?: Tone; left?: ReactNode; onPress?: () => void; children?: ReactNode; chevron?: boolean;
}) {
  const t = useTheme();
  const body = (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
        {left}
        <View style={{ flex: 1 }}>
          <Txt v="strong" lines={2}>{title}</Txt>
          {detail ? <Txt v="small" tone="muted">{detail}</Txt> : null}
        </View>
        {right ? (
          <View style={{ alignItems: 'flex-end', maxWidth: '55%' }}>
            <Txt v="strong" tone={rightTone}>{right}</Txt>
            {rightDetail ? <Txt v="small" tone={detailTone ?? 'muted'}>{rightDetail}</Txt> : null}
          </View>
        ) : null}
        {chevron ? <Icon name="chevron-right" color={t.muted} /> : null}
      </View>
      {children}
    </>
  );
  const pad: ViewStyle = { paddingHorizontal: space.l, paddingVertical: space.m, minHeight: 60, justifyContent: 'center', gap: space.s };
  if (!onPress) return <View style={pad}>{body}</View>;
  return <Pressable accessibilityRole="button" onPress={onPress} android_ripple={{ color: t.pressed }} style={({ pressed }) => [pad, pressed && Platform.OS !== 'android' && { backgroundColor: t.pressed }]}>{body}</Pressable>;
}
export const Dot = ({ color }: { color: string }) => <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: color }} />;
export function Empty({ title, body, action, onAction }: { title: string; body: string; action?: string; onAction?: () => void }) {
  const t = useTheme();
  return (
    <View style={{ backgroundColor: t.surface, borderRadius: radius.panel, padding: space.xl, gap: space.s, alignItems: 'flex-start' }}>
      <Txt v="strong">{title}</Txt>
      <Txt tone="muted">{body}</Txt>
      {action ? <Button label={action} onPress={onAction!} style={{ marginTop: space.s }} /> : null}
    </View>
  );
}
export function Notice({ children, tone = 'warn' }: { children: ReactNode; tone?: 'warn' | 'bad' }) {
  const t = useTheme();
  return <View style={{ backgroundColor: tone === 'bad' ? t.badBg : t.warnBg, borderRadius: radius.control, padding: space.m, gap: space.s }}>{typeof children === 'string' ? <Txt v="small" tone={tone === 'bad' ? 'bad' : 'warnInk'}>{children}</Txt> : children}</View>;
}

// ── Controls ──────────────────────────────────────────────────────────────
export function Button({ label, onPress, kind = 'primary', busy, disabled, icon, style }: { label: string; onPress: () => void; kind?: 'primary' | 'quiet' | 'danger' | 'gold' | 'panel'; busy?: boolean; disabled?: boolean; icon?: IconName; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const [bg, fg] = { primary: [t.action, t.onAction], quiet: [t.track, t.ink], danger: [t.badBg, t.bad], gold: [t.gold, t.onGold], panel: [t.panelTrack, t.onPanel] }[kind];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled, busy: !!busy }} onPress={onPress} disabled={disabled || busy}
      style={({ pressed }) => [{ minHeight: 50, borderRadius: radius.control, paddingHorizontal: space.l, flexDirection: 'row', gap: space.s, alignItems: 'center', justifyContent: 'center', backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }, style]}>
      {busy ? <ActivityIndicator color={fg} /> : <>{icon ? <Icon name={icon} size={20} color={fg} /> : null}<Text maxFontSizeMultiplier={1.3} style={[type.strong, { color: fg }]}>{label}</Text></>}
    </Pressable>
  );
}
export function LinkButton({ label, onPress, onPanel }: { label: string; onPress: () => void; onPanel?: boolean }) {
  return <Pressable accessibilityRole="button" onPress={onPress} hitSlop={12} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, paddingVertical: 6 })}><Txt v="strong" tone={onPanel ? 'onPanel' : 'link'}>{label}</Txt></Pressable>;
}
export function IconButton({ name, label, onPress, color, style }: { name: IconName; label: string; onPress: () => void; color?: string; style?: StyleProp<ViewStyle> }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.5 : 1 }, style]}><Icon name={name} color={color} size={24} /></Pressable>;
}
export function Segmented<V extends string>({ options, value, onChange }: { options: { value: V; label: string }[]; value: V; onChange: (v: V) => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: t.track, borderRadius: radius.control, padding: 3 }}>
      {options.map((o) => {
        const on = o.value === value;
        return <Pressable key={o.value} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => onChange(o.value)} style={{ flex: 1, minHeight: 42, paddingHorizontal: space.s, alignItems: 'center', justifyContent: 'center', borderRadius: radius.control - 3, backgroundColor: on ? t.surface : 'transparent' }}><Txt v={on ? 'strong' : 'body'} tone={on ? 'ink' : 'muted'} lines={1}>{o.label}</Txt></Pressable>;
      })}
    </View>
  );
}
export function Choice({ label, on, onPress, color }: { label: string; on: boolean; onPress: () => void; color?: string }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={onPress} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: space.s, paddingHorizontal: 14, borderRadius: radius.control, borderWidth: 2, borderColor: on ? t.link : t.line, backgroundColor: t.surface }}>
      {color ? <Dot color={color} /> : null}<Txt v={on ? 'strong' : 'body'}>{label}</Txt>
    </Pressable>
  );
}
export const Wrap = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>{children}</View>;

function Labelled({ label, hint, error, children }: { label?: string; hint?: string; error?: string | null; children: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      {label ? <Txt v="strong">{label}</Txt> : null}
      {children}
      {error ? <Txt v="small" tone="bad">{error}</Txt> : hint ? <Txt v="small" tone="muted">{hint}</Txt> : null}
    </View>
  );
}
// The field draws its own focus border, so the browser's is switched off.
const noOutline = { outlineStyle: 'none' } as unknown as TextStyle;
export function Field({ label, hint, error, prefix, suffix, style, ...rest }: TextInputProps & { label?: string; hint?: string; error?: string | null; prefix?: string; suffix?: string }) {
  const t = useTheme();
  const [focus, setFocus] = useState(false);
  return (
    <Labelled label={label} hint={hint} error={error}>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: 14, gap: 6, borderRadius: radius.control, borderWidth: 2, borderColor: error ? t.bad : focus ? t.link : t.line, backgroundColor: t.field }}>
        {prefix ? <Txt tone="muted">{prefix}</Txt> : null}
        <TextInput accessibilityLabel={label ?? rest.placeholder} placeholderTextColor={t.muted} maxFontSizeMultiplier={1.4} {...rest} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
          style={[{ flex: 1, minWidth: 0, paddingVertical: 10, color: t.ink, fontFamily: font.medium, fontSize: 17, ...noOutline }, style]} />
        {suffix ? <Txt tone="muted">{suffix}</Txt> : null}
      </View>
    </Labelled>
  );
}
export function AmountField({ value, onChange, decimals = 2, plain, ...rest }: Omit<TextInputProps, 'onChange' | 'value'> & { value: string; onChange: (s: string) => void; label?: string; hint?: string; error?: string | null; suffix?: string; decimals?: number; plain?: boolean }) {
  const currency = useCurrency();
  return <Field keyboardType="decimal-pad" placeholder="0" prefix={plain ? undefined : currency} {...rest} value={value} onChangeText={(s) => onChange(formatTyping(s, decimals))} />;
}
export function DateField({ label, value, onChange, max = today(), min, hint, optional }: { label: string; value: ISODate | null; onChange: (d: ISODate) => void; max?: ISODate | null; min?: ISODate; hint?: string; optional?: () => void }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState(value ?? '');
  if (Platform.OS === 'web') return <Field label={label} hint={hint} value={typed} placeholder="YYYY-MM-DD" onChangeText={(s) => { setTyped(s); if (isISODate(s) && (!max || s <= max)) onChange(s); }} />;
  return (
    <Labelled label={label} hint={hint}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${value ? dateLabel(value) : 'not set'}`} onPress={() => setOpen(true)} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: 14, borderRadius: radius.control, borderWidth: 2, borderColor: t.line, backgroundColor: t.field }}>
        <View style={{ flex: 1 }}><Txt tone={value ? 'ink' : 'muted'}>{value ? dateLabel(value) : 'Not set'}</Txt></View>
        {optional && value ? <LinkButton label="Clear" onPress={optional} /> : <Icon name="calendar-today" size={20} color={t.muted} />}
      </Pressable>
      {open ? <DateTimePicker value={toDate(value ?? today())} mode="date" display={Platform.OS === 'ios' ? 'inline' : 'default'} maximumDate={max ? toDate(max) : undefined} minimumDate={min ? toDate(min) : undefined}
        onChange={(e, d) => { setOpen(false); if (e.type === 'set' && d) onChange(toISO(d)); }} /> : null}
    </Labelled>
  );
}
export function Toggle({ label, detail, value, onChange }: { label: string; detail?: string; value: boolean; onChange: (v: boolean) => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.l, paddingVertical: space.xs }}>
      <View style={{ flex: 1 }}><Txt v="strong">{label}</Txt>{detail ? <Txt v="small" tone="muted">{detail}</Txt> : null}</View>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ false: t.line, true: t.slots[0] }} thumbColor="#FFFFFF" />
    </View>
  );
}
export function MonthSwitch({ ym, onChange, maxAhead = 12 }: { ym: YM; onChange: (ym: YM) => void; maxAhead?: number }) {
  return <Stepper label={monthLabel(ym)} onPrev={() => onChange(shiftYM(ym, -1))} onNext={() => onChange(shiftYM(ym, 1))} atEnd={ymKey(ym) >= ymKey(currentYM()) + maxAhead} />;
}
export function Stepper({ label, onPrev, onNext, atEnd }: { label: string; onPrev: () => void; onNext: () => void; atEnd?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: t.surface, borderRadius: radius.control }}>
      <IconButton name="chevron-left" label="Earlier" onPress={onPrev} />
      <View style={{ flex: 1, alignItems: 'center' }}><Txt v="strong">{label}</Txt></View>
      {atEnd ? <View style={{ width: 48 }} /> : <IconButton name="chevron-right" label="Later" onPress={onNext} />}
    </View>
  );
}
