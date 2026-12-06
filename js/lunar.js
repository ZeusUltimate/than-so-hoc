// Âm lịch Việt Nam (thuật toán của Hồ Ngọc Đức, múi giờ +7), Can Chi, Nạp âm, Quẻ Mai Hoa.
// Phần phong thủy chỉ mang tính văn hóa / giải trí, không có cơ sở khoa học về xổ số.
'use strict';
const Lunar = (() => {
  const PI = Math.PI, INT = Math.floor;
  function jdFromDate(dd, mm, yy) {
    const a = INT((14 - mm) / 12), y = yy + 4800 - a, m = mm + 12 * a - 3;
    let jd = dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - INT(y / 100) + INT(y / 400) - 32045;
    if (jd < 2299161) jd = dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - 32083;
    return jd;
  }
  function newMoon(k) {
    const T = k / 1236.85, T2 = T * T, T3 = T2 * T, dr = PI / 180;
    let Jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
    Jd1 += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
    const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
    const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
    const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
    let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M);
    C1 = C1 - 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr);
    C1 = C1 - 0.0004 * Math.sin(dr * 3 * Mpr);
    C1 = C1 + 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr));
    C1 = C1 - 0.0074 * Math.sin(dr * (M - Mpr)) + 0.0004 * Math.sin(dr * (2 * F + M));
    C1 = C1 - 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr));
    C1 = C1 + 0.0010 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M));
    let deltat;
    if (T < -11) deltat = 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3;
    else deltat = -0.000278 + 0.000265 * T + 0.000262 * T2;
    return Jd1 + C1 - deltat;
  }
  function sunLongitude(jdn) {
    const T = (jdn - 2451545.0) / 36525, T2 = T * T, dr = PI / 180;
    const M = 357.52910 + 35999.05030 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
    const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
    let DL = (1.914600 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
    DL += (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.000290 * Math.sin(dr * 3 * M);
    let L = (L0 + DL) * dr;
    L = L - PI * 2 * INT(L / (PI * 2));
    return L;
  }
  const getSunLongitude = (dayNumber, tz) => INT(sunLongitude(dayNumber - 0.5 - tz / 24) / PI * 6);
  const getNewMoonDay = (k, tz) => INT(newMoon(k) + 0.5 + tz / 24);
  function getLunarMonth11(yy, tz) {
    const off = jdFromDate(31, 12, yy) - 2415021;
    const k = INT(off / 29.530588853);
    let nm = getNewMoonDay(k, tz);
    if (getSunLongitude(nm, tz) >= 9) nm = getNewMoonDay(k - 1, tz);
    return nm;
  }
  function getLeapMonthOffset(a11, tz) {
    const k = INT((a11 - 2415021.076998695) / 29.530588853 + 0.5);
    let last, i = 1, arc = getSunLongitude(getNewMoonDay(k + i, tz), tz);
    do { last = arc; i++; arc = getSunLongitude(getNewMoonDay(k + i, tz), tz); } while (arc !== last && i < 14);
    return i - 1;
  }
  function solar2lunar(dd, mm, yy, tz = 7) {
    const dayNumber = jdFromDate(dd, mm, yy);
    const k = INT((dayNumber - 2415021.076998695) / 29.530588853);
    let monthStart = getNewMoonDay(k + 1, tz);
    if (monthStart > dayNumber) monthStart = getNewMoonDay(k, tz);
    let a11 = getLunarMonth11(yy, tz), b11 = a11, lunarYear;
    if (a11 >= monthStart) { lunarYear = yy; a11 = getLunarMonth11(yy - 1, tz); }
    else { lunarYear = yy + 1; b11 = getLunarMonth11(yy + 1, tz); }
    const lunarDay = dayNumber - monthStart + 1;
    const diff = INT((monthStart - a11) / 29);
    let lunarLeap = 0, lunarMonth = diff + 11;
    if (b11 - a11 > 365) {
      const leapMonthDiff = getLeapMonthOffset(a11, tz);
      if (diff >= leapMonthDiff) { lunarMonth = diff + 10; if (diff === leapMonthDiff) lunarLeap = 1; }
    }
    if (lunarMonth > 12) lunarMonth -= 12;
    if (lunarMonth >= 11 && diff < 4) lunarYear -= 1;
    return { day: lunarDay, month: lunarMonth, year: lunarYear, leap: lunarLeap, jd: dayNumber };
  }

  const CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'];
  const CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];
  const NAPAM = ['Hải Trung Kim', 'Lư Trung Hỏa', 'Đại Lâm Mộc', 'Lộ Bàng Thổ', 'Kiếm Phong Kim', 'Sơn Đầu Hỏa',
    'Giản Hạ Thủy', 'Thành Đầu Thổ', 'Bạch Lạp Kim', 'Dương Liễu Mộc', 'Tuyền Trung Thủy', 'Ốc Thượng Thổ',
    'Tích Lịch Hỏa', 'Tùng Bách Mộc', 'Trường Lưu Thủy', 'Sa Trung Kim', 'Sơn Hạ Hỏa', 'Bình Địa Mộc',
    'Bích Thượng Thổ', 'Kim Bạch Kim', 'Phú Đăng Hỏa', 'Thiên Hà Thủy', 'Đại Trạch Thổ', 'Thoa Xuyến Kim',
    'Tang Đố Mộc', 'Đại Khê Thủy', 'Sa Trung Thổ', 'Thiên Thượng Hỏa', 'Thạch Lựu Mộc', 'Đại Hải Thủy'];
  const sexa = (c, h) => { for (let k = 0; k < 60; k++) if (k % 10 === c && k % 12 === h) return k; return 0; };
  // Hà Đồ: số tận cùng -> hành
  const HANH_DIGITS = { 'Thủy': [1, 6], 'Hỏa': [2, 7], 'Mộc': [3, 8], 'Kim': [4, 9], 'Thổ': [5, 0] };
  const SINH_BOI = { 'Kim': 'Thổ', 'Thủy': 'Kim', 'Mộc': 'Thủy', 'Hỏa': 'Mộc', 'Thổ': 'Hỏa' }; // X được sinh bởi
  const BI_KHAC = { 'Kim': 'Hỏa', 'Mộc': 'Kim', 'Thổ': 'Mộc', 'Thủy': 'Thổ', 'Hỏa': 'Thủy' };   // X bị khắc bởi
  const TRIGRAM = [null,
    { n: 'Càn', img: 'Thiên', h: 'Kim' }, { n: 'Đoài', img: 'Trạch', h: 'Kim' }, { n: 'Ly', img: 'Hỏa', h: 'Hỏa' },
    { n: 'Chấn', img: 'Lôi', h: 'Mộc' }, { n: 'Tốn', img: 'Phong', h: 'Mộc' }, { n: 'Khảm', img: 'Thủy', h: 'Thủy' },
    { n: 'Cấn', img: 'Sơn', h: 'Thổ' }, { n: 'Khôn', img: 'Địa', h: 'Thổ' }];
  const HEX = { 'Thủy Lôi': 'Truân', 'Sơn Thủy': 'Mông', 'Thủy Thiên': 'Nhu', 'Thiên Thủy': 'Tụng', 'Địa Thủy': 'Sư',
    'Thủy Địa': 'Tỷ', 'Phong Thiên': 'Tiểu Súc', 'Thiên Trạch': 'Lý', 'Địa Thiên': 'Thái', 'Thiên Địa': 'Bĩ',
    'Thiên Hỏa': 'Đồng Nhân', 'Hỏa Thiên': 'Đại Hữu', 'Địa Sơn': 'Khiêm', 'Lôi Địa': 'Dự', 'Trạch Lôi': 'Tùy',
    'Sơn Phong': 'Cổ', 'Địa Trạch': 'Lâm', 'Phong Địa': 'Quan', 'Hỏa Lôi': 'Phệ Hạp', 'Sơn Hỏa': 'Bí',
    'Sơn Địa': 'Bác', 'Địa Lôi': 'Phục', 'Thiên Lôi': 'Vô Vọng', 'Sơn Thiên': 'Đại Súc', 'Sơn Lôi': 'Di',
    'Trạch Phong': 'Đại Quá', 'Trạch Sơn': 'Hàm', 'Lôi Phong': 'Hằng', 'Thiên Sơn': 'Độn', 'Lôi Thiên': 'Đại Tráng',
    'Hỏa Địa': 'Tấn', 'Địa Hỏa': 'Minh Di', 'Phong Hỏa': 'Gia Nhân', 'Hỏa Trạch': 'Khuê', 'Thủy Sơn': 'Kiển',
    'Lôi Thủy': 'Giải', 'Sơn Trạch': 'Tổn', 'Phong Lôi': 'Ích', 'Trạch Thiên': 'Quải', 'Thiên Phong': 'Cấu',
    'Trạch Địa': 'Tụy', 'Địa Phong': 'Thăng', 'Trạch Thủy': 'Khốn', 'Thủy Phong': 'Tỉnh', 'Trạch Hỏa': 'Cách',
    'Hỏa Phong': 'Đỉnh', 'Phong Sơn': 'Tiệm', 'Lôi Trạch': 'Quy Muội', 'Lôi Hỏa': 'Phong', 'Hỏa Sơn': 'Lữ',
    'Phong Thủy': 'Hoán', 'Thủy Trạch': 'Tiết', 'Phong Trạch': 'Trung Phu', 'Lôi Sơn': 'Tiểu Quá',
    'Thủy Hỏa': 'Ký Tế', 'Hỏa Thủy': 'Vị Tế' };

  function info(date = new Date()) {
    const dd = date.getDate(), mm = date.getMonth() + 1, yy = date.getFullYear(), hr = date.getHours();
    const L = solar2lunar(dd, mm, yy, 7);
    const dCan = (L.jd + 9) % 10, dChi = (L.jd + 1) % 12;
    const yCan = (L.year + 6) % 10, yChi = (L.year + 8) % 12;
    const mCan = (L.year * 12 + L.month + 3) % 10, mChi = (L.month + 1) % 12;
    const hChi = Math.floor((hr + 1) / 2) % 12;
    const napam = NAPAM[Math.floor(sexa(dCan, dChi) / 2)];
    const hanh = napam.split(' ').pop();
    const amduong = dCan % 2 === 0 ? 'Dương' : 'Âm';
    // Quẻ Mai Hoa Dịch Số theo năm-tháng-ngày-giờ âm lịch
    const s1 = (yChi + 1) + L.month + L.day, s2 = s1 + (hChi + 1);
    const up = s1 % 8 || 8, lo = s2 % 8 || 8, hao = s2 % 6 || 6;
    const U = TRIGRAM[up], D = TRIGRAM[lo];
    const que = up === lo ? `Thuần ${U.n}` : `${U.img} ${D.img} ${HEX[U.img + ' ' + D.img]}`;
    const hopHanh = [hanh, SINH_BOI[hanh]], tranhHanh = BI_KHAC[hanh];
    const hopDigits = hopHanh.flatMap(h => HANH_DIGITS[h]), tranhDigits = HANH_DIGITS[tranhHanh];
    return {
      solar: `${String(dd).padStart(2, '0')}/${String(mm).padStart(2, '0')}/${yy}`,
      lunar: `${L.day}/${L.month}${L.leap ? ' (nhuận)' : ''} năm ${CAN[yCan]} ${CHI[yChi]}`,
      L, canChiNgay: `${CAN[dCan]} ${CHI[dChi]}`, canChiThang: `${CAN[mCan]} ${CHI[mChi]}`, canChiNam: `${CAN[yCan]} ${CHI[yChi]}`,
      gio: `${CHI[hChi]}`, napam, hanh, amduong, que, queTren: U, queDuoi: D, haoDong: hao,
      hopHanh, tranhHanh, hopDigits, tranhDigits,
      hanhOf: n => Object.keys(HANH_DIGITS).find(h => HANH_DIGITS[h].includes(n % 10)),
    };
  }
  return { info, solar2lunar, HEX_COUNT: Object.keys(HEX).length };
})();
if (typeof module !== 'undefined') module.exports = Lunar;
