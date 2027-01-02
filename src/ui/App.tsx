import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import MapView from '../map/MapView';
import type { Pack } from '../lib/pack';
import { CATS, CAT_KEYS, poiLabel, type Cat, type LngLat, type Place, type Poi, type Trip } from '../lib/types';
import * as st from '../lib/store';
import { get, set, useApp, type Tab } from '../lib/store';
import { dist, fmtKm, fmtMin, parseCoord } from '../lib/geo';
import { parseGoogleLink, type GoogleLink } from '../lib/googleLink';
import { resolveGoogleLink } from '../lib/googlePlace';
import { findSavedPlace } from '../lib/search';
import * as sh from '../lib/share';
import { copy, isNative, onSharedText, saveFile, shareLink } from '../lib/native';
import { prefetch } from '../lib/live';
import { inRange, renderRecap, stats } from '../lib/recap';
import { isRealRide } from '../lib/recording';
import { createBackup } from '../lib/backup';
import { Icon } from './icons';

const day = (t: number) => new Date(t).toLocaleDateString('vi-VN');
const iso = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'vi-hanh';
const Badge = ({ c, been = true, s = 34 }: { c?: Cat; been?: boolean; s?: number }) => {
  const k = c ? CATS[c].color : '#22262a';
  return <span className="badge" style={{ width: s, height: s, background: been ? k : '#fff', color: been ? '#fff' : k, borderColor: k }}><Icon n={c ?? 'pin'} size={s * 0.62} /></span>;
};
const Btn = ({ i, children, kind = '', ...p }: { i?: string; kind?: string; children?: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) =>
  <button type="button" className={'btn ' + kind} {...p}>{i && <Icon n={i} size={19} />}{children && <span>{children}</span>}</button>;
const IconBtn = ({ i, label, on, ...p }: { i: string; label: string; on?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) =>
  <button type="button" className={'ib' + (on ? ' on' : '')} aria-label={label} title={label} aria-pressed={on} {...p}><Icon n={i} /></button>;
const Out = ({ href, i, kind = '', children }: { href: string; i?: string; kind?: string; children: ReactNode }) =>
  <a className={'btn ' + kind} href={href} target="_blank" rel="noopener noreferrer">{i && <Icon n={i} size={19} />}<span>{children}</span></a>;

/** Hỏi lại trước khi xoá, vì không có cách nào lấy lại. */
function DeleteButton({ label = 'Xoá', question, onDelete }: { label?: string; question: string; onDelete: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <Btn i="trash" onClick={() => setAsking(true)}>{label}</Btn>;
  return <>
    <span>{question}</span>
    <Btn kind="bad" onClick={onDelete}>Xoá</Btn>
    <Btn onClick={() => setAsking(false)}>Giữ lại</Btn>
  </>;
}

/* ================= Tìm kiếm ================= */
/** Từ mức phóng này (cỡ một tỉnh) trở lên mới ưu tiên kết quả gần giữa bản đồ. */
const LOCAL_SEARCH_ZOOM = 9;
const COPY_COORDINATES = matchMedia('(pointer: coarse)').matches
  ? 'chạm giữ vào đúng chỗ trong Google Maps, chép toạ độ rồi dán vào đây.'
  : 'bấm chuột phải vào đúng chỗ trong Google Maps, chép toạ độ rồi dán vào đây.';
const NO_POSITION = isNative
  ? `Không lấy được vị trí từ link này. Hãy ${COPY_COORDINATES}`
  : `Link này không có vị trí của một địa điểm. Mở link trong trình duyệt, chọn địa điểm, đợi tải xong rồi chép lại cả địa chỉ trên thanh địa chỉ. Hoặc ${COPY_COORDINATES}`;
const LINK_HELP = {
  short: `Link rút gọn không có sẵn vị trí. Mở link trong trình duyệt, đợi hiện địa điểm rồi chép cả địa chỉ trên thanh địa chỉ. Hoặc ${COPY_COORDINATES}`,
  place: NO_POSITION,
  noPosition: NO_POSITION,
  unreadable: `Không đọc được link rút gọn này. Hãy chép lại link từ nút Chia sẻ trong Google Maps. Hoặc ${COPY_COORDINATES}`,
  notGoogleMaps: `Đây không phải link Google Maps. Hãy ${COPY_COORDINATES}`,
};
/** `sharedText` là chữ nhận từ nút Chia sẻ của app khác. Đọc được vị trí thì mở luôn địa điểm, không đợi chọn kết quả. */
function Search({ sharedText = '' }: { sharedText?: string }) {
  const s = useApp(), [q, setQ] = useState(sharedText), [hits, setHits] = useState<Poi[] | null>(null), [msg, setMsg] = useState(''), box = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const t = q.trim(); setMsg('');
    if (t.length < 2) { setHits(null); return; }
    const c = parseCoord(t);
    if (c) { setHits([{ id: 'xy', name: `${c[1]}, ${c[0]}`, lng: c[0], lat: c[1], detail: 'Toạ độ' }]); return; }
    const link = parseGoogleLink(t);
    const showLinkPosition = ({ name, lng, lat, detail, cat }: Extract<GoogleLink, { kind: 'position' }>) => {
      const place: Poi = { id: 'google-link', name, lng, lat, cat, detail: detail || 'Từ link Google Maps' };
      if (q === sharedText) pick(place); else { setHits([place]); setMsg(''); }
    };
    let live = true;
    if (link.kind === 'position') { showLinkPosition(link); return; }
    if (isNative && (link.kind === 'short' || link.kind === 'place')) {
      setHits(null); setMsg('Đang đọc link…');
      const h = setTimeout(async () => {
        try {
          const resolved = await resolveGoogleLink(link);
          if (!live) return;
          if (resolved.kind === 'position') showLinkPosition(resolved);
          else setMsg(resolved.kind === 'noPosition' ? LINK_HELP.noPosition : LINK_HELP.unreadable);
        } catch { if (live) setMsg('Không đọc được link lúc này. Kiểm tra mạng rồi thử lại.'); }
      }, 350);
      return () => { live = false; clearTimeout(h); };
    }
    if (link.kind !== 'notGoogleMaps' || /https?:\/\//i.test(t)) { setHits(null); setMsg(LINK_HELP[link.kind]); return; }
    const h = setTimeout(async () => {
      const mine = get().places.filter(p => p.name.toLowerCase().includes(t.toLowerCase())).slice(0, 3).map(p => ({ ...p, detail: 'Đã lưu' }) as Poi);
      try { const r = await st.provider.search(t, st.camera.zoom() >= LOCAL_SEARCH_ZOOM ? st.camera.center() : null); if (live) { setHits([...mine, ...r]); setMsg(r.length || mine.length ? '' : 'Không thấy địa điểm nào. Thử tên ngắn hơn hoặc nhập toạ độ.'); } }
      catch { if (live) { setHits(mine); setMsg('Không tìm được lúc này. Kiểm tra mạng rồi thử lại.'); } }
    }, 350);
    return () => { live = false; clearTimeout(h); };
  }, [q]);
  const pick = (p: Poi) => {
    setQ(''); setHits(null); box.current?.blur();
    const isStop = s.picking && s.editing, place = isStop ? p : findSavedPlace(p, get().places) ?? p;
    if (isStop) st.addStop(place); else set({ sel: place, follow: false });
    st.camera.fly([place.lng, place.lat], 14);
  };
  return <div className="search">
    <form role="search" onSubmit={e => { e.preventDefault(); if (hits?.[0]) pick(hits[0]); }}>
      <Icon n="search" size={20} />
      <input ref={box} id="q" value={q} onChange={e => setQ(e.target.value)} placeholder={s.picking ? 'Tìm điểm để thêm vào chuyến' : 'Tìm địa điểm hoặc toạ độ'} aria-label="Tìm địa điểm" autoComplete="off" enterKeyHint="search" />
      {q && <button type="button" aria-label="Xoá" onClick={() => setQ('')}><Icon n="close" size={18} /></button>}
    </form>
    {(hits?.length || msg) ? <ul className="hits">
      {hits?.map(p => <li key={p.id}><button onClick={() => pick(p)}><Badge c={p.cat} s={30} /><span><b>{p.name || 'Điểm chưa có tên'}</b><small>{[p.detail, fmtKm(dist(st.camera.center(), [p.lng, p.lat]) / 1000)].filter(Boolean).join(' · ')}</small></span></button></li>)}
      {msg && <li className="msg">{msg}</li>}
    </ul> : null}
  </div>;
}

/* ================= Nút trên bản đồ ================= */
const BASES = { road: 'Đường bộ', terrain: 'Địa hình', sat: 'Vệ tinh' } as const;
function Tools() {
  const s = useApp(), [open, setOpen] = useState<'' | 'layers' | 'radar' | 'food'>('');
  const tog = (k: 'layers' | 'radar' | 'food') => setOpen(open === k ? '' : k), c = s.settings;
  return <div className="tools">
    <div className="stack">
      <IconBtn i="layers" label="Kiểu bản đồ" on={open === 'layers'} onClick={() => tog('layers')} />
      <IconBtn i="radar" label="Radar quanh đây" on={open === 'radar' || !!s.radarAt} onClick={() => tog('radar')} />
      <IconBtn i="locate" label="Vị trí của tôi" on={s.follow} onClick={() => st.locate()} />
      <IconBtn i="star" label="Quán ngon quanh đây" on={open === 'food'} onClick={() => tog('food')} />
    </div>
    {open === 'layers' && <div className="pop">
      <h3>Kiểu bản đồ</h3>
      <div className="seg">{(Object.keys(BASES) as st.BaseMap[]).map(b => <button key={b} aria-pressed={s.base === b} onClick={() => set({ base: b, baseTry: get().baseTry + 1 })}>{BASES[b]}</button>)}</div>
      <label className="sw"><input type="checkbox" checked={s.three} onChange={e => set({ three: e.target.checked })} /><span>Xem 3D, thấy núi đèo nổi lên</span></label>
    </div>}
    {open === 'radar' && <div className="pop">
      <h3>Radar quanh đây</h3>
      <label className="rng">Bán kính <b>{c.radarKm} km</b><input id="radar-km" type="range" min="1" max="15" value={c.radarKm} onChange={e => st.setSettings({ radarKm: +e.target.value })} /></label>
      <CatPick value={c.radarCats} onChange={radarCats => st.setSettings({ radarCats })} />
      <label className="sw"><input type="checkbox" checked={c.radarOn} onChange={e => st.setSettings({ radarOn: e.target.checked })} /><span>Tự báo khi đang chạy</span></label>
      <div className="row"><Btn kind="pri" i="radar" disabled={s.radarBusy} onClick={() => { const at = s.fix ? [s.fix.lng, s.fix.lat] as LngLat : st.camera.center(); st.scan(at); set({ tab: 'map', sel: null, radarOpen: true }); setOpen(''); }}>{s.radarBusy ? 'Đang quét…' : s.fix ? 'Quét quanh tôi' : 'Quét giữa bản đồ'}</Btn>
        {s.radarAt && <Btn onClick={() => { set({ radarAt: null, radar: [] }); setOpen(''); }}>Tắt</Btn>}</div>
    </div>}
    {open === 'food' && <div className="pop">
      <h3>Quán ngon quanh đây</h3>
      <div className="row"><FoodLink query="quán ăn ngon">Quán ăn</FoodLink><FoodLink query="quán cafe ngon">Cafe</FoodLink></div>
      <p className="hint">Mở Google Maps tại vùng đang xem trên bản đồ.</p>
    </div>}
  </div>;
}
/** Tính lại link lúc bấm, vì bản đồ có thể đã di chuyển từ lần vẽ trước. */
function FoodLink({ query, children }: { query: string; children: ReactNode }) {
  const searchUrl = () => sh.gmapsSearchArea(query, st.camera.center(), st.camera.zoom());
  return <a className="btn" href={searchUrl()} target="_blank" rel="noopener noreferrer" onClick={e => { e.currentTarget.href = searchUrl(); }}>{children}</a>;
}
const CatPick = ({ value, onChange }: { value: Cat[]; onChange: (c: Cat[]) => void }) =>
  <div className="chips">{CAT_KEYS.map(k => <button key={k} type="button" aria-pressed={value.includes(k)} style={{ '--c': CATS[k].color } as any} onClick={() => onChange(value.includes(k) ? value.filter(x => x !== k) : [...value, k])}><Icon n={k} size={17} />{CATS[k].label}</button>)}</div>;

/* ================= Đồng hồ lúc chạy ================= */
function Hud() {
  const { rec, fix, road, settings, roadErr } = useApp(), [, tick] = useState(0);
  useEffect(() => { if (!rec.on) return; const t = setInterval(() => tick(n => n + 1), 1000); return () => clearInterval(t); }, [rec.on]);
  if (!rec.on && !fix) return null;
  const kmh = Math.round((fix?.speed ?? 0) * 3.6), over = road && kmh > road.limit + 3, p = rec.pts;
  return <section className={'hud' + (over ? ' over' : '')} aria-label="Đang chạy">
    <div className="dial"><b>{kmh}</b><small>km/h</small></div>
    {settings.zoneAlerts && (road ? <>
      <div className="p127" aria-label={`Tốc độ tối đa ${road.limit}`}>{road.limit}</div>
      <div className="zone"><ZoneSign urban={road.urban} /><small>{road.urban ? 'Trong khu dân cư' : 'Ngoài khu dân cư'}<br />{road.source === 'law' ? 'mức theo luật' : 'theo biển báo'}{road.road ? `, ${road.road}` : ''}</small></div>
    </> : <div className="zone"><small>{roadErr ? 'Chưa tải được dữ liệu đường' : 'Đang tìm đường quanh đây'}</small></div>)}
    {rec.on && <div className="recrow">
      <span className="stt"><i className={rec.paused ? '' : 'dot'} />{rec.sim ? 'Chạy thử' : rec.paused ? 'Tạm dừng' : 'Đang ghi'}</span><b>{fmtKm(rec.km)}</b><b>{fmtMin(p.length > 1 ? (p[p.length - 1][2] - p[0][2]) / 60000 : 0)}</b>
      <Btn i={rec.paused ? 'play' : 'pause'} onClick={() => st.pauseRec()}>{rec.paused ? 'Tiếp tục' : 'Dừng'}</Btn>
      <Btn kind="pri" i="stop" onClick={() => st.endRec(true)}>Kết thúc</Btn>
    </div>}
  </section>;
}
/** Biển R.420 / R.421 giản lược. */
const ZoneSign = ({ urban }: { urban: boolean }) => <svg width="54" height="36" viewBox="0 0 54 36" aria-hidden="true"><rect x="1" y="1" width="52" height="34" rx="3" fill="#fff" stroke="#22262a" strokeWidth="1.5" /><path d="M6 28V16l6-5 6 5v12M20 28V9h9v19M31 28V17l7-6 7 6v11zM23 13h3M23 18h3M23 23h3" fill="#22262a" stroke="#22262a" strokeWidth="1" /><path d="M23.5 12h2M23.5 17h2M23.5 22h2M36 22h4M10 21h4" stroke="#fff" strokeWidth="2" />{!urban && <path d="M4 32 50 4" stroke="#d7263d" strokeWidth="4" />}</svg>;

function Notices() {
  const { notices } = useApp();
  return <div className="notices" aria-live="assertive">{notices.map(n => <button key={n.id} className={'notice n-' + n.kind} onClick={() => { if (n.at) { st.camera.fly(n.at, 15); set({ follow: false }); } set({ notices: get().notices.filter(x => x.id !== n.id) }); }}><b>{n.title}</b>{n.body && <span>{n.body}</span>}</button>)}</div>;
}

/* ================= Tab bản đồ ================= */
function MapPanel() {
  const s = useApp(), p = s.sel;
  if (p) return <Selected p={p} />;
  if (s.radarAt && s.radarOpen) {
    return <section className="panel" aria-label="Kết quả radar">
      <header><h2>{s.radarBusy ? 'Đang quét…' : `${s.radar.length} điểm trong ${s.settings.radarKm} km`}</h2><IconBtn i="close" label="Đóng radar" onClick={() => set({ radarAt: null, radar: [] })} /></header>
      {s.radarErr ? <p className="empty">{s.radarErr}</p> : !s.radarBusy && !s.radar.length ? <p className="empty">Chưa có điểm nào trong bán kính này. Nới bán kính hoặc chọn thêm loại điểm.</p> : null}
      <ul className="list">{s.radar.slice(0, 40).map(q => <li key={q.id}><button onClick={() => { set({ sel: q, follow: false }); st.camera.fly([q.lng, q.lat], 15); }}><Badge c={q.cat} been={q.id.startsWith('me')} /><span><b>{q.name}</b><small>{[fmtKm(dist(s.radarAt!, [q.lng, q.lat]) / 1000), poiLabel(q), q.detail].filter(Boolean).join(' · ')}</small></span></button></li>)}</ul>
      {!!s.radar.length && <p className="hint">Dữ liệu mở không có điểm đánh giá, nên danh sách xếp theo điểm bạn đã lưu, mức đầy đủ thông tin và khoảng cách. Mở từng điểm để xem đánh giá trên Google Maps.</p>}
    </section>;
  }
  return null;
}
function Selected({ p }: { p: Poi }) {
  const s = useApp(), mine = s.places.find(x => x.id === p.id || 'me' + x.id === p.id);
  const name = p.name || 'Điểm đã chọn', edit = s.trips.find(t => t.id === s.editing);
  return <section className="panel" aria-label="Chi tiết địa điểm">
    <header><Badge c={p.cat} been={!mine || mine.status === 'been'} /><h2>{name}</h2><IconBtn i="close" label="Đóng" onClick={() => set({ sel: null })} /></header>
    <p className="sub">{[p.cat && (mine ? CATS[p.cat].label : poiLabel(p)), mine ? (mine.status === 'been' ? 'Đã trải nghiệm' : 'Dự định ghé') : p.detail, `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`].filter(Boolean).join(' · ')}</p>
    {mine?.rating ? <p className="stars" aria-label={`${mine.rating} trên 5`}>{'★'.repeat(mine.rating)}</p> : null}
    {mine?.note && <p>{mine.note}</p>}
    {mine && <Photos blobs={mine.photos} />}
    <div className="row">
      <Btn kind="pri" i={mine ? 'gear' : 'plus'} onClick={() => set({ form: mine ?? { name: p.name, cat: p.cat, lat: p.lat, lng: p.lng } })}>{mine ? 'Sửa' : 'Lưu địa điểm'}</Btn>
      <Btn i="route" onClick={async () => { if (!edit) await st.newTrip(); await st.addStop({ ...p, name: p.name }); set({ sel: null, tab: 'trips' }); }}>{edit ? `Thêm vào ${edit.name}` : 'Lập chuyến từ đây'}</Btn>
      <Btn i="share" onClick={() => set({ share: { title: name, place: mine ?? { ...p, name } } })}>Chia sẻ</Btn>
      {p.name && <Out href={sh.gmapsLookup(p)} i="star">Đánh giá trên Google Maps</Out>}
      <Out href={sh.gmapsNavigate(p)} i="locate">Chỉ đường tới đây</Out>
    </div>
  </section>;
}
function Photos({ blobs, onRemove }: { blobs: Blob[]; onRemove?: (i: number) => void }) {
  const urls = useMemo(() => blobs.map(b => URL.createObjectURL(b)), [blobs]);
  useEffect(() => () => urls.forEach(u => URL.revokeObjectURL(u)), [urls]);
  return urls.length ? <div className="photos">{urls.map((u, i) => <figure key={u}><img src={u} alt={`Ảnh ${i + 1}`} />{onRemove && <button type="button" aria-label={`Bỏ ảnh ${i + 1}`} onClick={() => onRemove(i)}><Icon n="close" size={15} /></button>}</figure>)}</div> : null;
}

/* ================= Chuyến đi ================= */
function Trips() {
  const s = useApp(), t = s.trips.find(x => x.id === s.editing);
  if (t) return <TripEdit t={t} />;
  return <section className="panel" aria-label="Chuyến đi">
    <header><h2>Chuyến đi</h2><Btn kind="pri" i="plus" onClick={() => st.newTrip()}>Lập chuyến</Btn></header>
    {!s.trips.length && <p className="empty">Chưa có chuyến nào. Bấm Lập chuyến rồi chạm lên bản đồ để chấm từng điểm, app tự nối đường giữa các điểm.</p>}
    <ul className="list">{s.trips.map(t => <li key={t.id}><button onClick={() => { set({ editing: t.id, picking: false }); st.camera.fit(sh.tripCoords(t)); }}><span className="bar" style={{ background: t.color }} /><span><b>{t.name}</b><small>{t.stops.length} điểm · {fmtKm(st.tripKm(t))}{t.sample ? ' · chuyến mẫu' : ''}</small></span></button></li>)}</ul>
  </section>;
}
function TripEdit({ t }: { t: Trip }) {
  const s = useApp(), [pre, setPre] = useState('');
  const move = (i: number, d: number) => { const a = [...t.stops]; [a[i], a[i + d]] = [a[i + d], a[i]]; st.setStops(t.id, a); };
  const upd = (i: number, p: object) => st.saveTrip({ ...t, stops: t.stops.map((x, n) => n === i ? { ...x, ...p } : x) });
  let d = 1, km = 0, min = 0;
  const days: { km: number; min: number }[] = [];
  t.stops.forEach((x, i) => { if (i) { km += t.legs[i - 1]?.km ?? 0; min += t.legs[i - 1]?.min ?? 0; } if ((x.overnight && i) || i === t.stops.length - 1) { days.push({ km, min }); km = min = 0; } });
  return <section className="panel" aria-label="Sửa chuyến đi">
    <header><IconBtn i="back" label="Danh sách chuyến" onClick={() => set({ editing: null, picking: false })} /><input className="title" id="trip-name" aria-label="Tên chuyến" value={t.name} onChange={e => st.saveTrip({ ...t, name: e.target.value })} /><IconBtn i="share" label="Chia sẻ chuyến" disabled={t.stops.length < 2} onClick={() => set({ share: { title: t.name, trip: t } })} /></header>
    <div className="sum"><div><b>{fmtKm(st.tripKm(t))}</b><small>cả chuyến</small></div><div><b>{fmtMin(st.tripMin(t))}</b><small>thời gian lái ước tính</small></div><div><b>{Math.max(1, days.length)}</b><small>ngày</small></div></div>
    <div className="row"><Btn kind={s.picking ? 'dark' : 'pri'} i={s.picking ? 'check' : 'plus'} onClick={() => set({ picking: !s.picking })}>{s.picking ? 'Xong chấm điểm' : 'Chấm điểm trên bản đồ'}</Btn>
      {t.stops.length > 1 && <Btn i="play" disabled={s.rec.on} onClick={() => st.startSim(sh.tripCoords(t))}>Chạy thử</Btn>}
      {t.stops.length > 1 && st.provider.name === 'live' && <Btn i="layers" disabled={!!pre && pre !== 'x'} onClick={async () => { try { await prefetch(sh.tripCoords(t), (a, b) => setPre(`${a}/${b}`)); setPre(''); st.notify({ kind: 'info', title: 'Đã tải xong', body: 'Cảnh báo khu dân cư dọc chuyến này chạy được cả khi mất sóng.' }); } catch { setPre('x'); st.notify({ kind: 'bad', title: 'Chưa tải xong dữ liệu', body: 'Máy chủ đang bận, thử lại sau ít phút.' }); } }}>{pre && pre !== 'x' ? `Đang tải ${pre}` : 'Tải cảnh báo ngoại tuyến'}</Btn>}
    </div>
    {s.picking && <p className="hint">Chạm lên bản đồ, chạm vào địa điểm đã lưu, hoặc tìm ở ô phía trên để thêm điểm tiếp theo.</p>}
    <ol className="stops">{t.stops.map((x, i) => {
      const leg = t.legs[i], first = i === 0 || (i > 1 && t.stops[i - 1].overnight), dn = first ? (i === 0 ? 1 : ++d) : 0;
      return <li key={x.id}>
        {first && days.length > 1 && <h3>Ngày {dn}<small>{fmtKm(days[dn - 1]?.km ?? 0)}, {fmtMin(days[dn - 1]?.min ?? 0)}</small></h3>}
        <div className="stop"><i style={{ background: t.color }}>{i + 1}</i><input aria-label={`Tên điểm ${i + 1}`} value={x.name} onChange={e => upd(i, { name: e.target.value })} />
          <button aria-label="Lên" disabled={!i} onClick={() => move(i, -1)}><Icon n="up" size={18} /></button><button aria-label="Xuống" disabled={i === t.stops.length - 1} onClick={() => move(i, 1)}><Icon n="down" size={18} /></button>
          <button aria-label="Ngủ lại đây" title="Ngủ lại đây" aria-pressed={!!x.overnight} onClick={() => upd(i, { overnight: !x.overnight })}><Icon n="moon" size={18} fill={x.overnight} /></button>
          <button aria-label="Bỏ điểm này" onClick={() => st.setStops(t.id, t.stops.filter((_, n) => n !== i))}><Icon n="close" size={18} /></button></div>
        <input className="note" aria-label={`Ghi chú điểm ${i + 1}`} placeholder="Ghi chú cho điểm này" value={x.note ?? ''} onChange={e => upd(i, { note: e.target.value })} />
        {leg && <div className="leg" style={{ borderColor: t.color, borderLeftStyle: leg.mode === 'straight' ? 'dashed' : 'solid' }}><span>{fmtKm(leg.km)}, {fmtMin(leg.min)}{leg.warn && <em>{leg.warn}</em>}</span><button onClick={() => st.setStops(t.id, t.stops, { leg: i, mode: leg.mode === 'road' ? 'straight' : 'road' })}>{leg.mode === 'road' ? 'Nối thẳng' : 'Đi theo đường'}</button></div>}
      </li>;
    })}</ol>
    <div className="row end"><DeleteButton label="Xoá chuyến" question="Xoá hẳn chuyến này?" onDelete={() => st.removeTrip(t.id)} /></div>
  </section>;
}

/* ================= Địa điểm ================= */
function Places() {
  const s = useApp(), [f, setF] = useState<'all' | 'been' | 'want'>('all'), [cats, setCats] = useState<Cat[]>([]);
  const list = s.places.filter(p => (f === 'all' || p.status === f) && (!cats.length || cats.includes(p.cat))).sort((a, b) => b.createdAt - a.createdAt);
  if (s.sel) return <Selected p={s.sel} />;
  return <section className="panel" aria-label="Địa điểm">
    <header><h2>Địa điểm</h2><Btn kind="pri" i="plus" onClick={() => { const c = s.fix ? [s.fix.lng, s.fix.lat] : st.camera.center(); set({ form: { lng: +c[0].toFixed(6), lat: +c[1].toFixed(6) } }); }}>{s.fix ? 'Thêm chỗ tôi đứng' : 'Thêm giữa bản đồ'}</Btn></header>
    <div className="seg">{([['all', 'Tất cả'], ['been', 'Đã trải nghiệm'], ['want', 'Dự định']] as const).map(([k, l]) => <button key={k} aria-pressed={f === k} onClick={() => setF(k)}>{l}</button>)}</div>
    <CatPick value={cats} onChange={setCats} />
    {!list.length && <p className="empty">{s.places.length ? 'Không có địa điểm nào khớp bộ lọc.' : 'Chạm lên bản đồ ở bất kỳ đâu rồi bấm Lưu địa điểm.'}</p>}
    <ul className="list">{list.map(p => <li key={p.id}><button onClick={() => { set({ sel: p }); st.camera.fly([p.lng, p.lat], 14); }}><Badge c={p.cat} been={p.status === 'been'} /><span><b>{p.name}</b><small>{[CATS[p.cat].label, p.status === 'been' ? '★'.repeat(p.rating) || 'đã ghé' : 'dự định', p.sample && 'mẫu'].filter(Boolean).join(' · ')}</small>{p.note && <small>{p.note}</small>}</span></button></li>)}</ul>
    {!!s.places.length && <div className="row end"><Btn i="share" onClick={() => saveFile('dia-diem-vi-hanh.kml', new Blob([sh.toKml('Địa điểm Vi Hành', { places: list })], { type: 'application/vnd.google-earth.kml+xml' })).catch(() => {})}>Xuất KML cho Google Earth / My Maps</Btn></div>}
  </section>;
}
async function shrink(f: File): Promise<Blob> {
  const b = await createImageBitmap(f), k = Math.min(1, 1280 / Math.max(b.width, b.height)), c = document.createElement('canvas');
  c.width = b.width * k; c.height = b.height * k; c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob(x => x ? ok(x) : no(new Error()), 'image/jpeg', 0.82));
}
function PlaceForm({ init }: { init: Partial<Place> }) {
  const [p, setP] = useState<Place>({ id: st.uid(), name: '', cat: 'view', status: 'want', rating: 0, note: '', photos: [], createdAt: Date.now(), lat: 0, lng: 0, ...Object.fromEntries(Object.entries(init).filter(([, v]) => v !== undefined)) } as Place);
  const up = (x: Partial<Place>) => setP({ ...p, ...x }), [err, setErr] = useState(''), old = !!init.id;
  return <Dialog title={old ? 'Sửa địa điểm' : 'Lưu địa điểm'} close={() => set({ form: null })}>
    <form onSubmit={e => { e.preventDefault(); if (!p.name.trim()) { setErr('Đặt tên cho địa điểm trước khi lưu.'); return; } const v = { ...p, name: p.name.trim(), visitedAt: p.status === 'been' ? p.visitedAt ?? Date.now() : undefined }; st.savePlace(v); set({ sel: v }); }}>
      <label>Tên<input id="pl-name" value={p.name} onChange={e => up({ name: e.target.value })} placeholder="Ví dụ: Cafe võng chân đèo" /></label>
      <fieldset><legend>Loại</legend><CatPick value={[p.cat]} onChange={c => { const n = c.find(x => x !== p.cat); if (n) up({ cat: n }); }} /></fieldset>
      <div className="seg">{([['want', 'Dự định ghé'], ['been', 'Đã trải nghiệm']] as const).map(([k, l]) => <button type="button" key={k} aria-pressed={p.status === k} onClick={() => up({ status: k })}>{l}</button>)}</div>
      {p.status === 'been' && <div className="two"><label>Ngày ghé<input id="pl-day" type="date" value={iso(p.visitedAt ?? Date.now())} max={iso(Date.now())} onChange={e => e.target.value && up({ visitedAt: new Date(e.target.value + 'T12:00').getTime() })} /></label>
        <fieldset className="rate"><legend>Chấm điểm</legend>{[1, 2, 3, 4, 5].map(n => <button type="button" key={n} aria-label={`${n} sao`} aria-pressed={p.rating >= n} onClick={() => up({ rating: p.rating === n ? 0 : n })}>★</button>)}</fieldset></div>}
      <label>{p.status === 'been' ? 'Ghi chú trải nghiệm' : 'Ghi chú cho chuyến tới'}<textarea id="pl-note" rows={3} value={p.note} onChange={e => up({ note: e.target.value })} placeholder={p.status === 'been' ? 'Món nào ngon, giờ nào vắng, giá bao nhiêu' : 'Nên tới giờ nào, cần mang gì'} /></label>
      <Photos blobs={p.photos} onRemove={i => up({ photos: p.photos.filter((_, n) => n !== i) })} />
      <label className="btn file"><Icon n="photo" size={19} /><span>Thêm ảnh</span><input type="file" accept="image/*" multiple onChange={async e => { const fs = [...e.target.files ?? []]; e.target.value = ''; try { const b = await Promise.all(fs.map(shrink)); setP(q => ({ ...q, photos: [...q.photos, ...b].slice(0, 8) })); setErr(''); } catch { setErr('Có ảnh không đọc được. Hãy thử ảnh JPG hoặc PNG.'); } }} /></label>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="row end"><Btn kind="pri" i="check" type="submit">Lưu</Btn>{old && <DeleteButton question="Xoá hẳn địa điểm này?" onDelete={() => { st.removePlace(p.id); set({ sel: null }); }} />}</div>
    </form>
  </Dialog>;
}

/* ================= Recap ================= */
function Recap({ pack }: { pack: Pack | null }) {
  const s = useApp(), now = Date.now(), t = s.tracks.find(x => x.id === s.focusTrack);
  const [from, setFrom] = useState(iso(now - 30 * 864e5)), [to, setTo] = useState(iso(now)), [title, setTitle] = useState('Nhật ký phượt'), [make, setMake] = useState(false), file = useRef<HTMLInputElement>(null);
  const a = new Date(from + 'T00:00').getTime(), b = new Date(to + 'T23:59:59').getTime();
  const r = useMemo(() => inRange(s.tracks, s.places, a, b), [s.tracks, s.places, a, b]);
  const rides = useMemo(() => r.tracks.filter(isRealRide), [r]), k = useMemo(() => stats(rides, r.places), [rides, r]);
  const quick = (d0: Date) => { setFrom(iso(+d0)); setTo(iso(now)); }, d = new Date();
  if (t) return <section className="panel" aria-label="Hành trình">
    <header><IconBtn i="back" label="Về recap" onClick={() => set({ focusTrack: null })} /><input className="title" id="track-name" aria-label="Tên hành trình" value={t.name} onChange={e => st.saveTrack({ ...t, name: e.target.value })} /><IconBtn i="share" label="Chia sẻ hành trình" onClick={() => set({ share: { title: t.name, track: t } })} /></header>
    <div className="sum"><div><b>{fmtKm(t.km)}</b><small>{day(t.start)}</small></div><div><b>{fmtMin((t.end - t.start) / 60000)}</b><small>cả nghỉ</small></div></div>
    <div className="row"><Btn i="play" disabled={s.rec.on} onClick={() => st.startSim(t.pts.map(p => [p[0], p[1]]))}>Chạy thử lại</Btn><DeleteButton question="Xoá hẳn hành trình này?" onDelete={() => st.removeTrack(t.id)} /></div>
  </section>;
  return <section className="panel" aria-label="Recap">
    <header><h2>Recap</h2><Btn onClick={() => file.current!.click()} i="plus">Nhập GPX</Btn><input ref={file} hidden type="file" accept=".gpx,application/gpx+xml" multiple onChange={async e => { const fs = [...e.target.files ?? []]; e.target.value = ''; for (const f of fs) try { const g = sh.fromGpx(await f.text(), f.name.replace(/\.gpx$/i, '')); await st.saveTrack({ id: st.uid(), ...g }); st.notify({ kind: 'info', title: `Đã nhập ${g.name}`, body: `${fmtKm(g.km)}, ngày ${day(g.start)}` }); } catch (x: any) { st.notify({ kind: 'bad', title: `Không nhập được ${f.name}`, body: x.message }); } }} /></header>
    <div className="seg"><button onClick={() => quick(new Date(d.getFullYear(), d.getMonth(), 1))}>Tháng này</button><button onClick={() => quick(new Date(+d - 90 * 864e5))}>3 tháng</button><button onClick={() => quick(new Date(d.getFullYear(), 0, 1))}>Năm nay</button></div>
    <div className="two"><label>Từ ngày<input id="rc-from" type="date" value={from} max={to} onChange={e => e.target.value && setFrom(e.target.value)} /></label><label>Đến ngày<input id="rc-to" type="date" value={to} min={from} onChange={e => e.target.value && setTo(e.target.value)} /></label></div>
    {rides.length ? <>
      <div className="mile"><div><small>ĐÃ ĐI</small><b>{Math.round(k.km).toLocaleString('vi-VN')}</b><span>km</span></div><dl><div><dt>Ngày trên đường</dt><dd>{k.days}</dd></div><div><dt>Hành trình</dt><dd>{k.trips}</dd></div><div><dt>Điểm đã ghé</dt><dd>{k.places}</dd></div>{k.high != null && <div><dt>Cao nhất</dt><dd>{Math.round(k.high).toLocaleString('vi-VN')} m</dd></div>}</dl></div>
      <label>Tên video<input id="rc-title" value={title} maxLength={40} onChange={e => setTitle(e.target.value)} /></label>
      <Btn kind="pri big" i="film" onClick={() => setMake(true)}>Tạo video recap</Btn>
    </> : <p className="empty">Không có hành trình nào trong khoảng này. Bấm Ghi để lưu chuyến mới, hoặc nhập file GPX của chuyến cũ.</p>}
    {!!r.tracks.length && <ul className="list">{r.tracks.map(x => <li key={x.id}><button onClick={() => { set({ focusTrack: x.id }); st.camera.fit(x.pts); }}><span className="bar" style={{ background: '#d7263d' }} /><span><b>{x.name}</b><small>{day(x.start)} · {fmtKm(x.km)}{x.sample ? ' · mẫu' : x.source === 'sim' ? ' · chạy thử' : x.source === 'gpx' ? ' · nhập từ GPX' : ''}</small></span></button></li>)}</ul>}
    {rides.length < r.tracks.length && <p className="hint">Hành trình chạy thử không được tính vào thống kê và video.</p>}
    {make && <VideoDialog close={() => setMake(false)} run={(shape, base, on, sig) => renderRecap({ title: title.trim() || 'Nhật ký phượt', from: a, to: b, tracks: rides, places: r.places, shape, base, pack, seconds: 24, fps: (window as any).__fps }, on, sig)} name={slug(title)} />}
  </section>;
}
function VideoDialog({ close, run, name }: { close: () => void; name: string; run: (s: 'tall' | 'wide', b: st.BaseMap, on: (p: number, c: HTMLCanvasElement) => void, sig: AbortSignal) => ReturnType<typeof renderRecap> }) {
  const [shape, setShape] = useState<'tall' | 'wide'>('tall'), [base, setBase] = useState<st.BaseMap>('sat'), [pct, setPct] = useState(-1), [res, setRes] = useState<{ blob: Blob; ext: string; url: string } | null>(null), [err, setErr] = useState('');
  const cv = useRef<HTMLCanvasElement>(null), ac = useRef<AbortController>(undefined);
  useEffect(() => () => ac.current?.abort(), []);
  useEffect(() => () => { if (res) URL.revokeObjectURL(res.url); }, [res]);
  const go = async () => {
    setErr(''); setPct(0); ac.current = new AbortController();
    try {
      const r = await run(shape, base, (p, c) => { setPct(p); const v = cv.current; if (v) { v.width = c.width / 2; v.height = c.height / 2; v.getContext('2d')!.drawImage(c, 0, 0, v.width, v.height); } }, ac.current.signal);
      setRes({ ...r, url: URL.createObjectURL(r.blob) });
    } catch (e: any) { if (e.name !== 'AbortError') setErr(e.message || 'Xuất video không thành công. Thử lại với bản đồ đường bộ.'); }
    setPct(-1);
  };
  return <Dialog title="Video recap" close={close}>
    {res ? <><video className="vid" src={res.url} controls playsInline autoPlay muted loop /><div className="row"><Btn kind="pri" i="share" onClick={() => saveFile(`${name}.${res.ext}`, res.blob).catch(() => setErr('Chưa lưu được file. Bấm lại để thử lần nữa.'))}>{isNative ? 'Lưu hoặc chia sẻ' : 'Tải video'} ({(res.blob.size / 1e6).toFixed(1)} MB)</Btn><Btn onClick={() => setRes(null)}>Làm lại</Btn></div></>
      : pct >= 0 ? <><canvas ref={cv} className="vid" /><progress value={pct} max={1} /><p className="hint">Đã dựng {Math.round(pct * 100)}%. Giữ màn hình này mở tới khi xong.</p><Btn onClick={() => ac.current?.abort()}>Dừng</Btn></>
        : <><fieldset><legend>Khung hình</legend><div className="seg"><button aria-pressed={shape === 'tall'} onClick={() => setShape('tall')}>Dọc, cho Reels và TikTok</button><button aria-pressed={shape === 'wide'} onClick={() => setShape('wide')}>Ngang, cho YouTube</button></div></fieldset>
          <fieldset><legend>Nền bản đồ</legend><div className="seg">{(Object.keys(BASES) as st.BaseMap[]).map(b => <button key={b} aria-pressed={base === b} onClick={() => setBase(b)}>{BASES[b]}</button>)}</div></fieldset>
          <Btn kind="pri big" i="film" onClick={go}>Bắt đầu dựng</Btn></>}
    {err && <p className="err" role="alert">{err}</p>}
  </Dialog>;
}

/* ================= Chia sẻ ================= */
function ShareDialog() {
  const x = useApp().share!, [phone, setPhone] = useState(false), [ok, setOk] = useState('');
  const t = x.trip, k = x.track, stops = t ? t.stops : k ? sh.trackStops(k) : [];
  const maps = x.place ? [sh.gmapsPlace(x.place)] : sh.gmapsRoute(stops, phone ? 3 : 9);
  const earth = x.place ? sh.earthPlace(x.place) : sh.earthView(t ? sh.tripCoords(t) : k!.pts);
  const send = async (url: string) => { if (!(await shareLink(x.title, url)) && await copy(url)) { setOk(url); setTimeout(() => setOk(''), 2500); } };
  const Row = ({ url, name }: { url: string; name: string }) => <div className="link"><b>{name}</b><input readOnly value={url} aria-label={`Link ${name}`} onFocus={e => e.target.select()} /><div className="row"><Btn kind="pri" i="share" onClick={() => send(url)}>{ok === url ? 'Đã chép link' : 'Gửi link'}</Btn><Out href={url}>Mở thử</Out></div></div>;
  const kml = () => saveFile(slug(x.title) + '.kml', new Blob([sh.toKml(x.title, { trips: t ? [t] : [], tracks: k ? [k] : [], places: x.place && 'status' in x.place ? [x.place] : [] })], { type: 'application/vnd.google-earth.kml+xml' })).catch(() => {});
  return <Dialog title={`Chia sẻ ${x.title}`} close={() => set({ share: null })}>
    <p>Người nhận bấm vào link là Google Maps hoặc Google Earth tự mở, không cần cài Vi Hành.</p>
    {maps.map((u, i) => <Row key={u} url={u} name={maps.length > 1 ? `Google Maps, phần ${i + 1}/${maps.length}` : 'Google Maps'} />)}
    {stops.length > 5 && <label className="sw"><input type="checkbox" checked={phone} onChange={e => setPhone(e.target.checked)} /><span>Người nhận không cài app Google Maps (chia thành link ngắn 5 điểm)</span></label>}
    <Row url={earth} name="Google Earth" />
    {!x.place && <div className="link"><b>Cả đường đi trong Google Earth</b><p className="hint">Link Google Earth chỉ mở đúng vùng đất, vì Google không cho gắn đường đi vào link. Muốn thấy cả cung đường thì gửi file KML này. File cũng mở được trong Google My Maps.</p><div className="row"><Btn i="route" onClick={kml}>Lưu file KML</Btn>{k && <Btn onClick={() => saveFile(slug(k.name) + '.gpx', new Blob([sh.toGpx(k)], { type: 'application/gpx+xml' })).catch(() => {})}>Lưu file GPX</Btn>}</div></div>}
  </Dialog>;
}
function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const d = useRef<HTMLDialogElement>(null);
  useEffect(() => { d.current!.showModal(); }, []);
  return <dialog ref={d} onCancel={e => { e.preventDefault(); close(); }} onClick={e => { if (e.target === d.current) close(); }}><div className="dlg"><header><h2>{title}</h2><IconBtn i="close" label="Đóng" onClick={close} /></header>{children}</div></dialog>;
}
function BackupSettings() {
  const file = useRef<HTMLInputElement>(null), [message, setMessage] = useState('');
  const exportAll = async () => {
    setMessage('');
    try { await saveFile(`vi-hanh-${iso(Date.now())}.json`, await createBackup(get())); }
    catch (e: any) { if (!/cancel/i.test(e?.message)) setMessage('Chưa xuất được bản sao lưu. Hãy thử lại.'); }
  };
  const importFile = async (chosen?: File) => {
    if (!chosen) return;
    try {
      const added = await st.importBackup(await chosen.text());
      setMessage(added ? `Đã thêm ${added} mục từ bản sao lưu.` : 'Mọi thứ trong bản sao lưu đã có sẵn trên máy.');
    } catch (e: any) { setMessage(e.message); }
  };
  return <fieldset>
    <legend>Sao lưu</legend>
    <p className="hint">Dữ liệu chỉ nằm trên máy này. Bản sao lưu gồm địa điểm, ảnh, chuyến đi và hành trình.</p>
    <div className="row">
      <Btn i="share" onClick={exportAll}>Xuất bản sao lưu</Btn>
      <Btn i="plus" onClick={() => file.current!.click()}>Nhập bản sao lưu</Btn>
      <input ref={file} id="backup-file" hidden type="file" accept=".json,application/json" onChange={e => { importFile(e.target.files?.[0]); e.target.value = ''; }} />
    </div>
    {message && <p role="status">{message}</p>}
  </fieldset>;
}
function SettingsDialog({ close }: { close: () => void }) {
  const c = useApp().settings, u = st.setSettings;
  return <Dialog title="Cài đặt" close={close}>
    <fieldset><legend>Loại xe</legend><div className="seg"><button aria-pressed={c.vehicle === 'moto'} onClick={() => u({ vehicle: 'moto' })}>Mô tô trên 50 cc</button><button aria-pressed={c.vehicle === 'moped'} onClick={() => u({ vehicle: 'moped' })}>Xe gắn máy tới 50 cc</button></div></fieldset>
    <label className="sw"><input type="checkbox" checked={c.zoneAlerts} onChange={e => u({ zoneAlerts: e.target.checked })} /><span>Báo khi vào, ra khu dân cư và khi đổi tốc độ tối đa</span></label>
    <label className="sw"><input type="checkbox" checked={c.radarOn} onChange={e => u({ radarOn: e.target.checked })} /><span>Radar tự báo quán và điểm đẹp khi đang chạy</span></label>
    <label className="sw"><input type="checkbox" checked={c.voice} onChange={e => u({ voice: e.target.checked })} /><span>Đọc cảnh báo thành tiếng</span></label>
    <p className="hint">Khu dân cư và tốc độ lấy từ dữ liệu bản đồ mở, chỗ nào thiếu biển báo thì tính theo Thông tư 38/2024/TT-BGTVT. Dữ liệu có thể thiếu hoặc cũ, biển báo ngoài đường luôn đúng hơn. {!isNative && 'Bản web chỉ báo khi trang đang mở và màn hình sáng. App điện thoại báo cả khi tắt màn hình.'}</p>
    <BackupSettings />
  </Dialog>;
}

/* ================= Khung ================= */
const TABS: [Tab, string, string][] = [['map', 'Bản đồ', 'map'], ['trips', 'Chuyến đi', 'route'], ['places', 'Địa điểm', 'pin'], ['recap', 'Recap', 'film']];
export default function App({ pack }: { pack: Pack | null }) {
  const s = useApp(), [cfg, setCfg] = useState(false), [shared, setShared] = useState({ count: 0, text: '' });
  const go = (tab: Tab) => { set({ tab, sel: null, picking: false, ...(tab !== 'trips' ? { editing: null } : {}), ...(tab !== 'recap' ? { focusTrack: null } : {}) }); setTimeout(() => { const n = get(); if (tab === 'recap') st.camera.fit(n.tracks.filter(isRealRide).flatMap(t => t.pts)); if (tab === 'trips' && n.trips.length) st.camera.fit(n.trips.flatMap(sh.tripCoords)); }, 60); };
  useEffect(() => onSharedText(text => {
    const { picking, editing } = get();
    // Đang chấm điểm cho chuyến đi thì giữ nguyên, để quán được chia sẻ thành điểm của chuyến.
    if (!(picking && editing)) go('map');
    setCfg(false); set({ share: null });
    setShared(({ count }) => ({ count: count + 1, text }));
  }), []);
  return <div className={'app t-' + s.tab + (s.rec.on || s.fix ? ' live' : '')}>
    <MapView pack={pack} />
    <div className="top"><Search key={shared.count} sharedText={shared.text} /><IconBtn i="gear" label="Cài đặt" onClick={() => setCfg(true)} /></div>
    {s.storageBlocked ? <p className="demo" role="alert">Trình duyệt đang chặn lưu trữ: dữ liệu sẽ mất khi đóng trang</p>
      : pack && <p className="demo">Bản dùng thử, chỉ có dữ liệu Hà Giang</p>}
    <Tools /><Notices /><Hud />
    <main>{s.tab === 'map' ? <MapPanel /> : s.tab === 'trips' ? <Trips /> : s.tab === 'places' ? <Places /> : <Recap pack={pack} />}</main>
    <nav aria-label="Mục chính">{TABS.map(([k, l, i], n) => <button key={k} aria-current={s.tab === k ? 'page' : undefined} onClick={() => go(k)} style={{ order: n < 2 ? n : n + 1 }}><Icon n={i} /><span>{l}</span></button>)}
      <button className="recbtn" style={{ order: 2 }} disabled={s.rec.on} onClick={() => st.startRec()} aria-label="Ghi hành trình"><i /><span>Ghi</span></button></nav>
    {s.form && <PlaceForm key={s.form.id ?? 'new'} init={s.form} />}{s.share && <ShareDialog />}{cfg && <SettingsDialog close={() => setCfg(false)} />}
  </div>;
}
