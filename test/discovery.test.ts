import { describe, expect, it } from 'vitest';
import { dropDuplicates, pickAnnouncement } from '../src/lib/radar';
import { findSavedPlace, rankResults, type Settlement } from '../src/lib/search';
import type { Fix, Place, Poi } from '../src/lib/types';

const METERS_PER_DEGREE = 110_574;
const poi = (id: string, name: string, metersNorth: number, extra: Partial<Poi> = {}): Poi => ({ id, name, cat: 'food', lng: 105, lat: 21 + metersNorth / METERS_PER_DEGREE, score: 3, ...extra });
const northbound: Fix = { lng: 105, lat: 21, t: 0, acc: 5, ele: null, speed: 10, heading: 0 };

describe('radar tự báo', () => {
  it('chỉ báo điểm ở gần phía trước', () => {
    expect(pickAnnouncement([poi('1', 'Quán xa', 2900)], northbound, [])).toBeUndefined();
    expect(pickAnnouncement([poi('2', 'Quán phía sau', -200)], northbound, [])).toBeUndefined();
    expect(pickAnnouncement([poi('1', 'Quán xa', 2900), poi('3', 'Quán gần', 400)], northbound, [])?.id).toBe('3');
  });
  it('không báo lại một quán dù nó có hai bản ghi', () => {
    const first = poi('1', 'PIZZA HERE Restaurant & Delivery', 300), second = poi('2', 'Pizza Here | Restaurant & Delivery', 350);
    expect(pickAnnouncement([second], northbound, [first])).toBeUndefined();
  });
  it('gộp bản ghi trùng, giữ bản nhiều thông tin, không gộp hai chi nhánh ở xa nhau', () => {
    const merged = dropDuplicates([poi('1', 'Phở Thìn', 0, { score: 1 }), poi('2', 'PHỞ THÌN', 50, { score: 4 }), poi('3', 'Phở Thìn', 5000)]);
    expect(merged.map(p => p.id).sort()).toEqual(['2', '3']);
  });
  it('không gộp các tên khác nhau viết bằng chữ khác Latin', () => {
    expect(dropDuplicates([poi('1', '河江酒店', 0), poi('2', '同文酒店', 10)])).toHaveLength(2);
  });
});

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

describe('nhận ra địa điểm đã lưu', () => {
  const saved = (id: string, name: string, metersNorth: number): Place => ({ ...poi(id, name, metersNorth), cat: 'view', status: 'want', rating: 0, note: '', photos: [], createdAt: 0 });
  const found = (name: string, metersNorth = 0) => findSavedPlace(poi('google-link', name, metersNorth), [saved('xa', 'Tiệm Lẩu Hẻm', 90), saved('gần', 'TIỆM LẨU HẺM', 20), saved('khác', 'Chill in Vĩnh Hy', 0)])?.id;
  it('cùng tên và nằm sát thì là một, dù khác loại và khác cách viết hoa', () => expect(found('Tiệm Lẩu Hẻm')).toBe('gần'));
  it('cùng tên nhưng ở xa thì là chi nhánh khác', () => expect(found('Tiệm Lẩu Hẻm', 5000)).toBeUndefined());
  it('khác tên thì không gộp, dù ở cùng một chỗ', () => expect(found('Cafe Vĩnh Hy')).toBeUndefined());
  it('điểm không có tên thì không gộp', () => expect(findSavedPlace(poi('google-link', '', 0), [saved('1', '', 0)])).toBeUndefined());
});
