'use strict';
// ====================== Dữ liệu ======================
const GAMES = {
  p655: { key: 'p655', name: 'Vietlott Power 6/55', short: 'Power 6/55', max: 55, bonus: true, price: 10000 },
  m645: { key: 'm645', name: 'Vietlott Mega 6/45', short: 'Mega 6/45', max: 45, bonus: false, price: 10000 },
};
const GIAI = ['g8', 'g7', 'g6', 'g5', 'g4', 'g3', 'g2', 'g1', 'db'];
const GIAI_NAME = { g8: 'Giải tám', g7: 'Giải bảy', g6: 'Giải sáu', g5: 'Giải năm', g4: 'Giải tư', g3: 'Giải ba', g2: 'Giải nhì', g1: 'Giải nhất', db: 'Đặc biệt' };
const MIN_KY = 100;
const LS = {
  get(k, d) { try { const v = localStorage.getItem('cmkt_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('cmkt_' + k, JSON.stringify(v)); } catch (e) { toast('Không lưu được vào trình duyệt.'); } },
};
const DB = { meta: {}, p655: [], m645: [], mn: [] };

let MODE = 'file'; // 'server' (chạy bằng CHAY APP.bat), 'static' (web app trên mạng), 'file' (mở file trực tiếp)
async function loadDB() {
  let srv = null;
  if (location.protocol.startsWith('http')) {
    try { const r = await fetch('api/data', { cache: 'no-store' }); if (r.ok && (r.headers.get('content-type') || '').includes('json')) { srv = await r.json(); MODE = 'server'; } } catch (e) { }
    if (!srv) {
      srv = {}; MODE = 'static';
      for (const g of ['p655', 'm645', 'xsmn']) { try { const r = await fetch(`data/${g}.json?t=${Date.now()}`, { cache: 'no-store' }); srv[g] = r.ok ? await r.json() : null; } catch (e) { srv[g] = null; } }
    }
  }
  const emb = window.EMBED_DATA || {};
  for (const g of ['p655', 'm645']) {
    const src = (srv && srv[g] && srv[g].draws && srv[g].draws.length) ? srv[g] : (srv && srv[g] && srv[g].status !== 'ok' ? srv[g] : emb[g]);
    DB.meta[g] = src || { status: 'missing', note: 'Chưa có dữ liệu.' };
    const draws = (src && src.draws && src.draws.length ? src.draws : (emb[g] ? emb[g].draws : []));
    if (src && !src.draws && emb[g]) DB.meta[g].draws = emb[g].draws;
    DB[g] = draws.map(r => ({ id: r[0], date: r[1], nums: r.slice(2, 8), bonus: r.length > 8 ? r[8] : null })).sort((a, b) => a.date < b.date ? -1 : 1);
  }
  const mn = srv && srv.xsmn;
  DB.meta.xsmn = mn || { status: 'missing', note: MODE !== 'file' ? 'Chưa có dữ liệu miền Nam đã xác thực trên máy chủ.' : 'Bạn đang mở file trực tiếp nên app không tự tải được dữ liệu miền Nam. Hãy mở app bằng file "CHAY APP.bat" để app tải và đối chiếu dữ liệu từ 2 nguồn.' };
  DB.mn = mn && mn.days ? Object.entries(mn.days).map(([date, provinces]) => ({ date, provinces })).sort((a, b) => a.date < b.date ? -1 : 1) : [];
  const last = g => DB[g].length ? `${DB[g].at(-1).date.split('-').reverse().join('/')}` : '—';
  $('#dataInfo').innerHTML = `Dữ liệu đã xác thực tới: 6/55 ${last('p655')} · 6/45 ${last('m645')} · Miền Nam ${DB.mn.length ? last('mn') : 'chưa có'}<br>${{ server: 'Chạy trên máy tính (tự cập nhật khi mở)', static: 'Web app (tự cập nhật mỗi tối)', file: 'Mở file trực tiếp (dữ liệu đóng gói)' }[MODE]}`;
}

// ====================== Tiện ích ======================
const $ = s => document.querySelector(s);
const pad = (n, l = 2) => String(n).padStart(l, '0');
const vd = s => s ? s.split('-').reverse().join('/') : '';
const money = n => n.toLocaleString('vi-VN') + 'đ';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtTime = iso => { if (!iso) return '—'; const d = new Date(iso); return d.toLocaleString('vi-VN', { hour12: false }); };
function comb(n, k) { if (k < 0 || k > n) return 0; let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return Math.round(r); }
function ballsHTML(nums, opt = {}) { return nums.map(n => `<span class="ball ${opt.sm ? 'sm' : ''} ${opt.hits ? (opt.hits.has(n) ? 'hit' : 'miss') : ''}">${pad(n)}</span>`).join(''); }
function toast(msg) { const d = document.createElement('div'); d.className = 'note'; d.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:9;max-width:380px'; d.textContent = msg; document.body.appendChild(d); setTimeout(() => d.remove(), 3500); }
function parseNums(s, max, min = 1) { const a = (s.match(/\d+/g) || []).map(Number).filter(n => n >= min && n <= max); return [...new Set(a)]; }
function heatColor(t) { t = Math.max(0, Math.min(1, t)); const a = [30, 48, 66], b = [226, 72, 61]; return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`; }
const loOf = s => +s.slice(-2);
function normName(s) { const t = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z]/g, ''); return ({ tphcm: 'TP. HCM', hochiminh: 'TP. HCM' })[t] || s; }

// ====================== Chuẩn bị chuỗi kỳ cho phân tích ======================
function seriesFor(type, prov) {
  if (type === 'p655' || type === 'm645') {
    return { draws: DB[type].map(d => ({ date: d.date, label: '#' + pad(d.id, 5), sets: [d.nums] })), cfg: { lo: 1, hi: GAMES[type].max, pick: 6 }, meta: DB.meta[type], name: GAMES[type].name };
  }
  const isDe = type === 'mn_de';
  let draws;
  if (prov) {
    draws = [];
    DB.mn.forEach(d => d.provinces.forEach(p => { if (normName(p.name) === prov) draws.push({ date: d.date, label: p.name, sets: [isDe ? [loOf(p.prizes.db[0])] : GIAI.flatMap(g => p.prizes[g].map(loOf))] }); }));
  } else {
    draws = DB.mn.map(d => ({ date: d.date, label: d.provinces.map(p => p.name).join(', '), sets: d.provinces.map(p => isDe ? [loOf(p.prizes.db[0])] : GIAI.flatMap(g => p.prizes[g].map(loOf))) }));
  }
  const name = (isDe ? 'Xổ số miền Nam – 2 số cuối giải Đặc biệt' : 'Xổ số miền Nam – Lô tô 2 số (18 giải)') + (prov ? ` – đài ${prov}` : ' – tất cả các đài, mỗi ngày là 1 kỳ');
  return { draws, cfg: { lo: 0, hi: 99 }, meta: DB.meta.xsmn, name, lotto: true };
}
function provinces() { const s = new Set(); DB.mn.forEach(d => d.provinces.forEach(p => s.add(normName(p.name)))); return [...s].sort((a, b) => a.localeCompare(b, 'vi')); }

// ====================== Báo cáo hôm nay (theo mẫu trong file ý tưởng) ======================
const LINE = '═══════════════════════';
function renderReport() {
  const el = $('#tab-report');
  const provs = provinces();
  el.innerHTML = `
  <div class="card"><h2>📅 Báo cáo dự báo xổ số hôm nay <small>theo mẫu trong file "y tuong"</small></h2>
    <div class="row">Loại hình
      <select id="rpType"><option value="p655">Vietlott Power 6/55</option><option value="m645">Vietlott Mega 6/45</option>
        <option value="mn_lo">Miền Nam – Lô tô 2 số</option><option value="mn_de">Miền Nam – 2 số cuối Đặc biệt</option></select>
      <span id="rpProvBox">Đài <select id="rpProv"><option value="">Tất cả các đài (mỗi ngày 1 kỳ)</option>${provs.map(p => `<option>${esc(p)}</option>`).join('')}</select></span>
      Số kỳ phân tích <select id="rpN">${[100, 150, 200, 300].map(n => `<option>${n}</option>`).join('')}</select>
      <button class="btn pri" id="rpGo">Tạo báo cáo</button>
      <button class="btn" id="rpCopy">Sao chép</button>
    </div>
    <div class="muted small">Quy tắc trong file ý tưởng: dữ liệu phải khớp giữa 2 nguồn độc lập, tối thiểu 100 kỳ; nếu lệch hoặc thiếu thì dừng phân tích và báo lại. App không tự tạo hay đoán dữ liệu thiếu.</div>
  </div>
  <div id="rpOut" style="margin-top:14px"></div>`;
  const toggle = () => { $('#rpProvBox').style.display = $('#rpType').value.startsWith('mn') ? '' : 'none'; };
  $('#rpType').onchange = () => { toggle(); makeReport(); };
  $('#rpProv').onchange = makeReport; $('#rpN').onchange = makeReport;
  $('#rpGo').onclick = makeReport;
  $('#rpCopy').onclick = () => { const t = $('#rpText'); if (t) { navigator.clipboard.writeText(t.textContent).then(() => toast('Đã sao chép báo cáo.')); } };
  toggle(); makeReport();
}

function sourcesBlock(meta, ok) {
  const s = (meta && meta.sources) || [];
  return `🔍 Nguồn dữ liệu
- Nguồn 1: ${s[0] ? `${s[0].name} (${s[0].url})` : 'không có'}
- Nguồn 2: ${s[1] ? `${s[1].name} (${s[1].url})` : 'không có'}
- Thời gian cập nhật: ${s[0] ? `nguồn 1 lúc ${fmtTime(s[0].fetchedAt)}; nguồn 2 lúc ${fmtTime(s[1] && s[1].fetchedAt)}; đối chiếu lúc ${fmtTime(meta.verifiedAt)}` : '—'}
- Trạng thái xác thực: ${ok ? '✅' : '❌'} ${meta && meta.note ? meta.note : ''}`;
}

function makeReport() {
  const type = $('#rpType').value, prov = type.startsWith('mn') ? $('#rpProv').value : '', N = +$('#rpN').value;
  const S = seriesFor(type, prov);
  const out = $('#rpOut');
  const head = `${LINE}\n📅 BÁO CÁO DỰ BÁO XỔ SỐ HÔM NAY\n${LINE}\n`;
  const ok = S.meta && S.meta.status === 'ok';
  if (!ok || S.draws.length < Math.max(MIN_KY, N)) {
    const reason = !ok ? (S.meta && S.meta.note || 'Chưa có dữ liệu đã xác thực.') :
      `Chỉ có ${S.draws.length} kỳ đã xác thực cho "${S.name}", không đủ ${Math.max(MIN_KY, N)} kỳ yêu cầu.${prov ? ' Mỗi đài chỉ quay 1–2 lần/tuần nên phân tích riêng 1 đài cần dữ liệu nhiều năm; hãy chọn "Tất cả các đài".' : ''}`;
    const mism = (S.meta && S.meta.mismatches || []).slice(0, 10).map(m => `  • ${m.date}: ${m.problems ? m.problems.join('; ') : `nguồn 1 ${m.nguon1} ≠ nguồn 2 ${m.nguon2}`}`).join('\n');
    out.innerHTML = `<pre class="report" id="rpText">${esc(head + sourcesBlock(S.meta, ok) + `\n\n⛔ DỪNG PHÂN TÍCH\n- Lý do: ${reason}\n${mism ? '- Các kỳ không khớp:\n' + mism + '\n' : ''}- App không tự tạo hoặc giả định dữ liệu còn thiếu.\n${LINE}`)}</pre>`;
    return;
  }
  const A = Analysis.analyze(S.draws, N, S.cfg, { sims: 2000 });
  const fs = Lunar.info(new Date());
  const st = Analysis.strength(A, fs);
  const sg = Analysis.suggest(A, fs, S.cfg);
  const top = [...A.U].sort((a, b) => st[b] - st[a] || a - b).slice(0, 10);
  const gan = [...A.U].sort((a, b) => A.gap[b] - A.gap[a] || a - b).slice(0, 10);
  const prob = [...A.U].sort((a, b) => A.post[b] - A.post[a] || a - b).slice(0, 6);
  const unit = 'kỳ';
  const first = A.draws[0].date, last = A.draws.at(-1).date;
  const hanhList = fs.hopHanh.join(', ');
  const fmtSet = a => a.map(n => pad(n)).join(' - ');
  const jackpot = S.cfg.pick ? `Xác suất trúng Jackpot của 1 vé là 1/${comb(A.M, 6).toLocaleString('vi-VN')}, chọn số nào cũng như nhau.` :
    `Mỗi con lô có khoảng ${(100 * (1 - Math.pow(0.99, 18))).toFixed(1)}% khả năng về ở 1 đài, chọn con nào cũng như nhau.`;
  const trend = A.mc.chiP >= 0.05
    ? `Phân bố tần suất ${A.N} kỳ KHÔNG khác biệt có ý nghĩa so với quay ngẫu nhiên (Monte Carlo ${A.mc.sims.toLocaleString('vi-VN')} lần, p = ${A.mc.chiP.toFixed(2)}). Có ${A.mc.signif} số lệch "đáng chú ý", trong khi ngẫu nhiên thuần cũng tạo ra khoảng ${A.mc.expectSignif} số như vậy.`
    : `Phân bố tần suất có độ lệch hiếm gặp (Monte Carlo p = ${A.mc.chiP.toFixed(3)}). Điều này vẫn có thể do may rủi; không nên coi là quy luật.`;
  const text = head + sourcesBlock(S.meta, true) + `

📊 Tóm tắt thống kê
- Số kỳ phân tích: ${A.N} ${unit} (${vd(first)} → ${vd(last)})
- Loại hình xổ số: ${S.name}
- Độ tin cậy dữ liệu: Cao – 2 nguồn độc lập khớp 100% ở mọi kỳ được dùng

🔥 Top 10 số mạnh nhất
${top.map((n, i) => `${i + 1}. ${pad(n)} – điểm ${st[n]}/100 (về ${A.freq[n]}/${A.N} kỳ, đang gan ${A.gap[n]} kỳ, chu kỳ TB ${A.cycle[n] ? A.cycle[n].toFixed(1) : '—'} kỳ${fs.hopDigits.includes(n % 10) ? ', hợp hành ngày' : ''})`).join('\n')}

❄️ Top 10 số gan nhất
${gan.map((n, i) => `${i + 1}. ${pad(n)} – ${A.gap[n]} kỳ chưa về (chu kỳ TB ${A.cycle[n] ? A.cycle[n].toFixed(1) : '—'} kỳ, gan dài nhất ${A.maxGap[n]} kỳ)`).join('\n')}

🔗 Cặp số nổi bật
${A.topPairs.map(p => `- ${pad(p.a)} & ${pad(p.b)}: cùng về ${p.c} lần (ngẫu nhiên kỳ vọng ~${A.expPair.toFixed(1)} lần)`).join('\n')}

☯️ Phân tích phong thủy (tham khảo văn hóa)
- Ngày âm: ${fs.lunar} – ngày ${fs.canChiNgay}, tháng ${fs.canChiThang}, giờ ${fs.gio} (dương lịch ${fs.solar})
- Ngũ hành: ngày ${fs.napam} → hành ${fs.hanh}
- Âm dương: ngày ${fs.amduong} (can ${fs.canChiNgay.split(' ')[0]})
- Quẻ dịch (Mai Hoa, theo năm-tháng-ngày-giờ âm): ${fs.que} – thượng quái ${fs.queTren.n} (${fs.queTren.h}), hạ quái ${fs.queDuoi.n} (${fs.queDuoi.h}), hào ${fs.haoDong} động
- Số hợp: số có đuôi ${fs.hopDigits.join(', ')} (hành ${hanhList})
- Số nên tránh: số có đuôi ${fs.tranhDigits.join(', ')} (hành ${fs.tranhHanh} khắc ${fs.hanh})

🎯 Bộ số đề xuất
🟢 An toàn
${fmtSet(sg.safe)}
🟡 Cân bằng
${fmtSet(sg.bal)}
🔴 Mạo hiểm
${fmtSet(sg.risk)}

📈 Điểm xác suất cao nhất
| Số | Điểm |
|----|------|
${prob.map(n => `| ${pad(n)} | ${(A.post[n] * 100).toFixed(1)}% |`).join('\n')}
(Điểm = xác suất số đó xuất hiện ở kỳ tới theo mô hình Bayes. Mức nền nếu hoàn toàn ngẫu nhiên: ${(A.p0 * 100).toFixed(1)}%.)

📝 Kết luận
- Nhận định xu hướng: ${trend}
- Lý do chọn: 🟢 An toàn = 6 số có xác suất Bayes cao nhất, bỏ số kỵ hành ngày; 🟡 Cân bằng = 2 số tần suất cao + 2 số đúng chu kỳ + 2 số hợp hành ${fs.hanh}; 🔴 Mạo hiểm = 4 số gan lâu nhất + 2 số gan hợp hành. "An toàn/Mạo hiểm" chỉ là phong cách chọn, không phải cơ hội trúng cao hay thấp hơn.
- ${jackpot}
- Đây chỉ là dự báo tham khảo, không đảm bảo trúng thưởng.
${LINE}`;
  out.innerHTML = `<pre class="report" id="rpText">${esc(text)}</pre>
   <div class="grid g2" style="margin-top:14px">
    <div class="card"><h2>Bản đồ tần suất ${A.N} kỳ <small>đỏ = về nhiều</small></h2>${heatGrid(A, S.cfg.pick ? (A.M === 55 ? 11 : 9) : 10)}</div>
    <div class="card"><h2>Lưu bộ số</h2>${[['🟢 An toàn', sg.safe], ['🟡 Cân bằng', sg.bal], ['🔴 Mạo hiểm', sg.risk]].map(([l, s], i) => `<div class="ticket"><b style="width:110px">${l}</b>${ballsHTML(s, { sm: 1 })}${S.cfg.pick ? `<button class="btn" data-s="${i}" style="margin-left:auto;padding:3px 8px">Lưu</button>` : ''}</div>`).join('')}
      <div class="note">Monte Carlo: mô phỏng ${A.mc.sims.toLocaleString('vi-VN')} lần ${A.N} kỳ quay hoàn toàn ngẫu nhiên. Số về nhiều nhất thực tế (${A.mc.obsMax} lần) xuất hiện hoặc vượt trong ${(A.mc.maxP * 100).toFixed(0)}% các lần mô phỏng, tức là "số nóng" như vậy là chuyện bình thường của may rủi.</div></div>
   </div>`;
  out.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { saveTicket(type, [sg.safe, sg.bal, sg.risk][+b.dataset.s], 'Báo cáo ' + ['an toàn', 'cân bằng', 'mạo hiểm'][+b.dataset.s]); b.textContent = 'Đã lưu ✓'; b.disabled = true; });
}
function heatGrid(A, cols) {
  const fMax = Math.max(...A.U.map(n => A.freq[n])), fMin = Math.min(...A.U.map(n => A.freq[n]));
  return `<div class="heat" style="grid-template-columns:repeat(${cols},1fr)">${A.U.map(n => `<div class="c" style="background:${heatColor((A.freq[n] - fMin) / ((fMax - fMin) || 1))}" title="Số ${pad(n)}: về ${A.freq[n]} kỳ · gan ${A.gap[n]} · Bayes ${(A.post[n] * 100).toFixed(1)}%"><b>${pad(n)}</b>${A.freq[n]}<br><i>gan ${A.gap[n]}</i></div>`).join('')}</div>`;
}

// ====================== Tab Vietlott ======================
let curGame = 'p655';
function vlStats(draws, max, win) {
  const recent = draws.slice(-win);
  const freq = Array(max + 1).fill(0); recent.forEach(d => d.nums.forEach(n => freq[n]++));
  const gap = Array(max + 1).fill(draws.length);
  for (let i = draws.length - 1; i >= 0; i--) draws[i].nums.forEach(n => { if (gap[n] === draws.length) gap[n] = draws.length - 1 - i; });
  return { freq, gap, recent };
}
function sumRange(draws) { const s = draws.map(d => d.nums.reduce((a, b) => a + b, 0)).sort((a, b) => a - b); return [s[Math.floor(s.length * .1)], s[Math.floor(s.length * .9)]]; }
function weightedPick(weights, k, rng = Math.random) {
  const pool = weights.map((w, i) => [i, w]).filter(x => x[0] > 0 && x[1] > 0); const out = [];
  while (out.length < k && pool.length) { const tot = pool.reduce((a, x) => a + x[1], 0); let r = rng() * tot, j = 0; while (j < pool.length - 1 && (r -= pool[j][1]) > 0) j++; out.push(pool[j][0]); pool.splice(j, 1); }
  return out.sort((a, b) => a - b);
}
const STRATS = {
  random: { name: 'Ngẫu nhiên thuần', desc: 'Mọi số như nhau (giống macro quay số trong file Excel).' },
  hot: { name: 'Số nóng', desc: 'Ưu tiên số về nhiều trong 100 kỳ gần nhất.' },
  cold: { name: 'Số gan (lâu chưa về)', desc: 'Ưu tiên số đã lâu không xuất hiện.' },
  mix: { name: 'Cân bằng', desc: 'Trộn số nóng và số gan, lọc tổng và chẵn/lẻ theo lịch sử.' },
};
function strategyWeights(strat, draws, max, win) {
  const st = vlStats(draws, max, win), w = Array(max + 1).fill(0);
  const fMax = Math.max(...st.freq.slice(1)) || 1, gMax = Math.max(...st.gap.slice(1)) || 1;
  for (let n = 1; n <= max; n++) w[n] = strat === 'random' ? 1 : strat === 'hot' ? 1 + 3 * st.freq[n] / fMax : strat === 'cold' ? 1 + 3 * st.gap[n] / gMax : 1 + 1.5 * st.freq[n] / fMax + 1.5 * st.gap[n] / gMax;
  return w;
}
function genTicket(strat, draws, max, useFilter, rng = Math.random, w) {
  w = w || strategyWeights(strat, draws, max, 100);
  const [lo, hi] = useFilter ? sumRange(draws) : [0, 1e9];
  for (let t = 0; t < 300; t++) { const p = weightedPick(w, 6, rng); const s = p.reduce((a, b) => a + b, 0), odd = p.filter(n => n % 2).length; if (!useFilter || (s >= lo && s <= hi && odd >= 2 && odd <= 4)) return p; }
  return weightedPick(w, 6, rng);
}
function renderVL() {
  const g = GAMES[curGame], draws = DB[curGame], el = $('#tab-vl');
  if (!draws.length) { el.innerHTML = `<div class="stop">Chưa có dữ liệu đã xác thực cho ${g.name}. ${esc(DB.meta[curGame].note || '')}</div>`; return; }
  const last = draws.at(-1), meta = DB.meta[curGame];
  el.innerHTML = `
  ${meta.status !== 'ok' ? `<div class="stop" style="margin-bottom:12px">❌ Lần cập nhật gần nhất không xác thực được: ${esc(meta.note)}. Đang hiển thị dữ liệu đã xác thực trước đó.</div>` : ''}
  <div class="grid g2">
    <div class="card"><h2>Kết quả mới nhất · ${g.short} <small>Kỳ #${pad(last.id, 5)} · ${vd(last.date)} · ✅ khớp 2 nguồn</small></h2>
      <div>${last.nums.map(n => `<span class="ball big">${pad(n)}</span>`).join('')}${last.bonus != null ? `<span class="ball big bonus" title="Số đặc biệt">${pad(last.bonus)}</span>` : ''}</div>
      <div class="muted small" style="margin-top:6px">Tổng: ${last.nums.reduce((a, b) => a + b, 0)} · Lẻ/Chẵn: ${last.nums.filter(n => n % 2).length}/${last.nums.filter(n => n % 2 === 0).length}${g.bonus ? ' · Bóng vàng là số đặc biệt (Jackpot 2)' : ''}</div>
      <h2 style="margin-top:14px">5 kỳ trước</h2>
      ${draws.slice(-6, -1).reverse().map(d => `<div class="ticket"><span class="tag">#${pad(d.id, 5)} ${vd(d.date)}</span>${ballsHTML(d.nums, { sm: 1 })}${d.bonus != null ? `<span class="ball sm bonus">${pad(d.bonus)}</span>` : ''}</div>`).join('')}
    </div>
    <div class="card"><h2>🎲 Tạo bộ số</h2>
      <div class="row">Cách chọn <select id="vlStrat">${Object.entries(STRATS).map(([k, v]) => `<option value="${k}" ${k === 'mix' ? 'selected' : ''}>${v.name}</option>`).join('')}</select>
        Số bộ <input type="number" id="vlCount" value="5" min="1" max="50" style="width:60px">
        <label><input type="checkbox" id="vlFilter" checked> Lọc tổng & chẵn/lẻ</label></div>
      <div class="muted small" id="vlStratDesc"></div>
      <div class="row"><button class="btn pri" id="vlGen">Tạo bộ số</button><button class="btn gold" id="vlSpin">🎰 Quay số may mắn</button></div>
      <div id="vlSpinBox" style="min-height:62px;margin:6px 0"></div>
      <div id="vlOut"></div>
    </div>
  </div>
  <div class="grid g2" style="margin-top:14px">
    <div class="card"><h2>🔍 Dò bộ số với lịch sử</h2>
      <div class="row"><input type="text" id="vlCheckIn" placeholder="Ví dụ: 5 9 21 31 43 53" style="flex:1"><button class="btn" id="vlCheck">Dò</button></div>
      <div id="vlCheckOut" class="small"></div></div>
    <div class="card"><h2>🧪 Kiểm chứng chiến lược</h2>
      <div class="small muted">Ở mỗi kỳ trong 200 kỳ gần nhất, chỉ dùng dữ liệu trước kỳ đó để tạo 20 bộ theo từng cách rồi đếm số trúng. Cách nào thật sự "dự đoán" được thì phải vượt mức ngẫu nhiên.</div>
      <div class="row"><button class="btn" id="vlBT">Chạy kiểm chứng</button></div><div id="vlBTOut"></div></div>
  </div>
  <div class="card" style="margin-top:14px"><h2>📜 Lịch sử đã xác thực <small>${draws.length} kỳ</small><input type="text" id="vlHistQ" placeholder="Lọc theo số, ví dụ 7 23" style="margin-left:auto"></h2>
    <div class="scroll"><table id="vlHist"></table></div></div>`;
  const desc = () => $('#vlStratDesc').textContent = STRATS[$('#vlStrat').value].desc; desc();
  $('#vlStrat').onchange = desc;
  $('#vlGen').onclick = () => {
    const s = $('#vlStrat').value, k = Math.min(50, Math.max(1, +$('#vlCount').value || 5)), f = $('#vlFilter').checked, w = strategyWeights(s, draws, g.max, 100);
    const list = []; for (let i = 0; i < k; i++) list.push(genTicket(s, draws, g.max, f, Math.random, w));
    $('#vlOut').innerHTML = list.map((t, i) => `<div class="ticket">${ballsHTML(t, { sm: 1 })}<span class="muted small">tổng ${t.reduce((a, b) => a + b, 0)}</span><button class="btn" style="margin-left:auto;padding:3px 8px" data-i="${i}">Lưu</button></div>`).join('');
    $('#vlOut').querySelectorAll('button').forEach(b => b.onclick = () => { saveTicket(curGame, list[+b.dataset.i], STRATS[s].name); b.textContent = 'Đã lưu ✓'; b.disabled = true; });
  };
  $('#vlSpin').onclick = luckySpin; $('#vlCheck').onclick = checkVL; $('#vlBT').onclick = backtestVL;
  $('#vlHistQ').oninput = renderHist; renderHist();
}
function luckySpin() {
  const g = GAMES[curGame], box = $('#vlSpinBox'); let ticks = 0;
  const final = weightedPick(Array(g.max + 1).fill(1), 6);
  const timer = setInterval(() => {
    ticks++; const tmp = weightedPick(Array(g.max + 1).fill(1), 6);
    box.innerHTML = tmp.map(n => `<span class="ball big spin" style="filter:hue-rotate(${Math.random() * 360}deg)">${pad(n)}</span>`).join('');
    if (ticks > 18) {
      clearInterval(timer);
      box.innerHTML = final.map(n => `<span class="ball big">${pad(n)}</span>`).join('') + ` <button class="btn" id="spinSave">Lưu bộ này</button>`;
      $('#spinSave').onclick = e => { saveTicket(curGame, final, 'Quay may mắn'); e.target.textContent = 'Đã lưu ✓'; e.target.disabled = true; };
    }
  }, 90);
}
function checkVL() {
  const g = GAMES[curGame], nums = parseNums($('#vlCheckIn').value, g.max);
  if (nums.length < 6) { $('#vlCheckOut').innerHTML = '<span class="muted">Nhập ít nhất 6 số khác nhau trong khoảng 1–' + g.max + '.</span>'; return; }
  const set = new Set(nums), cnt = { 3: 0, 4: 0, 5: 0, 6: 0 }, best = []; let b5 = 0;
  DB[curGame].forEach(d => { const m = d.nums.filter(n => set.has(n)).length; if (m >= 3) { cnt[Math.min(m, 6)]++; best.push([m, d]); } if (g.bonus && m === 5 && set.has(d.bonus)) b5++; });
  best.sort((a, b) => b[0] - a[0] || (a[1].date < b[1].date ? 1 : -1));
  $('#vlCheckOut').innerHTML = `<div>Trong ${DB[curGame].length} kỳ: trùng 6 số <b>${cnt[6]}</b> lần · 5 số <b>${cnt[5]}</b>${g.bonus ? ` (5 số + đặc biệt: ${b5})` : ''} · 4 số <b>${cnt[4]}</b> · 3 số <b>${cnt[3]}</b></div>
  <div class="scroll" style="max-height:220px;margin-top:6px">${best.slice(0, 30).map(([m, d]) => `<div class="ticket"><span class="tag">#${pad(d.id, 5)} ${vd(d.date)}</span>${ballsHTML(d.nums, { sm: 1, hits: set })}<b>${m} số</b></div>`).join('') || '<span class="muted">Chưa từng trùng từ 3 số trở lên.</span>'}</div>`;
}
function backtestVL() {
  const g = GAMES[curGame], draws = DB[curGame], T = Math.min(200, draws.length - 100), K = 20, rng = Analysis.rng32(12345);
  if (T < 20) { $('#vlBTOut').innerHTML = 'Chưa đủ dữ liệu.'; return; }
  $('#vlBTOut').innerHTML = '<span class="muted">Đang chạy…</span>';
  setTimeout(() => {
    const res = {};
    for (const s of Object.keys(STRATS)) {
      let tot = 0, ge3 = 0, n = 0;
      for (let i = draws.length - T; i < draws.length; i++) {
        const hist = draws.slice(0, i), w = strategyWeights(s, hist, g.max, 100), tgt = new Set(draws[i].nums);
        for (let k = 0; k < K; k++) { const t = genTicket(s, hist, g.max, s === 'mix', rng, w); const m = t.filter(x => tgt.has(x)).length; tot += m; if (m >= 3) ge3++; n++; }
      }
      res[s] = { avg: tot / n, ge3: ge3 / n * 100 };
    }
    let p3 = 0; for (let m = 3; m <= 6; m++) p3 += comb(6, m) * comb(g.max - 6, 6 - m) / comb(g.max, 6);
    $('#vlBTOut').innerHTML = `<table><tr><th>Cách chọn</th><th>TB số trúng / vé</th><th>% vé trúng ≥3 số</th></tr>
      ${Object.entries(res).map(([k, v]) => `<tr><td>${STRATS[k].name}</td><td>${v.avg.toFixed(3)}</td><td>${v.ge3.toFixed(2)}%</td></tr>`).join('')}
      <tr><td><b>Lý thuyết ngẫu nhiên</b></td><td><b>${(36 / g.max).toFixed(3)}</b></td><td><b>${(p3 * 100).toFixed(2)}%</b></td></tr></table>
      <div class="note">Các cách đều xấp xỉ mức ngẫu nhiên; chênh lệch nhỏ là dao động mẫu. Xác suất trúng Jackpot 1 vé ${g.short} là 1/${comb(g.max, 6).toLocaleString('vi-VN')}.</div>`;
  }, 30);
}
function renderHist() {
  const q = parseNums($('#vlHistQ').value, GAMES[curGame].max), qs = new Set(q);
  const rows = DB[curGame].slice().reverse().filter(d => q.every(n => d.nums.includes(n) || d.bonus === n)).slice(0, 400);
  $('#vlHist').innerHTML = `<tr><th>Kỳ</th><th>Ngày</th><th>Kết quả</th></tr>` + rows.map(d => `<tr><td>#${pad(d.id, 5)}</td><td>${vd(d.date)}</td><td>${d.nums.map(n => `<span class="ball sm" ${qs.size && !qs.has(n) ? 'style="opacity:.45"' : ''}>${pad(n)}</span>`).join('')}${d.bonus != null ? `<span class="ball sm bonus">${pad(d.bonus)}</span>` : ''}</td></tr>`).join('');
}

// ====================== Tab Xổ số miền Nam ======================
const MN_PRIZE = { db: 2000000000, g1: 30000000, g2: 15000000, g3: 10000000, g4: 3000000, g5: 1000000, g6: 400000, g7: 200000, g8: 100000 };
function renderMN() {
  const el = $('#tab-mn');
  if (!DB.mn.length) { el.innerHTML = `<div class="stop">⛔ Chưa có dữ liệu miền Nam đã xác thực. ${esc(DB.meta.xsmn.note || '')}</div>`; return; }
  const provs = provinces();
  el.innerHTML = `${mnTodayHTML()}
  <div class="grid g2" style="margin-top:14px">
    <div class="card"><h2>Kết quả miền Nam <select id="mnDate">${DB.mn.slice().reverse().map(d => `<option value="${d.date}">${vd(d.date)} – ${esc(d.provinces.map(p => p.name).join(', '))}</option>`).join('')}</select> <small>✅ khớp 2 nguồn</small></h2><div id="mnBoard" style="overflow:auto"></div></div>
    <div class="card"><h2>🎫 Dò vé số</h2>
      <div class="row"><input type="text" id="mnTicket" placeholder="Số vé 6 chữ số, ví dụ 067871" style="width:170px"><select id="mnTDate"></select><button class="btn pri" id="mnCheck">Dò</button></div>
      <div id="mnCheckOut" class="small"></div>
      <div class="muted small" style="margin-top:8px">Cơ cấu giải vé 10.000đ: ĐB 2 tỷ (trùng 6 số), Nhất 30tr, Nhì 15tr, Ba 10tr, Tư 3tr (5 số cuối), Năm 1tr, Sáu 400k (4 số cuối), Bảy 200k (3 số cuối), Tám 100k (2 số cuối); phụ ĐB 50tr (trùng 5 số cuối ĐB, sai số đầu); khuyến khích 6tr (sai 1 chữ số so với ĐB, trừ số đầu). Hãy kiểm tra lại với đại lý.</div>
    </div>
  </div>
  <div class="card" style="margin-top:14px"><h2>📊 Thống kê lô tô <small>
      Đài <select id="mnProv"><option value="">Tất cả các đài</option>${provs.map(p => `<option>${esc(p)}</option>`).join('')}</select>
      trong <select id="mnWin">${[30, 60, 100, 200].map(n => `<option ${n === 100 ? 'selected' : ''}>${n}</option>`).join('')}</select> kỳ gần nhất</small></h2><div id="mnStats"></div></div>`;
  const dates = DB.mn.slice().reverse().map(d => `<option value="${d.date}">${vd(d.date)}</option>`).join('');
  $('#mnTDate').innerHTML = `<option value="">7 ngày gần nhất</option>` + dates;
  $('#mnDate').onchange = showMNBoard; showMNBoard();
  $('#mnProv').onchange = renderMNStats; $('#mnWin').onchange = renderMNStats; renderMNStats();
  $('#mnCheck').onclick = checkMNTicket;
}
const THU = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
function hashN(str) { let h = 5381; for (const c of str) h = (h * 33 + c.charCodeAt(0)) >>> 0; return h; }
function mnTodayHTML() {
  const now = new Date();
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  let target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 16, 0);
  if (now.getHours() >= 17 || DB.mn.some(d => d.date === iso(target))) target = new Date(target.getTime() + 86400000);
  const wd = target.getDay();
  const ref = DB.mn.slice().reverse().find(d => new Date(d.date + 'T12:00:00').getDay() === wd);
  const title = `🎯 Gợi ý số nên mua ${iso(target) === iso(now) ? 'hôm nay' : 'ngày mai'} – ${THU[wd]} ${vd(iso(target))} <small>tham khảo, không đảm bảo trúng</small>`;
  const S = seriesFor('mn_lo', '');
  if (DB.meta.xsmn.status !== 'ok' || S.draws.length < MIN_KY || !ref) {
    return `<div class="card"><h2>${title}</h2><div class="stop">⛔ Dừng: ${esc(DB.meta.xsmn.status !== 'ok' ? DB.meta.xsmn.note : 'chưa đủ 100 kỳ dữ liệu đã xác thực.')}</div></div>`;
  }
  const A = Analysis.analyze(S.draws, MIN_KY, S.cfg, { sims: 200 });
  const D = seriesFor('mn_de', ''), B = Analysis.analyze(D.draws, MIN_KY, D.cfg, { sims: 100 });
  const fs = Lunar.info(target), st = Analysis.strength(A, fs), stDe = Analysis.strength(B, fs);
  const allTop = [...A.U].sort((a, b) => st[b] - st[a] || a - b).slice(0, 6);
  const rows = ref.provinces.map(p => {
    const name = normName(p.name);
    const P = seriesFor('mn_lo', name).draws, PD = seriesFor('mn_de', name).draws;
    const pf = {}; A.U.forEach(n => pf[n] = 0); P.forEach(d => new Set(d.sets[0]).forEach(n => pf[n]++));
    const vals = A.U.map(n => pf[n]), mean = vals.reduce((a, b) => a + b, 0) / vals.length, sd = Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length) || 1;
    const sc = {}; A.U.forEach(n => sc[n] = st[n] + 12 * (pf[n] - mean) / sd + (hashN(name + n + iso(target)) % 7) - 3);
    const lo = [...A.U].sort((a, b) => sc[b] - sc[a] || a - b).slice(0, 3);
    const pde = {}; B.U.forEach(n => pde[n] = 0); PD.forEach(d => pde[d.sets[0][0]]++);
    const deSc = {}; B.U.forEach(n => deSc[n] = stDe[n] + 8 * pde[n] + (hashN('de' + name + n + iso(target)) % 9) - 4);
    const de = [...B.U].filter(n => !lo.includes(n)).sort((a, b) => deSc[b] - deSc[a] || a - b)[0];
    return `<tr><td><b>${esc(p.name)}</b><br><span class="muted small">${P.length} kỳ dữ liệu của đài</span></td>
      <td>${lo.map(n => `<span class="ball">${pad(n)}</span>`).join('')}</td>
      <td><span class="ball bonus">${pad(lo[0])}</span><div class="muted small">tìm vé có 2 số cuối ${pad(lo[0])}</div></td>
      <td><span class="ball" style="background:radial-gradient(circle at 35% 30%,#b99cff,#5b3bb5)">${pad(de)}</span></td></tr>`;
  }).join('');
  return `<div class="card"><h2>${title}</h2>
    <div class="small muted">Các đài quay ${THU[wd].toLowerCase()} (theo lịch gần nhất trong dữ liệu): ${esc(ref.provinces.map(p => p.name).join(', '))}. Ngày âm ${fs.lunar}, ngày ${fs.canChiNgay} – hành ${fs.hanh}, số hợp đuôi ${fs.hopDigits.join(', ')}, nên tránh đuôi ${fs.tranhDigits.join(', ')}.</div>
    <div style="overflow:auto"><table style="margin-top:8px"><tr><th>Đài</th><th>Lô gợi ý (2 số cuối)</th><th>Bạch thủ / đuôi vé nên chọn</th><th>Đặc biệt 2 số cuối</th></tr>${rows}</table></div>
    <div class="row"><b>Lô đẹp chung miền Nam:</b> ${allTop.map(n => `<span class="pill hot">${pad(n)}</span>`).join('')}</div>
    <div class="note">Cách chọn: điểm tổng hợp từ 100 kỳ miền Nam đã xác thực (tần suất Bayes, chu kỳ), tần suất riêng của từng đài và số hợp hành ngày. Thực tế mỗi con lô chỉ có khoảng 16,5% khả năng về ở 1 đài, 2 số cuối giải đặc biệt khoảng 1%, chọn số nào cũng như nhau. Chỉ để tham khảo cho vui.</div></div>`;
}
function showMNBoard() {
  const d = DB.mn.find(x => x.date === $('#mnDate').value);
  $('#mnBoard').innerHTML = `<table class="board"><tr><th></th>${d.provinces.map(p => `<th>${esc(p.name)}</th>`).join('')}</tr>${GIAI.map(g => `<tr><td>${GIAI_NAME[g]}</td>${d.provinces.map(p => `<td class="${g === 'db' ? 'db' : ''}">${p.prizes[g].join('<br>')}</td>`).join('')}</tr>`).join('')}</table>`;
}
function renderMNStats() {
  const prov = $('#mnProv').value, win = +$('#mnWin').value;
  const S = seriesFor('mn_lo', prov);
  if (S.draws.length < 10) { $('#mnStats').innerHTML = '<span class="muted">Chưa đủ kỳ cho đài này.</span>'; return; }
  const A = Analysis.analyze(S.draws, Math.min(win, S.draws.length), S.cfg, { sims: 300 });
  const hot = [...A.U].sort((a, b) => A.freq[b] - A.freq[a]).slice(0, 10), gan = [...A.U].sort((a, b) => A.gap[b] - A.gap[a]).slice(0, 10);
  const D = seriesFor('mn_de', prov), B = Analysis.analyze(D.draws, Math.min(win, D.draws.length), D.cfg, { sims: 100 });
  const deHot = [...B.U].sort((a, b) => B.freq[b] - B.freq[a]).slice(0, 10);
  $('#mnStats').innerHTML = `<div class="muted small">${A.N} kỳ${prov ? ` của đài ${esc(prov)}` : ' (mỗi ngày gồm tất cả các đài)'} · ô đỏ = về nhiều · "gan" = số kỳ chưa về.${prov && A.N < MIN_KY ? ` Đài này chỉ có ${A.N} kỳ trong dữ liệu, chưa đủ 100 kỳ để làm báo cáo.` : ''}</div>
    <div style="margin:8px 0">${heatGrid(A, 10)}</div>
    <div class="grid g3">
      <div><b>🔥 Lô về nhiều</b><br>${hot.map(n => `<span class="pill hot">${pad(n)} · ${A.freq[n]}</span>`).join('')}</div>
      <div><b>❄️ Lô gan</b><br>${gan.map(n => `<span class="pill cold">${pad(n)} · ${A.gap[n]} kỳ</span>`).join('')}</div>
      <div><b>Đặc biệt (2 số cuối) về nhiều</b><br>${deHot.map(n => `<span class="pill">${pad(n)} · ${B.freq[n]}</span>`).join('')}</div>
    </div>`;
}
function checkMNTicket() {
  const t = ($('#mnTicket').value.match(/\d{6}/) || [''])[0];
  if (!t) { $('#mnCheckOut').innerHTML = 'Nhập đúng 6 chữ số.'; return; }
  const dsel = $('#mnTDate').value;
  const days = dsel ? DB.mn.filter(d => d.date === dsel) : DB.mn.slice(-7);
  const res = [];
  days.slice().reverse().forEach(d => d.provinces.forEach(p => {
    const wins = [];
    GIAI.forEach(g => p.prizes[g].forEach(v => { if (t.endsWith(v)) wins.push(`${GIAI_NAME[g]} (${v}) – ${money(MN_PRIZE[g])}`); }));
    const db = p.prizes.db[0];
    if (t !== db && t.slice(1) === db.slice(1)) wins.push(`Giải phụ ĐB – ${money(50000000)}`);
    else if (t !== db && t[0] === db[0] && [...t].filter((c, i) => c !== db[i]).length === 1) wins.push(`Giải khuyến khích – ${money(6000000)}`);
    res.push(`<div class="ticket"><span class="tag">${vd(d.date)}</span><b>${esc(p.name)}</b> ${wins.length ? `<span class="ok">🎉 ${wins.join('; ')}</span>` : '<span class="muted">không trúng</span>'}</div>`);
  }));
  $('#mnCheckOut').innerHTML = res.join('');
}

// ====================== Bộ số đã lưu ======================
function saveTicket(game, nums, note) { const s = LS.get('saved', []); s.unshift({ game, nums, note, at: new Date().toISOString().slice(0, 10), afterDate: DB[game].length ? DB[game].at(-1).date : '' }); LS.set('saved', s); }
function renderSaved() {
  const s = LS.get('saved', []), el = $('#tab-saved');
  el.innerHTML = `<div class="card"><h2>⭐ Bộ số đã lưu <small>tự dò với các kỳ quay SAU ngày lưu</small></h2>
   <div class="row"><select id="svGame">${Object.values(GAMES).map(g => `<option value="${g.key}">${g.short}</option>`).join('')}</select>
    <input type="text" id="svIn" placeholder="Nhập bộ số tự chọn, ví dụ 2 11 22 36 52 53" style="flex:1"><button class="btn" id="svAdd">Thêm</button>
    <button class="btn" id="svClear" style="margin-left:auto">Xoá tất cả</button></div><div id="svList"></div></div>`;
  $('#svAdd').onclick = () => { const g = $('#svGame').value, n = parseNums($('#svIn').value, GAMES[g].max); if (n.length < 6) return toast('Cần ít nhất 6 số.'); saveTicket(g, n.sort((a, b) => a - b), 'Tự chọn'); renderSaved(); };
  $('#svClear').onclick = () => { if (confirm('Xoá tất cả bộ số đã lưu?')) { LS.set('saved', []); renderSaved(); } };
  $('#svList').innerHTML = s.length ? s.map((t, i) => {
    const g = GAMES[t.game]; if (!g) return '';
    const after = DB[t.game].filter(d => d.date > (t.afterDate || '')); const set = new Set(t.nums);
    let best = null; after.forEach(d => { const m = d.nums.filter(n => set.has(n)).length; if (!best || m > best.m) best = { m, d }; });
    return `<div class="ticket"><span class="tag">${g.short}</span>${ballsHTML(t.nums, { sm: 1, hits: best ? new Set(best.d.nums) : null })}
      <span class="muted small">${esc(t.note)} · lưu ${vd(t.at)} · ${after.length ? `${after.length} kỳ sau đó, tốt nhất trùng <b>${best.m}</b> số (kỳ ${vd(best.d.date)})` : 'chưa có kỳ quay mới'}</span>
      <button class="btn" data-i="${i}" style="margin-left:auto;padding:2px 8px">Xoá</button></div>`;
  }).join('') : '<div class="muted">Chưa có bộ số nào.</div>';
  $('#svList').querySelectorAll('button[data-i]').forEach(b => b.onclick = () => { const s = LS.get('saved', []); s.splice(+b.dataset.i, 1); LS.set('saved', s); renderSaved(); });
}

// ====================== Săn Jackpot nhóm (sheet 6-45 / 6-55 trong Excel) ======================
const GROUP_DEFAULT = { game: 'm645', title: 'Săn Jackpot 6/45 cùng nhóm', bao: 11, members: [
  { name: 'Người 1', nums: [1, 6, 7, 8, 9, 19, 22, 23, 28, 33, 40] }, { name: 'Người 2', nums: [2, 6, 8, 9, 11, 12, 16, 19, 29, 35, 45] },
  { name: 'Người 3', nums: [1, 2, 6, 7, 9, 10, 11, 19, 20, 22, 45] }, { name: 'Người 4', nums: [1, 2, 5, 11, 12, 22, 23, 25, 28, 31, 33] },
  { name: 'Người 5', nums: [1, 2, 6, 8, 10, 11, 12, 20, 22, 26, 27] }, { name: 'Người 6', nums: [3, 7, 8, 9, 10, 15, 18, 19, 20, 24, 25] }],
  dayso: [[3, 5, 9, 10, 12, 20, 25, 29, 31, 35, 40], [1, 2, 6, 8, 9, 11, 19, 22, 28, 33, 45]], active: 0 };
const baoTickets = (N, max) => N === 5 ? max - 5 : comb(N, 6);
function baoPrizeText(N, m) { const parts = []; for (let k = 6; k >= 3; k--) { const c = comb(m, k) * comb(N - m, 6 - k); if (c > 0) parts.push(`${c} vé trúng ${k} số`); } return parts.join(', '); }
function renderGroup() {
  const G = LS.get('group', null) || JSON.parse(JSON.stringify(GROUP_DEFAULT)); const save = () => LS.set('group', G);
  const g = GAMES[G.game], max = g.max;
  const votes = Array(max + 1).fill(0), score = Array(max + 1).fill(0);
  G.members.forEach(m => m.nums.forEach((n, i) => { if (n <= max) { votes[n]++; score[n] += (m.nums.length - i); } }));
  const vMax = Math.max(1, ...votes), el = $('#tab-group'), per = Math.max(1, G.members.length);
  el.innerHTML = `<div class="card"><h2>👥 Săn Jackpot nhóm <small>như sheet "6-45 / 6-55": mỗi người chọn số, đếm phiếu, chọn dãy bao rồi chia tiền</small></h2>
   <div class="row"><input type="text" id="grTitle" value="${esc(G.title)}" style="flex:1">
     <select id="grGame">${Object.values(GAMES).map(x => `<option value="${x.key}" ${x.key === G.game ? 'selected' : ''}>${x.short}</option>`).join('')}</select>
     <button class="btn" id="grReset">Khôi phục dữ liệu Excel</button></div>
   <table><tr><th style="width:140px">Tên</th><th>Số chọn (theo thứ tự ưu tiên)</th><th style="width:60px"></th></tr>
    ${G.members.map((m, i) => `<tr><td><input type="text" data-n="${i}" value="${esc(m.name)}" style="width:130px"></td><td><input type="text" data-v="${i}" value="${m.nums.join(' ')}" style="width:100%"></td><td><button class="btn" data-x="${i}" style="padding:2px 8px">Xoá</button></td></tr>`).join('')}
   </table><div class="row"><button class="btn" id="grAdd">+ Thêm người</button><span class="muted small">Sửa xong bấm ra ngoài ô để cập nhật.</span></div></div>
  <div class="card" style="margin-top:14px"><h2>🔮 Thần linh mách bảo <small>số người chọn mỗi số · bấm ô để thêm/bớt khỏi dãy đang chọn</small></h2>
   <div class="heat" style="grid-template-columns:repeat(${max === 55 ? 11 : 9},1fr)">${[...Array(max).keys()].map(i => i + 1).map(n => `<div class="c ${G.dayso[G.active].includes(n) ? 'sel' : ''}" data-c="${n}" style="cursor:pointer;background:${heatColor(votes[n] / vMax)}"><b>${pad(n)}</b>${votes[n]} phiếu</div>`).join('')}</div>
   <div class="row" style="margin-top:10px">Tự chọn <select id="grBao">${[5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 18].map(b => `<option ${b === G.bao ? 'selected' : ''}>${b}</option>`).join('')}</select> số nhiều phiếu nhất vào
     <select id="grTarget">${G.dayso.map((_, i) => `<option value="${i}" ${i === G.active ? 'selected' : ''}>Dãy ${i + 1}</option>`).join('')}</select>
     <button class="btn pri" id="grAuto">Chọn tự động</button><button class="btn" id="grAddDay">+ Thêm dãy</button></div>
   <div id="grDays" style="margin-top:8px"></div></div>
  <div class="card" style="margin-top:14px"><h2>📋 Bảng giá bao ${g.short} <small>${money(g.price)} / vé</small></h2>
   <table><tr><th>Loại</th><th>Số vé</th><th>Tổng tiền</th><th>Chia ${G.members.length} người</th></tr>
   ${[5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 18].map(b => { const t = baoTickets(b, max); return `<tr><td>Bao ${b}</td><td>${t.toLocaleString('vi-VN')}</td><td>${money(t * g.price)}</td><td>${money(Math.ceil(t * g.price / per))}</td></tr>`; }).join('')}</table></div>`;
  $('#grDays').innerHTML = G.dayso.map((d, i) => {
    const ds = d.slice().sort((a, b) => a - b), t = baoTickets(ds.length, max);
    return `<div class="ticket" style="${i === G.active ? 'background:#1b2836' : ''}"><b style="width:60px">Dãy ${i + 1}</b>${ds.map(n => `<span class="ball sm">${pad(n)}</span>`).join('')}
     <span class="muted small">${ds.length} số · ${ds.length >= 5 ? `${t.toLocaleString('vi-VN')} vé · <b style="color:var(--gold)">${money(t * g.price)}</b> · mỗi người ${money(Math.ceil(t * g.price / per))}` : 'cần ít nhất 5 số'}</span>
     <span style="margin-left:auto"><button class="btn" data-act="${i}" style="padding:2px 8px">Chọn dãy</button> <button class="btn" data-chk="${i}" style="padding:2px 8px">Dò</button> <button class="btn" data-del="${i}" style="padding:2px 8px">Xoá</button></span></div><div id="chk${i}" class="small"></div>`;
  }).join('');
  const rerender = () => { save(); renderGroup(); };
  $('#grTitle').onchange = e => { G.title = e.target.value; save(); };
  $('#grGame').onchange = e => { G.game = e.target.value; const mx = GAMES[G.game].max; G.members.forEach(m => m.nums = m.nums.filter(n => n <= mx)); G.dayso = G.dayso.map(d => d.filter(n => n <= mx)); rerender(); };
  $('#grReset').onclick = () => { if (confirm('Thay bằng dữ liệu nhóm trong file Excel (sheet 6-45)?')) { LS.set('group', null); renderGroup(); } };
  el.querySelectorAll('[data-n]').forEach(i => i.onchange = () => { G.members[+i.dataset.n].name = i.value; rerender(); });
  el.querySelectorAll('[data-v]').forEach(i => i.onchange = () => { G.members[+i.dataset.v].nums = parseNums(i.value, max); rerender(); });
  el.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { G.members.splice(+b.dataset.x, 1); rerender(); });
  $('#grAdd').onclick = () => { G.members.push({ name: 'Người ' + (G.members.length + 1), nums: [] }); rerender(); };
  el.querySelectorAll('[data-c]').forEach(c => c.onclick = () => { const n = +c.dataset.c, d = G.dayso[G.active], k = d.indexOf(n); if (k >= 0) d.splice(k, 1); else d.push(n); rerender(); });
  $('#grBao').onchange = e => { G.bao = +e.target.value; save(); };
  $('#grTarget').onchange = e => { G.active = +e.target.value; rerender(); };
  $('#grAuto').onclick = () => { const order = [...Array(max).keys()].map(i => i + 1).sort((a, b) => votes[b] - votes[a] || score[b] - score[a] || a - b); G.active = +$('#grTarget').value; G.dayso[G.active] = order.slice(0, G.bao).sort((a, b) => a - b); rerender(); };
  $('#grAddDay').onclick = () => { G.dayso.push([]); G.active = G.dayso.length - 1; rerender(); };
  el.querySelectorAll('[data-act]').forEach(b => b.onclick = () => { G.active = +b.dataset.act; rerender(); });
  el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { if (G.dayso.length <= 1) return; G.dayso.splice(+b.dataset.del, 1); G.active = 0; rerender(); });
  el.querySelectorAll('[data-chk]').forEach(b => b.onclick = () => {
    const i = +b.dataset.chk, set = new Set(G.dayso[i]);
    $('#chk' + i).innerHTML = '<div class="muted">Dò với 10 kỳ gần nhất:</div>' + DB[G.game].slice(-10).reverse().map(d => { const m = d.nums.filter(n => set.has(n)).length; return `<div class="ticket"><span class="tag">${vd(d.date)}</span>${ballsHTML(d.nums, { sm: 1, hits: set })}<b>${m}/6</b>${m >= 3 && set.size >= 6 ? ` <span class="muted">→ bao ${set.size}: ${baoPrizeText(set.size, m)}</span>` : ''}</div>`; }).join('');
  });
}

// ====================== Nguồn & cập nhật ======================
function statusBadge(m) { return !m ? '❌' : m.status === 'ok' ? '✅' : m.status === 'missing' ? '⏳' : '❌'; }
function renderData() {
  const el = $('#tab-data');
  const block = (key, label) => {
    const m = DB.meta[key] || {};
    return `<div class="card"><h2>${statusBadge(m)} ${label}</h2>
      <div class="small">${esc(m.note || '')}</div>
      <table style="margin-top:6px">${(m.sources || []).map((s, i) => `<tr><td>Nguồn ${i + 1}</td><td>${esc(s.name)}<br><span class="muted">${esc(s.url)}</span></td><td>${fmtTime(s.fetchedAt)}</td></tr>`).join('')}
      <tr><td>Đối chiếu lúc</td><td colspan="2">${fmtTime(m.verifiedAt)}${m.embedded ? ' (dữ liệu đóng gói sẵn trong app)' : ''}</td></tr></table>
      ${(m.mismatches || []).length ? `<div class="stop small" style="margin-top:6px">Các kỳ không khớp:<br>${m.mismatches.slice(0, 15).map(x => esc(x.date + ': ' + (x.problems ? x.problems.join('; ') : `${x.nguon1} ≠ ${x.nguon2}`))).join('<br>')}</div>` : ''}</div>`;
  };
  el.innerHTML = `<div class="card"><h2>🔄 Cập nhật dữ liệu</h2>
    ${MODE === 'static' ? `<div class="small">Bản web app: máy chủ GitHub tự tải và đối chiếu 2 nguồn mỗi tối (khoảng 18h45 và 19h45 giờ Việt Nam). Bạn chỉ cần mở app là có dữ liệu mới, không cần bấm gì.</div>` : MODE === 'server' ? `<div class="small muted">App tải từ 2 nguồn độc lập cho mỗi loại hình, so từng kỳ, chỉ dùng kỳ khớp hoàn toàn. Lần đầu tải miền Nam mất 1–3 phút.</div>
      <div class="row"><button class="btn pri" id="dUpd">Cập nhật tất cả</button><button class="btn" data-u="p655">Chỉ 6/55</button><button class="btn" data-u="m645">Chỉ 6/45</button><button class="btn" data-u="xsmn">Chỉ miền Nam</button></div>
      <div class="log" id="dLog">Chưa chạy.</div>`
    : `<div class="stop">Bạn đang mở file app.html trực tiếp. Trình duyệt không cho phép trang tự tải dữ liệu từ các trang xổ số. Hãy đóng trang này và mở app bằng file <b>CHAY APP.bat</b> (cần Python) để app tự tải và đối chiếu dữ liệu từ 2 nguồn. Dữ liệu Vietlott đóng gói sẵn đã được đối chiếu ngày 06/12/2026.</div>`}
  </div>
  <div class="grid g3" style="margin-top:14px">${block('p655', 'Vietlott Power 6/55')}${block('m645', 'Vietlott Mega 6/45')}${block('xsmn', 'Xổ số miền Nam')}</div>
  <div class="card" style="margin-top:14px"><h2>ℹ️ Phương pháp</h2><div class="small" style="line-height:1.7">
   • <b>Tần suất, số nóng, số lạnh/gan</b>: đếm trên N kỳ gần nhất (tối thiểu 100).<br>
   • <b>Chu kỳ</b>: khoảng cách trung bình giữa 2 lần về của mỗi số; so với số kỳ đang gan.<br>
   • <b>Monte Carlo</b>: mô phỏng 2.000 lần N kỳ quay ngẫu nhiên để xem mức "nóng/lạnh" thực tế có bất thường không.<br>
   • <b>Bayes</b>: xác suất mỗi số xuất hiện kỳ tới = (tiên nghiệm ngẫu nhiên tương đương 100 kỳ + dữ liệu thực tế). Kết quả luôn rất gần mức nền, đúng với bản chất ngẫu nhiên.<br>
   • <b>Phong thủy</b>: âm lịch (thuật toán Hồ Ngọc Đức), can chi, nạp âm ngũ hành, âm dương, quẻ Mai Hoa; số hợp/kỵ theo Hà Đồ (1-6 Thủy, 2-7 Hỏa, 3-8 Mộc, 4-9 Kim, 5-0 Thổ). Chỉ mang tính văn hóa, không có cơ sở khoa học.<br>
   • Lấy ý tưởng từ file Lottery2_655.xlsm: quay số may mắn, lịch sử 6/55, săn Jackpot nhóm và bao số.</div></div>`;
  if (MODE === 'server') {
    const start = games => fetch('api/update?games=' + games).then(poll);
    $('#dUpd').onclick = () => start('p655,m645,xsmn');
    el.querySelectorAll('[data-u]').forEach(b => b.onclick = () => start(b.dataset.u));
    poll();
  }
}
let pollTimer = null;
async function poll() {
  clearTimeout(pollTimer);
  try {
    const p = await (await fetch('api/progress', { cache: 'no-store' })).json();
    const log = $('#dLog'); if (log) { log.textContent = p.log.join('\n') || 'Chưa chạy.'; log.scrollTop = 1e9; }
    if (p.running) pollTimer = setTimeout(poll, 1500);
    else if (p.log.length && p.log.at(-1).includes('Hoàn tất') && !poll.doneShown) { poll.doneShown = true; await loadDB(); if (!$('#tab-data').classList.contains('hidden')) renderData(); }
    if (p.running) poll.doneShown = false;
  } catch (e) { /* bỏ qua */ }
}

// ====================== Điều hướng ======================
function show(t) {
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
  ['report', 'vl', 'mn', 'group', 'saved', 'data'].forEach(s => $('#tab-' + s).classList.add('hidden'));
  if (t === 'p655' || t === 'm645') { curGame = t; $('#tab-vl').classList.remove('hidden'); renderVL(); }
  else { $('#tab-' + t).classList.remove('hidden'); ({ report: renderReport, mn: renderMN, group: renderGroup, saved: renderSaved, data: renderData })[t](); }
}
document.querySelectorAll('#nav button').forEach(b => b.onclick = () => show(b.dataset.t));
(async () => {
  await loadDB(); show('report');
  if (MODE === 'server') { // máy chủ tự cập nhật khi khởi động: chờ xong thì nạp lại
    const wait = async () => { try { const p = await (await fetch('api/progress')).json(); if (p.running) return setTimeout(wait, 2000); await loadDB(); const cur = document.querySelector('#nav button.on').dataset.t; show(cur); } catch (e) { } };
    setTimeout(wait, 1500);
  }
})();

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
