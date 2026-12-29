import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { useI18n } from '@/i18n';
import { colors, useTheme } from '@/theme';

/**
 * Stroke icons, 24×24, 1.8 stroke with round caps — the `.i` class in the design files.
 * Paths are copied from `design/premium/Android*.dc.html`; the few extras follow the same grid.
 */
export const ICONS = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  explore: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.5 8.5l-2 5-5 2 2-5z',
  chat: 'M4 5h16v11H9l-5 4z',
  ranks: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4v3h-4z',
  wallet: 'M4 7h15a1 1 0 0 1 1 1v11H5a1 1 0 0 1-1-1V6a2 2 0 0 1 2-2h11v3M16 13h1',
  search: 'M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14zM20 20l-4-4',
  spark: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18',
  mic: 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  arrowUp: 'M12 19V5M6 11l6-6 6 6',
  back: 'M15 6l-6 6 6 6',
  chevronDown: 'M6 9l6 6 6-6',
  chevronRight: 'M9 6l6 6-6 6',
  chevronUp: 'M6 15l6-6 6 6',
  check: 'M5 12.5 10 17l9-10',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  regenerate: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7',
  history: 'M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4M12 8v4l3 2',
  plus: 'M12 5v14M5 12h14',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5v.5',
  flame: 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z',
  bookmark: 'M6 3h12v18l-6-4-6 4z',
  share: 'M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 3v12M7 8l5-5 5 5',
  key: 'M12 15a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM10.8 12.2 20 3M17 6l2.5 2.5M14.5 8.5l2 2',
  close: 'M6 6l12 12M18 6 6 18',
  flag: 'M5 21V4M5 4h12l-2.5 4L17 12H5',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  logout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4',
  wifiOff:
    'M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5-2.7M19 13a10 10 0 0 0-2.2-1.6M2 9.5a15 15 0 0 1 4.3-2.8M22 9.5A15 15 0 0 0 11 5.1M12 20h.01',
  menu: 'M4 7h16M4 12h16M4 17h10',
  code: 'M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 4l-3 16',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  comment: 'M5 5h14v10H10l-4 3.5V15H5z',
  remix: 'M4 7h11l-3-3M20 17H9l3 3M17 7a3 3 0 0 1 3 3M7 17a3 3 0 0 1-3-3',
  play: 'M8 5.5v13l10-6.5z',
  external: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  plug: 'M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4',
  news: 'M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 12.5h7M7 16h4',
  layers: 'M12 3 3 8l9 5 9-5zM3 13l9 5 9-5',
  // Dock (thin, Muse-style) and top-chrome glyphs from the approved design canvas.
  dockHome: 'M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z',
  dockExplore: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM15 9l-1.8 4.2L9 15l1.8-4.2z',
  dockChat: 'M12 4c4.7 0 8 3 8 7s-3.3 7-8 7c-1 0-2-.1-2.9-.4L5 19.5l1.1-3.6C4.8 14.6 4 12.9 4 11c0-4 3.3-7 8-7z',
  dockRanks: 'M5 20h14M7 17V9m5 8V5m5 12v-6M6 9h2m3-4h2m3 6h2',
  dockWallet: 'M4 7.5h14.5A1.5 1.5 0 0 1 20 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5zm0 0V6a2 2 0 0 1 2-2h9v3.5M16 14h.5',
  menu2: 'M5 9h14M5 15h14',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5h4',
  eyeOff: 'M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6zM4 20 20 4',
  globe: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM3.5 12h17M12 3.5c2.5 2.6 2.5 14.4 0 17M12 3.5c-2.5 2.6-2.5 14.4 0 17',
  file: 'M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 17h4',
  build: 'M4 20h16M6 16l4-10 4 6 2-3 2 7',
  infoCircle: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 11v5M12 8h.01',
  embed: 'm8 8-4 4 4 4m8-8 4 4-4 4',
  arrowUpRight: 'M7 17 17 7M9 7h8v8',
  speaker: 'M4 10v4h4l5 4V6L8 10zm12-1a4 4 0 0 1 0 6',
  thumbUp: 'M7 11v9H4v-9zm0 0 4-7a2 2 0 0 1 2 2v4h6a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 17.8 20H7',
  retry: 'M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5',
  gift: 'M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-2-4-6-3-5 0m5 0c2-4 6-3 5 0',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  fingerprint: 'M7 11a5 5 0 0 1 10 0v2M12 11v5M9 12.5V15a6 6 0 0 0 1 3M15 13v2a8 8 0 0 1-1 4M4.5 9a8 8 0 0 1 15 0',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4',
  moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  phone: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2',
  pulse: 'M3 12h4l2-5 4 10 2-5h6',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2-1.2L14 3h-4l-.6 2.6a7 7 0 0 0-2 1.2l-2.3-.9-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2 1.2L10 21h4l.6-2.6a7 7 0 0 0 2-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z',
  stack: 'M4 7l8-4 8 4-8 4zm0 5 8 4 8-4M4 17l8 4 8-4',
  keyRound: 'M8 19a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm3-7 9-9m-3 3 3 3',
  wave: 'M5 10v4M9 7v10M13 4v16M17 8v8M21 11v2',
  eye: 'M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12zm9.5 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  briefcase: 'M4 8h16v11H4zM9 8V5h6v3',
} as const;

export type IconName = keyof typeof ICONS;

export interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  /** Fill for closed shapes (e.g. a saved bookmark). */
  fill?: string;
  strokeWidth?: number;
}

/** Icons that point along the reading direction and mirror in Persian. */
const DIRECTIONAL = new Set<string>(['back', 'chevronRight', 'arrowUpRight', 'logout']);

export function Icon({ name, size = 22, color = colors.ink, fill = 'none', strokeWidth = 1.8 }: IconProps) {
  useTheme();
  const { isRTL } = useI18n();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={isRTL && DIRECTIONAL.has(name) ? MIRROR : undefined}>
      <Path d={ICONS[name]} fill={fill} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

const MIRROR = { transform: [{ scaleX: -1 }] };

/** Filled square used by the "stop generating" button. */
export function StopGlyph({ size = 14, color = colors.onOrange }: { size?: number; color?: string }) {
  useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 14 14">
      <Rect x={1} y={1} width={12} height={12} rx={2.5} fill={color} />
    </Svg>
  );
}

/**
 * The Vigas mark: two cassette reels on a baseline, the left hub orange. Same drawing as the
 * website's LogoMark and the app icon. `size` sets the height (× 0.75) like on the website;
 * the mark is 1.8 times as wide as it is tall.
 */
export function LogoMark({ size = 22, color = colors.orange, ink }: { size?: number; color?: string; ink?: string }) {
  const { colors: c } = useTheme();
  const stroke = ink ?? c.ink;
  const height = Math.round(size * 0.75);
  const width = Math.round(height * 1.8);
  return (
    <Svg width={width} height={height} viewBox="5 26 90 50" fill="none">
      <Circle cx={29} cy={50} r={17} stroke={stroke} strokeWidth={6.5} />
      <Circle cx={71} cy={50} r={17} stroke={stroke} strokeWidth={6.5} />
      <Line x1={29} y1={67} x2={71} y2={67} stroke={stroke} strokeWidth={6.5} strokeLinecap="round" />
      <Circle cx={29} cy={50} r={6.2} fill={color} />
      <Circle cx={71} cy={50} r={3.4} fill={stroke} />
    </Svg>
  );
}
