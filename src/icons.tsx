import React, { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Polygon, Polyline, Rect } from 'react-native-svg';

/**
 * 앱 전체 아이콘 시스템.
 * 이모지 대신 react-native-svg로 직접 그린 선형 아이콘(24x24 그리드)을 사용한다.
 * filled=true인 아이콘(별/불꽃/하트)은 채움으로 그린다.
 */
export type IconName =
  | 'home' | 'pencil' | 'books' | 'chart' | 'medal' | 'gear'
  | 'check' | 'star' | 'flame' | 'book' | 'camera' | 'image' | 'barcode'
  | 'search' | 'flag' | 'lock' | 'trophy' | 'clock' | 'page' | 'calendar'
  | 'chevron-left' | 'chevron-right' | 'sparkles' | 'paw' | 'heart' | 'crown'
  | 'rocket' | 'rainbow' | 'sprout' | 'egg' | 'rabbit' | 'cat' | 'fox' | 'owl'
  | 'panda' | 'unicorn' | 'whale' | 'lion' | 'butterfly' | 'dragon' | 'gem'
  | 'backpack' | 'compass' | 'hourglass' | 'footprints' | 'comet' | 'moon'
  | 'layers' | 'target' | 'globe' | 'x';

interface IconProps {
  name: IconName | string;
  size?: number;
  color?: string;
  filled?: boolean;
  strokeWidth?: number;
}

export function Icon({ name, size = 24, color = '#3B2A6D', filled = false, strokeWidth = 2 }: IconProps) {
  const s = {
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };
  const f = { fill: color, stroke: color, strokeWidth: 1.4, strokeLinejoin: 'round' as const };
  let body: React.ReactNode = null;
  switch (name) {
    case 'home':
      body = (<><Path d="M4 11 L12 4 L20 11" {...s} /><Path d="M6 9.5 V20 H18 V9.5" {...s} /><Path d="M10 20 V14.5 H14 V20" {...s} /></>);
      break;
    case 'pencil':
      body = (<><Path d="M4 20 L5.2 15.8 L16.6 4.4 a2.1 2.1 0 0 1 3 3 L8.2 18.8 Z" {...s} /><Path d="M14.8 6.2 L17.8 9.2" {...s} /></>);
      break;
    case 'books':
      body = (<><Path d="M5 4 H9 V20 H5 Z" {...s} /><Path d="M9 5 H13 V20 H9" {...s} /><Path d="M13.8 5.6 L17.6 4.6 L20 19 L16.4 20 Z" {...s} /></>);
      break;
    case 'chart':
      body = (<><Path d="M4 4 V20 H20" {...s} /><Rect x={7} y={13} width={3} height={5} rx={1} fill={color} /><Rect x={11.5} y={9} width={3} height={9} rx={1} fill={color} /><Rect x={16} y={6} width={3} height={12} rx={1} fill={color} /></>);
      break;
    case 'medal':
      body = (<><Path d="M8.5 3 L12 9 L15.5 3" {...s} /><Circle cx={12} cy={15.5} r={5.5} {...s} /><Path d="M12 12.6 L13 14.6 L15.2 14.9 L13.6 16.4 L14 18.6 L12 17.5 L10 18.6 L10.4 16.4 L8.8 14.9 L11 14.6 Z" fill={color} /></>);
      break;
    case 'gear':
      body = (<><Circle cx={12} cy={12} r={3.2} {...s} /><Path d="M12 3.5 V6 M12 18 V20.5 M3.5 12 H6 M18 12 H20.5 M6 6 L7.8 7.8 M16.2 16.2 L18 18 M18 6 L16.2 7.8 M7.8 16.2 L6 18" {...s} /></>);
      break;
    case 'check':
      body = <Polyline points="4.5,12.5 10,18 19.5,6.5" {...s} strokeWidth={strokeWidth + 0.6} />;
      break;
    case 'x':
      body = <Path d="M6 6 L18 18 M18 6 L6 18" {...s} />;
      break;
    case 'star':
      body = <Path d="M12 3.4 L14.6 8.9 L20.6 9.6 L16.1 13.7 L17.5 19.6 L12 16.4 L6.5 19.6 L7.9 13.7 L3.4 9.6 L9.4 8.9 Z" {...(filled ? f : s)} />;
      break;
    case 'flame':
      body = (<><Path d="M12 3 C13.5 6.5 17 8.6 17 13 a5 5 0 0 1 -10 0 C7 9.8 9.3 8 10.2 5.6 C10.8 7.3 11.6 8.2 12.6 8.6 C12.2 6.6 12 4.8 12 3 Z" {...(filled ? f : s)} /></>);
      break;
    case 'book':
      body = (<><Path d="M12 6 C10 4.4 7 4 4.5 4.6 V19 C7 18.4 10 18.8 12 20.4 C14 18.8 17 18.4 19.5 19 V4.6 C17 4 14 4.4 12 6 Z" {...s} /><Path d="M12 6 V20.4" {...s} /></>);
      break;
    case 'camera':
      body = (<><Rect x={3.5} y={7.5} width={17} height={12} rx={3} {...s} /><Path d="M8.5 7.5 L10 4.5 H14 L15.5 7.5" {...s} /><Circle cx={12} cy={13.5} r={3.4} {...s} /></>);
      break;
    case 'image':
      body = (<><Rect x={3.5} y={5} width={17} height={14} rx={3} {...s} /><Circle cx={9} cy={10} r={1.8} fill={color} /><Path d="M4.5 17 L10 12 L14 15.5 L17 13 L20 16" {...s} /></>);
      break;
    case 'barcode':
      body = (<><Path d="M4 5 V19 M7.5 5 V19 M10.5 5 V19 M13 5 V19 M16.5 5 V19 M20 5 V19" {...s} strokeWidth={2.4} /></>);
      break;
    case 'search':
      body = (<><Circle cx={10.5} cy={10.5} r={6.5} {...s} /><Path d="M15.5 15.5 L20.5 20.5" {...s} /></>);
      break;
    case 'flag':
      body = (<><Path d="M5.5 21 V4" {...s} /><Path d="M5.5 4.8 C8.5 3.4 11 6 14 4.8 C15.6 4.2 17.2 4.3 18.5 4.8 V11.5 C15.5 10.2 13 12.8 10 11.6 C8.4 11 6.8 10.9 5.5 11.4" {...s} /></>);
      break;
    case 'lock':
      body = (<><Rect x={5.5} y={10.5} width={13} height={9.5} rx={2.5} {...s} /><Path d="M8.5 10.5 V8 a3.5 3.5 0 0 1 7 0 V10.5" {...s} /><Circle cx={12} cy={15.2} r={1.6} fill={color} /></>);
      break;
    case 'trophy':
      body = (<><Path d="M7 4 H17 V9 a5 5 0 0 1 -10 0 Z" {...s} /><Path d="M7 5.5 H4.5 a2.8 2.8 0 0 0 2.9 4.4 M17 5.5 H19.5 a2.8 2.8 0 0 1 -2.9 4.4" {...s} /><Path d="M12 14 V17.5 M8.5 20.5 H15.5 M10 17.5 H14 L14.6 20.5 H9.4 Z" {...s} /></>);
      break;
    case 'clock':
      body = (<><Circle cx={12} cy={12} r={8.5} {...s} /><Path d="M12 7.5 V12 L15.5 14" {...s} /></>);
      break;
    case 'page':
      body = (<><Path d="M6.5 3.5 H15 L18.5 7 V20.5 H6.5 Z" {...s} /><Path d="M15 3.5 V7 H18.5" {...s} /><Path d="M9.5 12 H15.5 M9.5 15.5 H15.5" {...s} /></>);
      break;
    case 'calendar':
      body = (<><Rect x={4} y={5.5} width={16} height={15} rx={3} {...s} /><Path d="M4 10 H20 M8.5 3.5 V7 M15.5 3.5 V7" {...s} /><Circle cx={8.6} cy={14.4} r={1.3} fill={color} /><Circle cx={12.4} cy={14.4} r={1.3} fill={color} /><Circle cx={16.2} cy={14.4} r={1.3} fill={color} /></>);
      break;
    case 'chevron-left':
      body = <Polyline points="14.5,5 8,12 14.5,19" {...s} strokeWidth={strokeWidth + 0.6} />;
      break;
    case 'chevron-right':
      body = <Polyline points="9.5,5 16,12 9.5,19" {...s} strokeWidth={strokeWidth + 0.6} />;
      break;
    case 'sparkles':
      body = (<><Path d="M10 4 L11.4 8.6 L16 10 L11.4 11.4 L10 16 L8.6 11.4 L4 10 L8.6 8.6 Z" fill={color} /><Path d="M17.5 13.5 L18.3 16.2 L21 17 L18.3 17.8 L17.5 20.5 L16.7 17.8 L14 17 L16.7 16.2 Z" fill={color} /><Circle cx={18.5} cy={6.5} r={1.4} fill={color} /></>);
      break;
    case 'paw':
      body = (<><Ellipse cx={12} cy={15.8} rx={4.6} ry={3.8} fill={color} /><Circle cx={5.6} cy={11.4} r={2} fill={color} /><Circle cx={9.2} cy={8.2} r={2.1} fill={color} /><Circle cx={14.8} cy={8.2} r={2.1} fill={color} /><Circle cx={18.4} cy={11.4} r={2} fill={color} /></>);
      break;
    case 'heart':
      body = <Path d="M12 20 C6 15.5 3.8 12.4 3.8 9.3 a4.4 4.4 0 0 1 8.2-2.2 a4.4 4.4 0 0 1 8.2 2.2 C20.2 12.4 18 15.5 12 20 Z" {...(filled ? f : s)} />;
      break;
    case 'crown':
      body = (<><Path d="M4 17.5 L3.2 8.5 L8.4 12 L12 5.5 L15.6 12 L20.8 8.5 L20 17.5 Z" {...s} /><Path d="M4.8 20.5 H19.2" {...s} /></>);
      break;
    case 'rocket':
      body = (<><Path d="M12 3 C15 5.8 16.5 9.5 16.2 14 L12 17 L7.8 14 C7.5 9.5 9 5.8 12 3 Z" {...s} /><Circle cx={12} cy={10} r={2.2} {...s} /><Path d="M7.9 13.5 C5.8 14.6 4.6 16.8 4.5 19.5 C6.6 19.2 8.4 18.3 9.6 16.8 M16.1 13.5 C18.2 14.6 19.4 16.8 19.5 19.5 C17.4 19.2 15.6 18.3 14.4 16.8" {...s} /><Path d="M10.8 18.6 C11.2 20 11.6 20.8 12 21.4 C12.4 20.8 12.8 20 13.2 18.6" {...s} /></>);
      break;
    case 'rainbow':
      body = (<><Path d="M4 18 a8 8 0 0 1 16 0" {...s} /><Path d="M7 18 a5 5 0 0 1 10 0" {...s} /><Path d="M10 18 a2 2 0 0 1 4 0" {...s} /><Path d="M3 20.5 H21" {...s} /></>);
      break;
    case 'sprout':
      body = (<><Path d="M12 21 V12" {...s} /><Path d="M12 12 C12 8.5 9.5 6.2 5.8 6 C6 9.8 8.2 12 12 12 Z" {...s} /><Path d="M12 10.5 C12 7.4 14.2 5.2 17.8 5 C17.6 8.6 15.6 10.6 12 10.5 Z" {...s} /></>);
      break;
    case 'egg':
      body = (<><Path d="M12 3.5 C15.5 7 17.5 10.6 17.5 14.2 a5.5 5.5 0 0 1 -11 0 C6.5 10.6 8.5 7 12 3.5 Z" {...s} /><Path d="M7.2 13.5 L10 11.8 L12.4 13.8 L15 11.8 L16.9 13.5" {...s} /></>);
      break;
    case 'rabbit':
      body = (<><Ellipse cx={9} cy={7} rx={2.2} ry={4.4} {...s} /><Ellipse cx={15} cy={7} rx={2.2} ry={4.4} {...s} /><Circle cx={12} cy={16.5} r={5} {...s} /><Circle cx={10.3} cy={15.8} r={0.9} fill={color} /><Circle cx={13.7} cy={15.8} r={0.9} fill={color} /><Path d="M11 18.4 H13" {...s} /></>);
      break;
    case 'cat':
      body = (<><Path d="M5.5 10 L4.8 4.8 L9.6 7.4 M18.5 10 L19.2 4.8 L14.4 7.4" {...s} /><Circle cx={12} cy={13.5} r={7} {...s} /><Circle cx={9.5} cy={13} r={1} fill={color} /><Circle cx={14.5} cy={13} r={1} fill={color} /><Path d="M10.8 16.2 Q12 17.2 13.2 16.2 M3.8 14.8 L7 15.4 M20.2 14.8 L17 15.4" {...s} /></>);
      break;
    case 'fox':
      body = (<><Path d="M4.5 4.5 L9.5 7.5 H14.5 L19.5 4.5 L18.6 12 C18 16.5 15.4 19.4 12 20.6 C8.6 19.4 6 16.5 5.4 12 Z" {...s} /><Path d="M8.6 15.6 Q12 19.6 15.4 15.6" {...s} /><Circle cx={9.2} cy={11.6} r={1} fill={color} /><Circle cx={14.8} cy={11.6} r={1} fill={color} /></>);
      break;
    case 'owl':
      body = (<><Path d="M6.5 5.5 L9.5 7.5 M17.5 5.5 L14.5 7.5" {...s} /><Ellipse cx={12} cy={13.5} rx={6.8} ry={7.4} {...s} /><Circle cx={9.4} cy={11.8} r={2.2} {...s} /><Circle cx={14.6} cy={11.8} r={2.2} {...s} /><Circle cx={9.4} cy={11.8} r={0.9} fill={color} /><Circle cx={14.6} cy={11.8} r={0.9} fill={color} /><Path d="M10.9 15 L12 16.4 L13.1 15" {...s} /></>);
      break;
    case 'panda':
      body = (<><Circle cx={6.2} cy={6.4} r={3} {...s} /><Circle cx={17.8} cy={6.4} r={3} {...s} /><Circle cx={12} cy={13.4} r={7.2} {...s} /><Ellipse cx={9.3} cy={12.6} rx={1.9} ry={2.4} fill={color} transform="rotate(-18 9.3 12.6)" /><Ellipse cx={14.7} cy={12.6} rx={1.9} ry={2.4} fill={color} transform="rotate(18 14.7 12.6)" /><Path d="M10.9 16.6 Q12 17.5 13.1 16.6" {...s} /></>);
      break;
    case 'unicorn':
      body = (<><Path d="M13.5 3.5 L15.8 8.6" {...s} /><Path d="M8 20.5 V12.5 C8 8.8 10.8 6.4 14.6 6.6 C17.8 6.8 19.8 9 19.8 12 L19.8 13.6 a2.4 2.4 0 0 1 -2.4 2.4 H14.5" {...s} /><Path d="M8 12.5 C6.2 14.4 5.6 17 6 20.5 M8.2 9.6 L5.4 7.2 L6 11.4" {...s} /><Circle cx={14.8} cy={11.4} r={1} fill={color} /><Circle cx={17.6} cy={14.2} r={0.8} fill={color} /></>);
      break;
    case 'whale':
      body = (<><Path d="M3.5 14.5 C6 9.5 11 7.5 15.5 9.2 C17.8 10 19 8.6 19.6 6.6 C21 8.8 20.6 11.6 19.4 13.4 C18.2 17.2 14.6 19.6 10.4 19.4 C6.8 19.2 4.4 17.4 3.5 14.5 Z" {...s} /><Circle cx={8.4} cy={13.4} r={1} fill={color} /><Path d="M5 17.4 Q9 19 13 18.2 M9.5 6.4 C9.5 5 10.4 4.2 11.6 3.8 M12.6 6.2 C13.2 4.9 14.2 4.3 15.3 4.2" {...s} /></>);
      break;
    case 'lion':
      body = (<><Circle cx={12} cy={12} r={8.6} {...s} strokeDasharray="3.2 2.6" /><Circle cx={12} cy={12.4} r={5.2} {...s} /><Circle cx={10.2} cy={11.6} r={0.9} fill={color} /><Circle cx={13.8} cy={11.6} r={0.9} fill={color} /><Path d="M10.9 14.6 Q12 15.5 13.1 14.6" {...s} /></>);
      break;
    case 'butterfly':
      body = (<><Ellipse cx={7.6} cy={8.6} rx={4} ry={3.2} {...s} transform="rotate(-24 7.6 8.6)" /><Ellipse cx={16.4} cy={8.6} rx={4} ry={3.2} {...s} transform="rotate(24 16.4 8.6)" /><Ellipse cx={8} cy={15.6} rx={3.4} ry={2.7} {...s} transform="rotate(20 8 15.6)" /><Ellipse cx={16} cy={15.6} rx={3.4} ry={2.7} {...s} transform="rotate(-20 16 15.6)" /><Path d="M12 7.5 V18 M12 7.5 C10.8 5.8 9.6 5 8.2 4.8 M12 7.5 C13.2 5.8 14.4 5 15.8 4.8" {...s} /></>);
      break;
    case 'dragon':
      body = (<><Path d="M7 20.5 C5.6 16.8 6.6 13.8 9.4 12.2 L8 8.6 L11.4 10.4 C13.4 8.4 16.6 8 19 9.6 L17.2 12.4 C18.8 14.6 18.4 17.8 16.4 19.6" {...s} /><Path d="M9.8 12.6 L6.2 10.8 L7.4 14.6 M14.8 15.2 Q16.6 16.4 18 15.6" {...s} /><Circle cx={14.6} cy={11.8} r={1} fill={color} /><Path d="M16.8 8.2 L17.8 5.4 M13.6 8.6 L13.4 5.6" {...s} /></>);
      break;
    case 'gem':
      body = (<><Path d="M7 4.5 H17 L20.5 9.5 L12 20 L3.5 9.5 Z" {...s} /><Path d="M3.5 9.5 H20.5 M12 20 L8.6 9.5 L10.8 4.5 M12 20 L15.4 9.5 L13.2 4.5" {...s} /></>);
      break;
    case 'backpack':
      body = (<><Path d="M6.5 20.5 V10 a5.5 5.5 0 0 1 11 0 V20.5 Z" {...s} /><Path d="M9.5 5.2 a2.5 2.5 0 0 1 5 0 M9.5 20.5 V15.5 a2.5 2.5 0 0 1 5 0 V20.5" {...s} /></>);
      break;
    case 'compass':
      body = (<><Circle cx={12} cy={12} r={8.6} {...s} /><Polygon points="15.6,8.4 13.4,13.4 8.4,15.6 10.6,10.6" {...s} /><Circle cx={12} cy={12} r={1.1} fill={color} /></>);
      break;
    case 'hourglass':
      body = (<><Path d="M7 3.5 H17 M7 20.5 H17 M8 3.5 C8 8 11 9.6 12 12 C13 9.6 16 8 16 3.5 M8 20.5 C8 16 11 14.4 12 12 C13 14.4 16 16 16 20.5" {...s} /></>);
      break;
    case 'footprints':
      body = (<><Ellipse cx={8.4} cy={8.6} rx={2.7} ry={4} {...s} transform="rotate(-12 8.4 8.6)" /><Ellipse cx={15.8} cy={15.6} rx={2.7} ry={4} {...s} transform="rotate(-12 15.8 15.6)" /></>);
      break;
    case 'comet':
      body = (<><Circle cx={16.6} cy={7.4} r={3.6} {...s} /><Path d="M13.8 10.2 L4.5 19.5 M15.8 11.6 L8.6 19.8 M12.4 8.6 L5.2 15.4" {...s} /></>);
      break;
    case 'moon':
      body = <Path d="M19.5 15.5 A8.4 8.4 0 1 1 8.5 4.5 A6.8 6.8 0 0 0 19.5 15.5 Z" {...s} />;
      break;
    case 'layers':
      body = (<><Path d="M12 4 L21 9 L12 14 L3 9 Z" {...s} /><Path d="M4.5 13.5 L12 17.6 L19.5 13.5 M4.5 17.5 L12 21.6 L19.5 17.5" {...s} transform="translate(0 -1.4)" /></>);
      break;
    case 'target':
      body = (<><Circle cx={12} cy={12} r={8.6} {...s} /><Circle cx={12} cy={12} r={5} {...s} /><Circle cx={12} cy={12} r={1.8} fill={color} /></>);
      break;
    case 'globe':
      body = (<><Circle cx={12} cy={12} r={8.6} {...s} /><Path d="M3.4 12 H20.6 M12 3.4 C9.6 6 8.4 9 8.4 12 C8.4 15 9.6 18 12 20.6 C14.4 18 15.6 15 15.6 12 C15.6 9 14.4 6 12 3.4 Z" {...s} /></>);
      break;
    default:
      body = <Path d="M12 3.4 L14.6 8.9 L20.6 9.6 L16.1 13.7 L17.5 19.6 L12 16.4 L6.5 19.6 L7.9 13.7 L3.4 9.6 L9.4 8.9 Z" {...s} />;
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {body}
    </Svg>
  );
}

/** 체크박스: 둥근 사각형 + 체크 표시를 SVG로 그린다. */
export function Checkbox({ checked, size = 28, color = '#2BB3A3' }: { checked: boolean; size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x={3} y={3} width={18} height={18} rx={6} fill={checked ? color : '#FFFFFF'} stroke={checked ? color : '#C9BBFF'} strokeWidth={2} />
      {checked && (
        <Polyline points="7.5,12.5 10.8,15.8 16.8,8.4" stroke="#FFFFFF" strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      )}
    </Svg>
  );
}

/** 별점 한 개. */
export function StarIcon({ filled, size = 34 }: { filled: boolean; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M12 3.2 L14.7 8.8 L20.8 9.5 L16.2 13.7 L17.6 19.8 L12 16.5 L6.4 19.8 L7.8 13.7 L3.2 9.5 L9.3 8.8 Z"
        fill={filled ? '#FFC24B' : '#EFE9FF'}
        stroke={filled ? '#E8A020' : '#C9BBFF'}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export type CatMood = 'happy' | 'celebrate' | 'sleepy';

/**
 * 마스코트 고양이 "모모". 책을 안고 앉은 모습을 SVG로 직접 그린다.
 * level에 따라 액세서리가 늘어난다: 새싹(1~2) → 리본(3~4) → 스카프(5~6)
 * → 안경(7~8) → 왕관(9) → 왕관+망토(10).
 */
export function CatMascot({
  size = 170,
  level = 1,
  mood = 'happy',
  animated = false,
}: {
  size?: number;
  level?: number;
  mood?: CatMood;
  animated?: boolean;
}) {
  const bob = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!animated) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: -5, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [animated, bob]);

  const fur = '#FFDFC4';
  const furDark = '#F5B97E';
  const patch = '#F2994A';
  const ink = '#3B2A6D';
  const pink = '#FFB3C7';

  const eyes = mood === 'happy' ? (
    <>
      <Circle cx={82} cy={86} r={5} fill={ink} />
      <Circle cx={118} cy={86} r={5} fill={ink} />
      <Circle cx={83.8} cy={84.2} r={1.7} fill="#FFFFFF" />
      <Circle cx={119.8} cy={84.2} r={1.7} fill="#FFFFFF" />
    </>
  ) : (
    <>
      <Path d="M74 88 Q82 80 90 88" stroke={ink} strokeWidth={3.4} strokeLinecap="round" fill="none" />
      <Path d="M110 88 Q118 80 126 88" stroke={ink} strokeWidth={3.4} strokeLinecap="round" fill="none" />
    </>
  );
  const mouth = mood === 'celebrate' ? (
    <Path d="M92 102 Q100 112 108 102 Q100 107 92 102 Z" fill="#B5506B" />
  ) : mood === 'sleepy' ? (
    <Ellipse cx={100} cy={104} rx={4} ry={5} fill="#B5506B" />
  ) : (
    <Path d="M100 100 Q96 106 90.5 103.5 M100 100 Q104 106 109.5 103.5" stroke={ink} strokeWidth={2.6} strokeLinecap="round" fill="none" />
  );

  const accessory = level >= 9 ? (
    <G>
      <Path d="M76 34 L72 16 L88 26 L100 10 L112 26 L128 16 L124 34 Z" fill="#FFC24B" stroke="#E8A020" strokeWidth={2.4} strokeLinejoin="round" />
      <Circle cx={100} cy={25} r={3.4} fill="#EF6AA5" />
      <Circle cx={83} cy={29} r={2.6} fill="#2BB3A3" />
      <Circle cx={117} cy={29} r={2.6} fill="#4B9BFF" />
    </G>
  ) : level >= 7 ? (
    <G>
      <Circle cx={82} cy={86} r={14} fill="none" stroke="#6C4CF1" strokeWidth={3.4} />
      <Circle cx={118} cy={86} r={14} fill="none" stroke="#6C4CF1" strokeWidth={3.4} />
      <Path d="M96 84 Q100 80 104 84 M68 82 L56 76 M132 82 L144 76" stroke="#6C4CF1" strokeWidth={3.4} strokeLinecap="round" fill="none" />
    </G>
  ) : level >= 3 ? (
    <G>
      <Path d="M128 40 L146 30 L145 48 Z" fill="#EF6AA5" />
      <Path d="M128 40 L112 31 L113 49 Z" fill="#F78FB8" />
      <Circle cx={128} cy={40} r={5.4} fill="#E0508A" />
    </G>
  ) : (
    <G>
      <Path d="M100 30 C100 22 95 17 88 16.5 C88.5 24 93 29 100 30 Z" fill="#2BB3A3" />
      <Path d="M100 30 C100.5 21.5 106 16.5 113.5 16.5 C113 24.5 107.5 29.5 100 30 Z" fill="#57C9B8" />
      <Path d="M100 34 V27" stroke="#1E8A7A" strokeWidth={3} strokeLinecap="round" />
    </G>
  );

  const svg = (
    <Svg width={size} height={size * 0.92} viewBox="0 0 200 184">
      {/* 꼬리 */}
      <Path d="M148 150 C176 146 186 124 178 104" stroke={patch} strokeWidth={13} strokeLinecap="round" fill="none" />
      <Path d="M178 104 C176 98 172 93 167 90" stroke={ink} strokeWidth={13} strokeLinecap="round" fill="none" opacity={0.16} />
      {/* 망토 (레벨 10) */}
      {level >= 10 && <Path d="M52 96 C34 122 36 152 48 172 L152 172 C164 152 166 122 148 96 C130 112 70 112 52 96 Z" fill="#6C4CF1" />}
      {/* 몸통 */}
      <Ellipse cx={100} cy={146} rx={52} ry={34} fill={fur} />
      <Ellipse cx={100} cy={154} rx={30} ry={22} fill="#FFF3E4" />
      {/* 스카프 (레벨 5+) */}
      {level >= 5 && level < 9 && (
        <G>
          <Path d="M64 116 Q100 132 136 116 L132 132 Q100 146 68 132 Z" fill="#2BB3A3" />
          <Path d="M122 130 L130 152 L118 156 L112 134 Z" fill="#57C9B8" />
        </G>
      )}
      {/* 귀 */}
      <Path d="M58 62 L50 26 L86 44 Z" fill={fur} />
      <Path d="M142 62 L150 26 L114 44 Z" fill={fur} />
      <Path d="M60 54 L56 36 L76 46 Z" fill={pink} />
      <Path d="M140 54 L144 36 L124 46 Z" fill={pink} />
      {/* 머리 */}
      <Ellipse cx={100} cy={82} rx={54} ry={46} fill={fur} />
      {/* 얼룩 */}
      <Path d="M52 66 C58 48 76 38 92 40 C84 50 84 60 90 68 C76 72 60 72 52 66 Z" fill={patch} opacity={0.85} />
      {/* 이마 줄무늬 */}
      <Path d="M92 42 V52 M100 40 V51 M108 42 V52" stroke={furDark} strokeWidth={4} strokeLinecap="round" />
      {/* 볼터치 */}
      <Ellipse cx={66} cy={100} rx={9} ry={5.4} fill={pink} opacity={0.75} />
      <Ellipse cx={134} cy={100} rx={9} ry={5.4} fill={pink} opacity={0.75} />
      {eyes}
      {/* 코와 입 */}
      <Path d="M95.5 96.5 H104.5 L100 101.5 Z" fill="#E0508A" />
      {mouth}
      {/* 수염 */}
      <Path d="M52 94 L34 90 M53 102 L36 104 M148 94 L166 90 M147 102 L164 104" stroke={ink} strokeWidth={2.2} strokeLinecap="round" opacity={0.55} />
      {accessory}
      {/* 책 */}
      <G>
        <Path d="M100 138 C88 129 70 127 56 131 V164 C70 160 88 162 100 171 C112 162 130 160 144 164 V131 C130 127 112 129 100 138 Z" fill="#FFFFFF" stroke="#E3D9FF" strokeWidth={2.4} />
        <Path d="M100 138 V171" stroke="#E3D9FF" strokeWidth={2.4} />
        <Path d="M56 131 C70 127 88 129 100 138 C112 129 130 127 144 131 L144 138 C130 134 112 136 100 145 C88 136 70 134 56 138 Z" fill="#6C4CF1" />
        <Path d="M66 146 H90 M66 153 H86 M110 146 H134 M110 153 H130" stroke="#C9BBFF" strokeWidth={3} strokeLinecap="round" />
      </G>
      {/* 앞발 */}
      <Ellipse cx={58} cy={150} rx={11} ry={8.4} fill={fur} transform="rotate(-18 58 150)" />
      <Ellipse cx={142} cy={150} rx={11} ry={8.4} fill={fur} transform="rotate(18 142 150)" />
      <Path d="M54 146 V152 M60 145 V151 M140 145 V151 M146 146 V152" stroke={furDark} strokeWidth={2.2} strokeLinecap="round" />
      {/* 뒷발 */}
      <Ellipse cx={62} cy={176} rx={15} ry={7} fill={fur} />
      <Ellipse cx={138} cy={176} rx={15} ry={7} fill={fur} />
      <Path d="M57 172 V178 M65 172 V178 M133 172 V178 M141 172 V178" stroke={furDark} strokeWidth={2.2} strokeLinecap="round" />
    </Svg>
  );

  if (!animated) return svg;
  return <Animated.View style={{ transform: [{ translateY: bob }] }}>{svg}</Animated.View>;
}
