export type WheelPrizeType = 'tokens' | 'playtime' | 'reward' | 'none';

export interface WheelPrize {
  id: string;
  label: string;
  type: WheelPrizeType;
  value: number;
  chancePercent: number;
  color: string;
  isActive: boolean;
}

export const DEFAULT_WHEEL_PRIZES: WheelPrize[] = [
  { id: 'w-5tok', label: '5 Tokens', type: 'tokens', value: 5, chancePercent: 35, color: '#FFC93C', isActive: true },
  { id: 'w-15tok', label: '15 Tokens', type: 'tokens', value: 15, chancePercent: 20, color: '#36D9A0', isActive: true },
  { id: 'w-15min', label: '15m Playtime', type: 'playtime', value: 15, chancePercent: 15, color: '#5CC8FF', isActive: true },
  { id: 'w-50tok', label: '50 Tokens', type: 'tokens', value: 50, chancePercent: 5, color: '#B39CFF', isActive: true },
  { id: 'w-none', label: 'Try Again', type: 'none', value: 0, chancePercent: 25, color: '#FF5A5F', isActive: true },
];
