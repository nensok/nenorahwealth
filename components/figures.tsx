import { useState } from 'react';
import { Pressable, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Path, Polygon, Text as SvgText } from 'react-native-svg';
import { font, space } from '@/lib/app/theme';
import { dateLabel, monthShort, parts, type ISODate } from '@/lib/core/dates';
import { money, moneyShort } from '@/lib/core/money';
import { useCurrency } from '@/stores/app';
import { Dot, Txt, useTheme } from './ui';

function useWidth() {
  const [w, setW] = useState(0);
  return [w, (e: LayoutChangeEvent) => setW(Math.round(e.nativeEvent.layout.width))] as const;
}

/** The mark: an N cut by the naira bar, the bar split along the N's own diagonal. */
export function Mark({ size = 40, stem, bar }: { size?: number; stem: string; bar: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel="NoraWealth">
      <Path fill={stem} d="M10 4H33L53.4 37H10ZM67 4H90V37H67ZM10 63H33V96H10ZM46.6 63H90V96H67Z" />
      <Path fill={bar} d="M0 43H38.4L47 57H0ZM44.4 43H100V57H53Z" />
    </Svg>
  );
}

export interface Part { key: string | number; value: number; color: string; /** 0 to 1: how much of this share is used. Omit for a solid share. */ used?: number }
/** The salary band: one bar, cut into shares with the mark's slant. Solid is used, pale is still to go. */
export function Band({ parts: all, height = 28, track, label }: { parts: Part[]; height?: number; track: string; label: string }) {
  const [w, onLayout] = useWidth();
  const list = all.filter((p) => p.value > 0);
  const total = list.reduce((a, p) => a + p.value, 0);
  const slant = height * 0.6, gap = 4;
  let x = 0;
  const room = w - gap * Math.max(0, list.length - 1);
  return (
    <View onLayout={onLayout} style={{ height }} accessible accessibilityRole="image" accessibilityLabel={label}>
      {w > 0 && total > 0 ? (
        <Svg width={w} height={height}>
          {list.map((p, i) => {
            const pw = (p.value / total) * room, x0 = x, x1 = x + pw;
            x = x1 + gap;
            // Outer ends are square; inner cuts lean. Offsets are centred on the true boundary, so widths stay honest.
            const first = i === 0, last = i === list.length - 1, s = slant / 2;
            const L = first ? [x0, x0] : [x0 - s, x0 + s], R = last ? [x1, x1] : [x1 - s, x1 + s];
            const poly = (a: number[], b: number[]) => `${a[0]},0 ${b[0]},0 ${b[1]},${height} ${a[1]},${height}`;
            const f = p.used === undefined ? 1 : Math.max(0, Math.min(1, p.used));
            const cut = [L[0] + (R[0] - L[0]) * f, L[1] + (R[1] - L[1]) * f];
            return [
              <Polygon key={`${p.key}t`} points={poly(L, R)} fill={track} />,
              f < 1 ? <Polygon key={`${p.key}p`} points={poly(L, R)} fill={p.color} opacity={0.38} /> : null,
              f > 0 ? <Polygon key={`${p.key}f`} points={poly(L, cut)} fill={p.color} /> : null,
            ];
          })}
        </Svg>
      ) : w > 0 ? <View style={{ flex: 1, backgroundColor: track }} /> : null}
    </View>
  );
}
/** Progress through a short flow, drawn with the mark's slant. */
export function Steps({ n, at, on, off }: { n: number; at: number; on: string; off: string }) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={`Step ${at + 1} of ${n}`} style={{ flexDirection: 'row', gap: 5, paddingHorizontal: 3 }}>
      {Array.from({ length: n }, (_, i) => <View key={i} style={{ flex: 1, height: 8, transform: [{ skewX: '31deg' }], backgroundColor: i <= at ? on : off }} />)}
    </View>
  );
}
export function Progress({ value, of, color, over }: { value: number; of: number; color: string; over?: string }) {
  const t = useTheme();
  const f = of > 0 ? value / of : value > 0 ? 1 : 0;
  return <View style={{ height: 8, borderRadius: 2, backgroundColor: t.track, overflow: 'hidden' }}><View style={{ height: 8, width: `${Math.max(0, Math.min(1, f)) * 100}%`, backgroundColor: f > 1.00001 && over ? over : color }} /></View>;
}

/** Income beside everything that went out, month by month. Tap a month for its figures. */
export function MonthBars({ data }: { data: { label: string; income: number; out: number }[] }) {
  const t = useTheme(), currency = useCurrency();
  const [w, onLayout] = useWidth();
  const lastUsed = data.reduce((a, d, i) => (d.income || d.out ? i : a), 0);
  const [picked, setPicked] = useState<number | null>(null);
  const at = picked ?? lastUsed;
  const h = 150, base = h - 22, max = Math.max(1, ...data.map((d) => Math.max(d.income, d.out)));
  const slot = w / data.length, bar = Math.min(12, slot * 0.34);
  const y = (n: number) => base - (n / max) * (base - 16);
  const barPath = (x: number, n: number) => {
    const top = y(Math.max(0, n)), r = Math.min(3, (base - top) / 2);
    return `M${x} ${base}V${top + r}Q${x} ${top} ${x + r} ${top}H${x + bar - r}Q${x + bar} ${top} ${x + bar} ${top + r}V${base}Z`;
  };
  const [cIn, cOut] = [t.slots[0], t.slots[3]];
  return (
    <View style={{ gap: space.m }}>
      <View style={{ gap: 2 }}>
        <Txt v="strong">{data[at].label}</Txt>
        <View style={{ flexDirection: 'row', gap: space.l, flexWrap: 'wrap' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Dot color={cIn} /><Txt v="small">In {money(data[at].income, currency)}</Txt></View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Dot color={cOut} /><Txt v="small">Out {money(data[at].out, currency)}</Txt></View>
        </View>
      </View>
      <View onLayout={onLayout} style={{ height: h }}>
        {w > 0 ? (
          <>
            <Svg width={w} height={h}>
              <Line x1={0} x2={w} y1={y(max)} y2={y(max)} stroke={t.line} />
              <SvgText x={0} y={y(max) - 4} fontSize={12} fontFamily={font.regular} fill={t.muted}>{moneyShort(max, currency)}</SvgText>
              <Line x1={0} x2={w} y1={base} y2={base} stroke={t.muted} strokeOpacity={0.5} />
              {data.map((d, i) => {
                const c = slot * i + slot / 2, dim = i === at ? 1 : 0.55;
                return [
                  d.income > 0 ? <Path key={`i${i}`} d={barPath(c - bar - 1, d.income)} fill={cIn} opacity={dim} /> : null,
                  d.out > 0 ? <Path key={`o${i}`} d={barPath(c + 1, d.out)} fill={cOut} opacity={dim} /> : null,
                  <SvgText key={`l${i}`} x={c} y={h - 5} fontSize={12} textAnchor="middle" fontFamily={i === at ? font.bold : font.regular} fill={i === at ? t.ink : t.muted}>{d.label[0]}</SvgText>,
                ];
              })}
            </Svg>
            <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, flexDirection: 'row' }}>
              {data.map((d, i) => <Pressable key={i} style={{ flex: 1 }} onPress={() => setPicked(i)} accessibilityRole="button" accessibilityLabel={`${d.label}: in ${money(d.income, currency)}, out ${money(d.out, currency)}`} />)}
            </View>
          </>
        ) : null}
      </View>
    </View>
  );
}

/** One value over time, labelled at both ends. */
export function TrendLine({ data, color, height = 96 }: { data: { date: ISODate; total: number }[]; color: string; height?: number }) {
  const t = useTheme(), currency = useCurrency();
  const [w, onLayout] = useWidth();
  const [picked, setPicked] = useState<number | null>(null);
  if (data.length < 2) return null;
  const vs = data.map((d) => d.total), lo = Math.min(...vs), hi = Math.max(...vs), span = hi - lo || 1;
  const X = (i: number) => 6 + (i / (data.length - 1)) * (w - 12), Y = (v: number) => 10 + (1 - (v - lo) / span) * (height - 20);
  const at = picked ?? data.length - 1;
  const short = (d: ISODate) => `${monthShort(parts(d).m)} ${parts(d).y}`;
  return (
    <View style={{ gap: 4 }}>
      {picked !== null ? <Txt v="small">{dateLabel(data[at].date)}: {money(data[at].total, currency)}</Txt> : null}
      <View onLayout={onLayout} style={{ height }}>
        {w > 0 ? (
          <>
            <Svg width={w} height={height}>
              <Path d={data.map((d, i) => `${i ? 'L' : 'M'}${X(i)} ${Y(d.total)}`).join('')} stroke={color} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
              <Circle cx={X(at)} cy={Y(vs[at])} r={5} fill={color} stroke={t.surface} strokeWidth={2} />
            </Svg>
            <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, flexDirection: 'row' }}>
              {data.map((d, i) => <Pressable key={i} style={{ flex: 1 }} onPress={() => setPicked(i)} accessibilityRole="button" accessibilityLabel={`${dateLabel(d.date)}: ${money(d.total, currency)}`} />)}
            </View>
          </>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Txt v="small" tone="muted">{short(data[0].date)}</Txt><Txt v="small" tone="muted">{short(data[data.length - 1].date)}</Txt></View>
    </View>
  );
}
