import { describe, expect, it } from 'vitest';
import { rankResults, type Settlement } from '../src/lib/search';
import type { Poi } from '../src/lib/types';

const METERS_PER_DEGREE = 110_574;
const poi = (id: string, name: string, metersNorth: number, extra: Partial<Poi> = {}): Poi => ({ id, name, cat: 'food', lng: 105, lat: 21 + metersNorth / METERS_PER_DEGREE, score: 3, ...extra });

describe('xếp kết quả tìm kiếm', () => {
  const settlement = (id: string, name: string, placeType: string): Settlement => ({ id, name, placeType, lat: 21, lng: 105 });
  const street = poi('street', 'Đường Phạm Văn Đồng', 0);
  it('địa danh khớp tên đứng trước tên đường, nơi lớn đứng trước nơi nhỏ', () => {
    const results = rankResults('dong van', [settlement('hamlet', 'Đồng Văn', 'hamlet'), settlement('other', 'Đinh Văn', 'city'), settlement('town', 'Đồng Văn', 'town')], [street]);
    expect(results.map(r => r.id)).toEqual(['town', 'hamlet', 'street']);
  });
  it('"sapa" tìm ra Sa Pa', () => {
    expect(rankResults('sapa', [settlement('quarter', 'Sapa Nhỏ', 'quarter'), settlement('sapa', 'Sa Pa', 'city')], [])[0].id).toBe('sapa');
  });
});
