/*
 * Tablet PLTS Card — kartu dashboard Home Assistant untuk tablet keluarga (1280x800 landscape).
 * Menampilkan: status listrik (bahasa awam), aliran daya matahari/baterai/inverter/rumah,
 * pemakaian rumah, 2 pack baterai, energi hari ini, saran, dan tombol kontrol alat.
 *
 * Pasang: salin ke /config/www/tablet-plts-card.js, tambahkan resource
 *   /local/tablet-plts-card.js (JavaScript module), lalu kartu:  type: custom:tablet-plts-card
 * Semua entity bisa diganti lewat opsi `entities:` dan `kontrol:` di YAML kartu (lihat README).
 * Lisensi: MIT.
 */
// Entity bawaan (CONTOH). Ganti lewat YAML kartu -> entities: { soc: sensor.xxx, ... }
const DEFAULT_E = {
  bat: 'sensor.plts_daya_baterai',          // W, + = mengisi, - = dipakai
  rumah: 'sensor.plts_daya_rumah',          // W, beban rumah dari output inverter
  rumahCloud: '',                            // cadangan (opsional)
  soc: 'sensor.plts_soc_rata_rata',          // % rata-rata semua pack
  soc1: 'sensor.baterai1_soc', soc2: 'sensor.baterai2_soc',
  max1: 'sensor.baterai1_sel_max_v', min1: 'sensor.baterai1_sel_min_v', d1: 'sensor.baterai1_sel_delta_mv', t1: 'sensor.baterai1_suhu_max',
  max2: 'sensor.baterai2_sel_max_v', min2: 'sensor.baterai2_sel_min_v', d2: 'sensor.baterai2_sel_delta_mv', t2: 'sensor.baterai2_suhu_max',
  invV: 'sensor.inverter_tegangan_output', invVCloud: '', invT: 'sensor.inverter_suhu', invTLast: '',
  mcbPlts: 'switch.mcb_plts', mcbPltsCloud: '', plnW: 'sensor.mcb_pln_daya',
  pvHari: 'sensor.pv_energi_hari_ini', rumahHari: 'sensor.rumah_energi_hari_ini',
  casHari: 'sensor.baterai_cas_hari_ini', buangHari: 'sensor.baterai_buang_hari_ini',
  sisa: 'sensor.perkiraan_waktu_baterai',   // teks berisi "±N j" (opsional)
  cuaca: 'weather.cuaca_bmkg', cuacaMet: 'weather.forecast_home', sun: 'sun.sun',
  cfg: '',                                   // opsional: input_select konfigurasi
  pompa: '', timer: '',                      // opsional: switch pompa + timer
  statusRumah: 'sensor.status_plts_untuk_rumah', // opsional, dari packages/status_plts_rumah.yaml
};
const DEFAULT_KONTROL = [
  { id: 'switch.kipas_ruang_tamu', nama: 'Kipas R. Tamu', ikon: 'fan' },
  { id: 'light.lampu_ruang_tamu', nama: 'Lampu R. Tamu', ikon: 'bulb' },
];
let E = { ...DEFAULT_E }, KONTROL = DEFAULT_KONTROL, OPS = { rugiTetap: 35, rugiPersen: 1.5, mpptPersen: 0, bebanMaks: 3000 };
const MERAH = { w: 'var(--red)', bg: '#3a1c19', bd: '#7a3a32' }, KUNING = { w: 'var(--amb)', bg: '#33290f', bd: '#6e5a1e' }, HIJAU = { w: 'var(--grn)', bg: '#163223', bd: '#2e6a4a' };
const STATUS_RUMAH = {
  plts_mati: { ...MERAH, ik: 'plug', j: 'PLTS mati — pindahkan COS ke PLN', k: 'Baterai habis. Tunggu sampai ada tulisan "PLTS siap".' },
  hampir_habis: { ...KUNING, ik: 'warn', j: 'Baterai hampir habis — siap-siap pindah COS ke PLN', k: 'Kurangi alat besar. Kalau ada pengumuman "PLTS mati", pindahkan COS ke PLN.' },
  siap_siang: { ...KUNING, ik: 'sun', j: 'PLTS siap — siang boleh pindah COS ke PLTS', k: 'Sore nanti dicek lagi apakah cukup untuk malam.' },
  aman_malam: { ...HIJAU, ik: 'shield', j: 'Baterai cukup — aman pakai PLTS untuk malam', k: 'Boleh pakai PLTS sampai besok pagi.' },
  tetap_pln: { ...KUNING, ik: 'plug', j: 'Baterai belum cukup — malam ini tetap di PLN', k: 'Besok siang dicek lagi kalau matahari sudah mengisi.' },
};

const IK = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  bat: '<rect x="6" y="4" width="12" height="18" rx="2"/><path d="M10 2h4"/><path d="M13 9l-3 4h4l-3 4"/>',
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  inv: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 10h3M7 14c1.5-2 3 2 4.5 0s3-2 4.5 0"/><path d="M15 8v4M13 10h4"/>',
  fan: '<circle cx="12" cy="12" r="2"/><path d="M12 10c0-4 1-7 4-7s2 5-2 7M14 12c4 0 7 1 7 4s-5 2-7-2M12 14c0 4-1 7-4 7s-2-5 2-7M10 12c-4 0-7-1-7-4s5-2 7 2"/>',
  bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  cup: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M6 9h12"/><path d="M11 12h2v3h-2z"/><path d="M9 18h6"/>',
  drop: '<path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z"/>',
  cloud: '<path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18z"/>',
  rain: '<path d="M7 15h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 6.5 4.3 4.3 0 0 0 7 15z"/><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  warn: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
  plug: '<path d="M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0z"/><path d="M12 18v4"/>',
};
const ic = (n, s = 24, w = 2) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${IK[n]}</svg>`;
const CUACA = { sunny: ['Cerah', 'sun'], 'clear-night': ['Cerah', 'moon'], partlycloudy: ['Berawan sebagian', 'cloud'], cloudy: ['Berawan', 'cloud'], rainy: ['Hujan', 'rain'], pouring: ['Hujan lebat', 'rain'], 'lightning-rainy': ['Hujan petir', 'rain'], lightning: ['Petir', 'rain'], fog: ['Berkabut', 'cloud'], windy: ['Berangin', 'cloud'], 'windy-variant': ['Berangin', 'cloud'] };

const fmt = (v, d = 1) => Number(v).toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
const watt = w => (Math.abs(w) >= 1000 ? fmt(w / 1000, 1) + ' kW' : Math.round(w) + ' W');

class TabletPltsCard extends HTMLElement {
  setConfig(c) { this._c = c || {}; E = { ...DEFAULT_E, ...(c.entities || {}) }; KONTROL = c.kontrol || DEFAULT_KONTROL; OPS = { ...OPS, ...(c.opsi || {}) }; }
  getCardSize() { return 12; }
  connectedCallback() {
    this._tick = setInterval(() => this._render(), 1000);
    this._resize = () => this._fit(); window.addEventListener('resize', this._resize);
  }
  disconnectedCallback() { clearInterval(this._tick); window.removeEventListener('resize', this._resize); }
  set hass(h) { this._h = h; if (!this._last || Date.now() - this._last > 900) this._render(); }

  _s(id) { if (!id) return undefined; const s = this._h && this._h.states[id]; return s ? s.state : undefined; }
  _n(id) { const v = parseFloat(this._s(id)); return isNaN(v) ? null : v; }
  _n2(a, b) { const v = this._n(a); return v !== null ? v : this._n(b); }
  _s2(a, b) { return this._ada(a) ? this._s(a) : this._s(b); }
  _ada(id) { const v = this._s(id); return v !== undefined && v !== 'unavailable' && v !== 'unknown'; }
  _call(dom, svc, id) { this._h.callService(dom, svc, { entity_id: id }); }

  _fit() {
    const w = this.shadowRoot && this.shadowRoot.querySelector('.scr'); if (!w) return;
    const k = Math.min(window.innerWidth / 1280, (window.innerHeight) / 800);
    w.style.transform = `scale(${k})`;
    w.style.marginLeft = Math.max((window.innerWidth - 1280 * k) / 2, 0) + 'px';
    this.style.height = window.innerHeight + 'px';
  }

  _render() {
    if (!this._h) return;
    this._last = Date.now();
    if (!this.shadowRoot) {
      this.attachShadow({ mode: 'open' });
      this.shadowRoot.addEventListener('click', e => this._klik(e));
    }
    const ok = `<span class="ok">${ic('check', 14, 3)}</span>`;
    const wr = `<span class="wr">${ic('warn', 14, 2.4)}</span>`;
    const tanda = b => (b ? ok : wr);
    const now = new Date();
    const jam = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    const tgl = now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });

    // --- angka utama ---
    const siang = this._s(E.sun) === 'above_horizon';
    const bat = this._n(E.bat) || 0;            // + = baterai diisi, - = baterai dipakai (BMS, sesaat)
    const rumah = this._n2(E.rumah, E.rumahCloud) || 0;
    // Daya matahari dihitung dari neraca sesaat: PV = rumah + rugi inverter + daya ke baterai.
    // Rugi inverter = rugiTetap W + rugiPersen % beban (atur di `opsi:`), rugi MPPT opsional.
    let rugi = rumah > 0 ? OPS.rugiTetap + OPS.rugiPersen / 100 * rumah : 0;
    let pv = rumah + rugi + bat;
    if (OPS.mpptPersen > 0 && pv > 0) { const p2 = pv / (1 - OPS.mpptPersen / 100); rugi += p2 - pv; pv = p2; }
    if (!siang || pv < 20) pv = 0;
    const soc = this._n(E.soc);
    const DIAM = 25;                              // |daya baterai| di bawah ini dianggap diam
    const cas = bat > DIAM ? bat : 0, buang = bat < -DIAM ? -bat : 0;
    const pvKeInv = Math.max(pv - cas, 0);
    // "Pakai PLN": MCB PLTS mati/hilang, ATAU rumah tidak lewat PLTS (<20 W) sementara MCB PLN
    // membaca beban yang masih segar (<15 mnt; MCB PLN cloud lama sering beku di nilai terakhir).
    const plnSt = this._h.states[E.plnW];
    const plnSegar = plnSt && (Date.now() - new Date(plnSt.last_updated)) < 15 * 60000;
    const mcbPltsSt = this._s2(E.mcbPlts, E.mcbPltsCloud);
    const pln = mcbPltsSt === 'off' || mcbPltsSt === undefined || mcbPltsSt === 'unavailable'
      || (rumah < 20 && plnSegar && (this._n(E.plnW) || 0) > 20);

    // --- status ---
    let st;
    if (pln) st = { w: 'var(--red)', bg: '#3a1c19', bd: '#7a3a32', ik: 'plug', j: 'Pakai PLN — listrik tenaga surya sedang istirahat', k: 'Hemat pemakaian sampai baterai terisi lagi' };
    else if (soc !== null && soc < 30) st = { w: 'var(--amb)', bg: '#33290f', bd: '#6e5a1e', ik: 'warn', j: 'Baterai menipis — hemat listrik', k: 'Tunda setrika, mesin cuci, dan pompa dulu' };
    else st = { w: 'var(--grn)', bg: '#163223', bd: '#2e6a4a', ik: 'shield', j: pv > 50 && buang > 0 ? 'Aman — listrik dari matahari &amp; baterai' : pv > 50 ? 'Aman — listrik dari matahari' : 'Aman — listrik dari baterai', k: 'Semua alat boleh dipakai seperti biasa' };
    if (STATUS_RUMAH[this._s(E.statusRumah)]) st = STATUS_RUMAH[this._s(E.statusRumah)];

    // --- cuaca ---
    // Cuaca dari BMKG; kalau tidak tersedia, pakai cuaca cadangan (met.no)
    const cId = this._ada(E.cuaca) ? E.cuaca : E.cuacaMet;
    const cw = CUACA[this._s(cId)] || ['', 'cloud'];
    const suhuLuar = this._h.states[cId] ? this._h.states[cId].attributes.temperature : null;

    // --- inverter ---
    const iv = this._n2(E.invV, E.invVCloud), it = this._n(E.invT);
    const ivTxt = iv === null ? '—' : `<b>${Math.round(iv)} V</b> ${tanda(iv >= 210 && iv <= 245)}`;
    let itTxt = it === null ? '—' : `<b>${fmt(it, 0)} °C</b> ${tanda(it < 60)}`;
    if (it === null) {
      // sensor suhu putus -> tampilkan nilai terakhir (entity invTLast, atribut `diperbarui`, maks 6 jam)
      const last = this._h.states[E.invTLast], lv = this._n(E.invTLast);
      const umur = last && last.attributes.diperbarui ? (now - new Date(last.attributes.diperbarui)) / 60000 : null;
      if (lv !== null && umur !== null && umur < 360) {
        const u = umur < 60 ? `${Math.round(umur)} mnt lalu` : `${Math.floor(umur / 60)} jam lalu`;
        itTxt = `<span style="color:var(--dim);font-size:12px;margin-right:4px">${u}</span><b style="color:var(--mut)">${fmt(lv, 0)} °C</b>`;
      }
    }

    // --- gauge ---
    const maxW = OPS.bebanMaks, f = Math.min(rumah / maxW, 1), a = Math.PI * (1 - f);
    const nx = 120 + 62 * Math.cos(a), ny = 120 - 62 * Math.sin(a);
    const kat = rumah < 800 ? ['Ringan', 'var(--grn)'] : rumah < 2000 ? ['Sedang', 'var(--amb)'] : ['Berat', 'var(--red)'];

    // --- baterai ---
    const sisaTxt = (() => {
      const m = (this._s(E.sisa) || '').match(/±\s*([\d.,]+)\s*j/);
      if (bat > DIAM) return 'Sedang diisi';
      if (bat < -DIAM) return m ? `Sedang dipakai · cukup ±${m[1]} jam lagi` : 'Sedang dipakai';
      return 'Diam';
    })();
    const bRow = n => {
      const p = this._n(E['soc' + n]), hi = this._n(E['max' + n]), lo = this._n(E['min' + n]), d = this._n(E['d' + n]), t = this._n(E['t' + n]);
      const pp = p === null ? 0 : Math.round(p);
      const warnaIsi = pp < 30 ? 'linear-gradient(#f0c75a,#c9962a)' : 'linear-gradient(#5fd39a,#2f9e68)';
      return `<div class="brow">
        <div class="bicon"><div style="height:${pp}%;background:${warnaIsi}"></div></div>
        <div class="bpct"><b>${p === null ? '—' : pp}<small>%</small></b><span>Baterai ${n}</span></div>
        <div class="binfo">
          <span>Sel tertinggi / terendah</span><b>${hi === null ? '—' : fmt(hi, 3) + ' / ' + fmt(lo, 3) + ' V'}</b>
          <span>Keseimbangan sel</span><b>${d === null ? '—' : (d <= 30 ? 'Seimbang ' + ok : 'Perlu dicek ' + wr)}</b>
          <span>Suhu</span><b>${t === null ? '—' : fmt(t, 0) + ' °C ' + tanda(t < 40)}</b>
        </div></div>`;
    };

    // --- saran ---
    let sr;
    if (pln) sr = ['Kurangi alat besar dulu', 'Listrik sementara dari PLN'];
    else if (soc !== null && soc < 30) sr = ['Tunda alat besar', 'Baterai tinggal sedikit, tunggu matahari'];
    else if (siang && soc !== null && soc >= 85 && pv > 800) sr = ['Waktu bagus untuk mesin cuci &amp; pompa', 'Baterai hampir penuh, matahari terik'];
    else if (siang && pv > 300) sr = ['Pakai seperti biasa', 'Matahari sedang mengisi baterai'];
    else if (!siang) sr = ['Malam: pakai seperlunya', 'Alat besar sebaiknya siang hari'];
    else sr = ['Pakai seperti biasa', 'Matahari belum terik, baterai cukup'];

    // --- kontrol ---
    const btn = k => {
      const s = this._s(k.id);
      if (s === undefined || s === 'unavailable') return `<button class="ctl off" disabled><span class="ci">${ic(k.ikon, 20)}</span><span class="ct"><b>${k.nama}</b><span>Tidak terhubung</span></span></button>`;
      const on = s === 'on';
      let ket = on ? 'Nyala' : 'Mati';
      if (on && k.daya && this._n(k.daya) !== null) ket += ` · ${Math.round(this._n(k.daya))} W`;
      return `<button class="ctl ${on ? 'on' : ''}" data-tog="${k.id}"><span class="ci">${ic(k.ikon, 20)}</span><span class="ct"><b>${k.nama}</b><span>${ket}</span></span></button>`;
    };
    const ps = this._s(E.pompa);
    let pompa;
    if (!E.pompa) {
      pompa = '';
    } else if (ps === undefined || ps === 'unavailable') {
      pompa = `<button class="ctl off" style="flex:1" disabled><span class="ci">${ic('drop', 20)}</span><span class="ct"><b>Pompa Air</b><span>Tidak terhubung</span></span></button>`;
    } else if (ps === 'on') {
      const tm = this._h.states[E.timer];
      let sisa = '';
      if (tm && tm.state === 'active' && tm.attributes.finishes_at) {
        const ms = Math.max(new Date(tm.attributes.finishes_at) - now, 0);
        sisa = ` · sisa ${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
      }
      pompa = `<button class="ctl pump" style="flex:1" data-off="${E.pompa}"><span class="ci">${ic('drop', 20)}</span><span class="ct"><b>Pompa Air</b><span>Nyala${sisa}</span></span></button>
        <button class="stop" data-off="${E.pompa}">Matikan<br>sekarang</button>`;
    } else {
      pompa = `<button class="ctl" style="flex:1" data-on="${E.pompa}"><span class="ci">${ic('drop', 20)}</span><span class="ct"><b>Pompa Air</b><span>Mati · tekan = nyala 10 menit</span></span></button>`;
    }

    const aktif = (w, c) => (w > 5 ? `<path d="${c.d}" stroke="${c.w}55" stroke-width="5" fill="none"/><path class="flow" d="${c.d}" stroke="${c.w}"/>` : `<path d="${c.d}" stroke="#2a3038" stroke-width="5" fill="none"/>`);
    const tagC = (w, warna) => (w > 5 ? `color:${warna}` : 'color:var(--dim)');

    const html = `<style>${CSS}</style>
<div class="scr">
<div class="top">
  <div><span class="jam">${jam}</span><span class="tgl">${tgl}</span></div>
  <div class="cw">${ic(cw[1], 30)}${cw[0]}${suhuLuar != null ? ' · ' + Math.round(suhuLuar) + '°C' : ''}${cId === E.cuaca ? '<small style="opacity:.6;margin-left:6px">BMKG</small>' : ''}</div>
</div>
<div class="card status" style="background:linear-gradient(90deg,${st.bg},#161a20 70%);border-color:${st.bd}">
  <div class="sic" style="background:${st.w};box-shadow:0 0 0 6px color-mix(in srgb, ${st.w} 20%, transparent)">${ic(st.ik, 26, 2.4)}</div>
  <div class="stx"><span>${st.j}</span><small>${st.k}</small></div>
  <div class="leg"><span><i style="background:var(--grn)"></i>Aman</span><span><i style="background:var(--amb)"></i>Baterai menipis</span><span><i style="background:var(--red)"></i>Pakai PLN</span></div>
</div>
<div class="mid">
  <div class="card flowc">
    <p class="lbl">Aliran listrik sekarang</p>
    <svg width="100%" height="100%" viewBox="0 0 709 420" style="position:absolute;inset:0">
      ${aktif(cas, { d: 'M100 160 L100 262', w: '#f5b544' })}
      ${aktif(pvKeInv, { d: 'M158 100 C240 100,250 190,290 196', w: '#f5b544' })}
      ${aktif(buang, { d: 'M158 320 C240 320,250 230,290 224', w: '#45c486' })}
      ${aktif(rumah, { d: 'M420 210 L510 210', w: '#7fb2f0' })}
    </svg>
    <div class="node" style="left:42px;top:42px;width:118px;height:118px;border-color:${pv > 5 ? 'var(--sun)' : '#3a4048'};${pv > 5 ? 'box-shadow:0 0 28px #f5b54433' : ''}"><span style="color:${pv > 5 ? 'var(--sun)' : 'var(--dim)'}">${ic(siang ? 'sun' : 'moon', 30)}</span><b>${watt(pv)}</b><span>Matahari</span></div>
    <div class="node" style="left:42px;top:262px;width:118px;height:118px;border-color:var(--grn)"><span style="color:var(--grn)">${ic('bat', 28)}</span><b>${soc === null ? '—' : Math.round(soc) + '%'}</b><span>Baterai</span></div>
    <div class="node" style="left:290px;top:150px;width:130px;height:120px;border-radius:22px;border-color:#5d6772"><span style="color:#c9d3de">${ic('inv', 30)}</span><b style="font-size:18px">Inverter</b><span>pengubah listrik</span></div>
    <div class="ivbox"><div class="row"><span>Tegangan</span><span>${ivTxt}</span></div><div class="row"><span>Suhu</span><span>${itTxt}</span></div><div class="row"><span>Dipakai sendiri</span><span><b>±${Math.round(rugi)} W</b></span></div></div>
    <div class="node" style="left:510px;top:140px;width:140px;height:140px;border-color:var(--home)"><span style="color:var(--home)">${ic('home', 32)}</span><b style="font-size:26px">${watt(rumah)}</b><span>Rumah</span></div>
    <span class="tag" style="left:112px;top:194px;${tagC(cas, 'var(--sun)')}">${watt(cas)} mengisi</span>
    <span class="tag" style="left:188px;top:94px;${tagC(pvKeInv, 'var(--sun)')}">${watt(pvKeInv)}</span>
    <span class="tag" style="left:188px;top:302px;${tagC(buang, 'var(--grn)')}">${watt(buang)}</span>
    <span class="hint">Titik bergerak = arah listrik · ${ok} normal · ${wr} perlu dicek</span>
  </div>
  <div class="rcol">
    <div class="card gauge">
      <p class="lbl">Pemakaian rumah</p>
      <svg width="196" height="104" viewBox="0 0 240 128">
        <path d="M20 120 A100 100 0 0 1 70 33" fill="none" stroke="#45c486" stroke-width="18" stroke-linecap="round"/>
        <path d="M80 28 A100 100 0 0 1 160 28" fill="none" stroke="#e9b23a" stroke-width="18"/>
        <path d="M170 33 A100 100 0 0 1 220 120" fill="none" stroke="#e5604f" stroke-width="18" stroke-linecap="round"/>
        <line x1="120" y1="120" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="#eef1f4" stroke-width="5" stroke-linecap="round"/><circle cx="120" cy="120" r="9" fill="#eef1f4"/>
      </svg>
      <div class="gv"><span style="color:${kat[1]}">${kat[0]}</span><small>${watt(rumah)}</small></div>
    </div>
    <div class="card batc">
      <div class="bh"><p class="lbl">Baterai</p><span>${sisaTxt}</span></div>
      ${bRow(1)}${bRow(2)}
    </div>
  </div>
</div>
<div class="bot">
  <div class="card saran"><p class="lbl" style="color:#e3c47a">Saran</p><b>${sr[0]}</b><span>${sr[1]}</span></div>
  <div class="card hari"><p class="lbl">Hari ini</p>
    <div class="row"><span><i style="background:var(--sun)"></i>Dari matahari</span><b>${fmt(this._n(E.pvHari) || 0)} kWh</b></div>
    <div class="row"><span><i style="background:var(--home)"></i>Dipakai rumah</span><b>${fmt(this._n(E.rumahHari) || 0)} kWh</b></div>
    <div class="row"><span><i style="background:var(--grn)"></i>Baterai isi / pakai</span><b>${fmt(this._n(E.casHari) || 0)} / ${fmt(this._n(E.buangHari) || 0)}</b></div>
  </div>
  <div class="card ktl"><p class="lbl">Kontrol</p>
    <div class="grid">${KONTROL.map(btn).join('')}<div class="pw">${pompa}</div></div>
  </div>
</div>
</div>`;
    if (html !== this._prev) { this._prev = html; this.shadowRoot.innerHTML = html; this._fit(); }
  }

  _klik(e) {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.tog) { const d = b.dataset.tog.split('.')[0]; this._call(d === 'light' ? 'light' : 'homeassistant', 'toggle', b.dataset.tog); }
    else if (b.dataset.on) this._call('switch', 'turn_on', b.dataset.on);
    else if (b.dataset.off) this._call('switch', 'turn_off', b.dataset.off);
    b.style.opacity = '.6';
  }
}

const CSS = `
:host{display:block;overflow:hidden;background:#0d1014}
.scr{--card:#161a20;--line:#252b33;--tx:#eef1f4;--mut:#98a2ad;--dim:#66707b;--sun:#f5b544;--grn:#45c486;--home:#7fb2f0;--amb:#e9b23a;--red:#e5604f;
 width:1280px;height:800px;box-sizing:border-box;padding:22px 24px;background:radial-gradient(1200px 500px at 20% -10%,#1a2230 0%,#0d1014 60%);color:var(--tx);
 font-family:Inter,Roboto,system-ui,sans-serif;display:flex;flex-direction:column;gap:14px;transform-origin:0 0;-webkit-user-select:none;user-select:none}
.card{background:var(--card);border:1px solid var(--line);border-radius:18px;box-sizing:border-box;position:relative}
.lbl{font-size:13px;letter-spacing:.09em;text-transform:uppercase;color:var(--mut);margin:0;font-weight:600}
.top{display:flex;justify-content:space-between;align-items:center;height:48px}
.jam{font-size:42px;font-weight:700;letter-spacing:-.02em;margin-right:16px}.tgl{font-size:18px;color:var(--mut)}
.cw{display:flex;align-items:center;gap:10px;font-size:18px;color:var(--mut)}
.status{height:76px;padding:0 22px;display:flex;align-items:center;gap:16px}
.sic{width:46px;height:46px;border-radius:50%;color:#0d1014;display:flex;align-items:center;justify-content:center;flex-shrink:0}
.stx{display:flex;flex-direction:column}.stx span{font-size:27px;font-weight:700}.stx small{font-size:14px;color:var(--mut)}
.leg{margin-left:auto;display:flex;gap:16px;font-size:13px;color:var(--mut)}
i{width:12px;height:12px;border-radius:3px;display:inline-block;margin-right:8px;vertical-align:-1px}
.mid{display:grid;grid-template-columns:7fr 5fr;gap:14px;height:420px}
.flowc{padding:18px 20px}
.node{position:absolute;border-radius:50%;background:#10141a;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;text-align:center;border:4px solid}
.node b{font-size:22px}.node>span:last-child{font-size:13px;color:var(--mut)}
.tag{position:absolute;background:#0d1014;border:1px solid var(--line);border-radius:999px;padding:4px 12px;font-size:15px;font-weight:700}
.flow{fill:none;stroke-width:5;stroke-linecap:round;stroke-dasharray:2 12;animation:mv 1s linear infinite}
@keyframes mv{to{stroke-dashoffset:-14}}
.ivbox{position:absolute;left:266px;top:282px;width:178px;display:flex;flex-direction:column;gap:4px;background:#10141a;border:1px solid var(--line);border-radius:12px;padding:8px 12px}
.row{display:flex;justify-content:space-between;align-items:center;font-size:16px}
.ivbox .row{font-size:14px}.ivbox .row>span:first-child{color:var(--mut)}
.hint{position:absolute;right:20px;bottom:14px;font-size:13px;color:var(--dim)}
.ok{color:var(--grn);display:inline-flex;vertical-align:-2px}.wr{color:var(--amb);display:inline-flex;vertical-align:-2px}
.rcol{display:flex;flex-direction:column;gap:14px}
.gauge{height:176px;padding:12px 20px;display:flex;flex-direction:column;align-items:center}.gauge .lbl{align-self:flex-start}
.gv{display:flex;gap:10px;align-items:baseline;margin-top:-2px}.gv span{font-size:22px;font-weight:700}.gv small{font-size:17px;color:var(--mut)}
.batc{flex:1;padding:12px 20px;display:flex;flex-direction:column;gap:10px}
.bh{display:flex;justify-content:space-between;align-items:baseline}.bh span{font-size:14px;color:#9fd9b9}
.brow{display:flex;align-items:center;gap:14px}
.bicon{width:34px;height:60px;border:3px solid #4a525c;border-radius:7px;padding:3px;box-sizing:border-box;display:flex;align-items:flex-end;flex-shrink:0;position:relative}
.bicon:before{content:"";position:absolute;top:-7px;left:9px;width:10px;height:4px;background:#4a525c;border-radius:2px 2px 0 0}
.bicon div{width:100%;border-radius:3px}
.bpct{display:flex;flex-direction:column;width:90px}.bpct b{font-size:30px;line-height:1}.bpct small{font-size:16px;color:var(--mut);margin-left:2px}.bpct span{font-size:13px;color:var(--mut);margin-top:4px}
.binfo{flex:1;display:grid;grid-template-columns:auto 1fr;column-gap:10px;row-gap:3px;font-size:13px;border-left:1px solid var(--line);padding-left:12px}
.binfo>span{color:var(--dim)}.binfo>b{text-align:right;font-weight:600}
.bot{display:grid;grid-template-columns:1fr 1.15fr 1.75fr;gap:14px;flex:1}
.saran{padding:14px 18px;display:flex;flex-direction:column;gap:6px;background:linear-gradient(160deg,#2a2412,#161a20 60%);border-color:#5a4a1c}
.saran b{font-size:19px}.saran span{font-size:14px;color:var(--mut)}
.hari{padding:14px 18px;display:flex;flex-direction:column;gap:7px}.hari b{font-size:17px}
.ktl{padding:12px 14px;display:flex;flex-direction:column;gap:8px}
.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.pw{grid-column:span 2;display:flex;gap:8px}
button{font-family:inherit;color:inherit}
.ctl{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:8px;padding:8px 10px;min-height:52px;border-radius:14px;background:#1c2128;border:1px solid var(--line);cursor:pointer}
.ctl .ci{width:30px;height:30px;border-radius:10px;display:flex;align-items:center;justify-content:center;background:#262c34;color:var(--dim);flex-shrink:0}
.ctl .ct{display:flex;flex-direction:column;line-height:1.2;min-width:0}.ctl .ct b{font-size:13.5px;white-space:nowrap}.ctl .ct span{font-size:12px;color:var(--dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ctl.on{background:#1b2a22;border-color:#2e6a4a}.ctl.on .ci{background:#2f7a53;color:#e8fff2}.ctl.on .ct span{color:#7fd8a8}
.ctl.pump{background:#152636;border-color:#2b5f86}.ctl.pump .ci{background:#2b78b0;color:#fff}.ctl.pump .ct span{color:#8fcaf2}
.ctl.off{opacity:.45;cursor:default}
.stop{all:unset;box-sizing:border-box;padding:0 14px;min-height:52px;border-radius:14px;background:#3a1f1c;border:1px solid #7a3a32;color:#ffb3a8;font-size:13px;font-weight:700;display:flex;align-items:center;text-align:center;line-height:1.2;cursor:pointer}
`;

customElements.define('tablet-plts-card', TabletPltsCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: 'tablet-plts-card', name: 'Tablet PLTS Card', description: 'Dashboard keluarga untuk PLTS off-grid' });
