/* Research App page: renders static JSON exported from the app (stats only). No dependencies. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var el = function (t, c, h) { var e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); };
  var fmt = function (x, d) { return x == null ? '–' : Number(x).toLocaleString('en-IN', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); };
  var pct = function (x, d) { return x == null ? '–' : (x > 0 ? '+' : x < 0 ? '−' : '') + fmt(Math.abs(x), d == null ? 1 : d) + '%'; };
  var cls = function (x) { return x > 0 ? 'pos' : x < 0 ? 'neg' : ''; };
  var COL = { eq: '#5cc8f5', bench: '#737d8c', dd: '#f87171', grid: 'rgba(255,255,255,.07)', txt: '#a3acba' };

  /* ---------- SVG line chart with hover ---------- */
  function lineChart(opts) {
    var W = 1000, H = opts.h || 300, L = 62, R = 14, T = 10, B = 26;
    var x = opts.x, ys = opts.series, log = opts.log, n = x.length;
    var all = []; ys.forEach(function (s) { s.v.forEach(function (v) { if (v != null && (!log || v > 0)) all.push(v); }); });
    var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all);
    if (opts.zero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
    var f = log ? Math.log : function (v) { return v; };
    var a = f(lo), b = f(hi); if (a === b) { a -= 1; b += 1; } var pad = (b - a) * .05; a -= pad; b += pad;
    var sx = function (i) { return L + (W - L - R) * i / (n - 1); };
    var sy = function (v) { return T + (H - T - B) * (1 - (f(v) - a) / (b - a)); };
    var svg = ['<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opts.label) + '">'];
    var ticks = 5;
    for (var i = 0; i <= ticks; i++) {
      var tv = a + (b - a) * i / ticks, val = log ? Math.exp(tv) : tv, yy = T + (H - T - B) * (1 - i / ticks);
      svg.push('<line x1="' + L + '" x2="' + (W - R) + '" y1="' + yy + '" y2="' + yy + '" stroke="' + COL.grid + '"/>');
      svg.push('<text x="' + (L - 8) + '" y="' + (yy + 4) + '" text-anchor="end" font-size="11" fill="' + COL.txt + '">' + opts.yfmt(val) + '</text>');
    }
    var y0 = +x[0].slice(0, 4), y1 = +x[n - 1].slice(0, 4);
    for (var yr = y0 + 1; yr <= y1; yr++) {
      var idx = x.findIndex(function (d) { return +d.slice(0, 4) >= yr; });
      if (idx > 0 && (yr - y0) % (y1 - y0 > 7 ? 2 : 1) === 0) svg.push('<text x="' + sx(idx) + '" y="' + (H - 7) + '" text-anchor="middle" font-size="11" fill="' + COL.txt + '">' + yr + '</text>');
    }
    ys.forEach(function (s) {
      var d = '', pen = false;
      s.v.forEach(function (v, i) { if (v == null || (log && v <= 0)) { pen = false; return; } d += (pen ? 'L' : 'M') + sx(i).toFixed(1) + ' ' + sy(v).toFixed(1); pen = true; });
      if (s.area) svg.push('<path d="' + d + 'L' + sx(n - 1).toFixed(1) + ' ' + sy(0).toFixed(1) + 'L' + sx(0).toFixed(1) + ' ' + sy(0).toFixed(1) + 'Z" fill="' + s.color + '" opacity=".18"/>');
      svg.push('<path d="' + d + '" fill="none" stroke="' + s.color + '" stroke-width="' + (s.w || 1.6) + '" stroke-linejoin="round"/>');
    });
    svg.push('<line class="cur" x1="0" x2="0" y1="' + T + '" y2="' + (H - B) + '" stroke="#fff" stroke-opacity=".35" visibility="hidden"/></svg>');
    var wrap = el('div', '', svg.join('')), tip = el('div', 'ra-tip', '&nbsp;'), s = $('svg', wrap), cur = $('.cur', wrap);
    s.addEventListener('mousemove', function (e) {
      var r = s.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W, i = Math.round((px - L) / (W - L - R) * (n - 1));
      if (i < 0 || i >= n) return; cur.setAttribute('x1', sx(i)); cur.setAttribute('x2', sx(i)); cur.setAttribute('visibility', 'visible');
      tip.textContent = x[i] + '   ' + ys.map(function (q) { return q.name + ' ' + (q.v[i] == null ? '–' : opts.yfmt(q.v[i])); }).join('   ');
    });
    s.addEventListener('mouseleave', function () { cur.setAttribute('visibility', 'hidden'); tip.innerHTML = '&nbsp;'; });
    var box = el('div'); box.appendChild(wrap); box.appendChild(tip); return box;
  }

  /* ---------- tables ---------- */
  function table(cols, rows, cfn) {
    var h = '<div class="ra-scroll"><table class="ra-table"><thead><tr>' + cols.map(function (c) { return '<th>' + c + '</th>'; }).join('') + '</tr></thead><tbody>';
    rows.forEach(function (r) { h += '<tr>' + r.map(function (c, i) { var k = cfn ? cfn(i, c) : ''; return '<td' + (k ? ' class="' + k + '"' : '') + '>' + c + '</td>'; }).join('') + '</tr>'; });
    return h + '</tbody></table></div>';
  }
  function tradeLog(t) {
    var wrap = el('div'), page = 0, size = 25, pages = Math.ceil(t.rows.length / size), ri = t.cols.length - 1;
    var body = el('div'), pg = el('div', 'ra-pager');
    function draw() {
      var rows = t.rows.slice().reverse().slice(page * size, (page + 1) * size);
      body.innerHTML = table(t.cols, rows.map(function (r) { return r.map(function (v, i) { return typeof v === 'number' ? fmt(v, Math.abs(v) < 1000 && i >= 3 ? 2 : 0) : esc(v); }); }), function (i, c) { return i >= ri - (t.cols.length > 7 ? 2 : 1) && /^[−-]/.test(c.replace('-', '−')) && c !== '–' ? 'neg' : (i >= ri - (t.cols.length > 7 ? 2 : 1) ? 'pos' : ''); });
      pg.innerHTML = '<span>Latest ' + t.rows.length + ' of ' + fmt(t.total) + ' trades · page ' + (page + 1) + ' / ' + pages + '</span>';
      var p = el('button', '', 'Prev'), n = el('button', '', 'Next'); p.disabled = page === 0; n.disabled = page >= pages - 1;
      p.onclick = function () { page--; draw(); }; n.onclick = function () { page++; draw(); }; pg.appendChild(p); pg.appendChild(n);
    }
    draw(); wrap.appendChild(body); wrap.appendChild(pg); return wrap;
  }
  function card(h, sub, inner) { var c = el('div', 'card ra-chart'); c.appendChild(el('div', 'ra-card-h', '<h3>' + h + '</h3><span>' + (sub || '') + '</span>')); if (typeof inner === 'string') c.insertAdjacentHTML('beforeend', inner); else c.appendChild(inner); return c; }

  /* ---------- dashboard for one run ---------- */
  function dashboard(d, meta) {
    var root = el('div'); d.bench_label = (d.bench_label || '').replace('nifty500 equal weight', 'NIFTY 500 equal weight'); var a = d.account, t = d.trade, rs = d.unit === 'Rs', stock = d.kind === 'basket' || d.kind === 'portfolio';
    var money = function (v) { return '₹' + fmt(v / 1e5, 2) + ' L'; };
    var cards = [];
    if (meta.hideGrowth) cards.push([fmt(meta.simple, 1) + '%', 'Simple return a year (not compounded)', 'pos']);
    else { cards.push([pct(a.total_ret, 0), 'Total return', cls(a.total_ret)]); cards.push([pct(a.cagr), 'CAGR', cls(a.cagr)]); }
    cards.push([fmt(a.sharpe, 2), 'Sharpe', '']); cards.push([fmt(a.sortino, 2), 'Sortino', '']);
    cards.push([pct(a.max_dd), 'Max drawdown', 'neg']); cards.push([fmt(a.calmar, 2), 'Calmar', '']);
    cards.push([fmt(t.trades), 'Trades', '']); cards.push([fmt(t.win_rate, 1) + '%', 'Win rate', '']); cards.push([fmt(t.profit_factor, 2), 'Profit factor', '']);
    cards.push([a.pos_months != null ? fmt(a.pos_months, 0) + '%' : '–', 'Positive months', '']);
    var g = el('div', 'ra-grid'); cards.forEach(function (c) { g.appendChild(el('div', 'card', '<div class="v ' + c[2] + '">' + c[0] + '</div><div class="k">' + c[1] + '</div>')); }); root.appendChild(g);
    var s = d.series, f = rs ? function (v) { return '₹' + fmt(v / 1e5, 1) + ' L'; } : function (v) { return fmt(v / 1e6, v / 1e6 >= 10 ? 0 : 2) + 'x'; };
    var series = [{ name: 'Strategy', v: s.equity, color: COL.eq, w: 1.8 }]; if (s.bench) series.push({ name: d.bench_label, v: s.bench, color: COL.bench, w: 1.2 });
    var c1 = card('Equity curve', (meta.log ? 'log scale · ' : '') + 'start = ₹' + fmt(s.equity[0] / 1e5, s.equity[0] % 1e5 ? 1 : 0) + ' lakh' + (meta.log ? ', compounded daily' : ''), lineChart({ x: s.d, series: series, log: meta.log, yfmt: f, label: 'Equity curve', h: 320 }));
    c1.insertAdjacentHTML('afterbegin', '<div class="leg"><span><i style="background:' + COL.eq + '"></i>Strategy</span>' + (s.bench && d.bench_label ? '<span><i style="background:' + COL.bench + '"></i>' + esc(d.bench_label) + '</span>' : '') + '</div>');
    root.appendChild(c1);
    root.appendChild(card('Drawdown', 'peak to trough, %', lineChart({ x: s.d, series: [{ name: 'Drawdown', v: s.dd, color: COL.dd, area: true, w: 1.2 }], zero: true, yfmt: function (v) { return fmt(v, 1) + '%'; }, label: 'Drawdown', h: 170 })));
    if (meta.note) root.appendChild(el('p', 'ra-note', meta.note));
    var is = d.in_sample, os = d.out_of_sample;
    var rowsIS = [['In sample (to ' + (+d.oos_from.slice(0, 4) - (d.oos_from.slice(5, 7) === '01' ? 1 : 0)) + ')', is], ['Out of sample (from ' + d.oos_from + ')', os], ['Long', d.sides.long], ['Short', d.sides.short]].filter(function (r) { return r[1] && r[1].trades; });
    var two = el('div', 'ra-two');
    two.appendChild(card('Validation and sides', 'same strategy, split', table(['', 'Trades', 'Win %', 'Sharpe', 'CAGR', 'Max DD'], rowsIS.map(function (r) { var q = r[1]; return [r[0], fmt(q.trades), fmt(q.win_rate, 1), fmt(q.sharpe, 2), pct(q.cagr), pct(q.max_dd)]; }), function (i, c) { return i === 5 ? 'neg' : ''; })));
    two.appendChild(card('Trade statistics', rs ? 'rupees, 1 lot' : (d.unit === 'pts' ? 'index points' : '% per trade'), table(['Metric', 'Value'], [
      ['Average trade', fmt(t.avg, rs ? 0 : 2)], ['Average win', fmt(t.avg_win, rs ? 0 : 2)], ['Average loss', fmt(t.avg_loss, rs ? 0 : 2)], ['Payoff ratio', fmt(t.payoff, 2)],
      ['Best / worst', fmt(t.best, rs ? 0 : 1) + ' / ' + fmt(t.worst, rs ? 0 : 1)], ['Longest losing streak', fmt(t.max_losing_streak)], ['Time to recover from max DD', fmt(a.ttr_days) + ' days']])));
    root.appendChild(two);
    var yrows = d.years.map(function (y) { return [y.year, pct(meta.hideGrowth ? y.net * 0.1 : y.ret), fmt(y.sharpe, 2), pct(y.max_dd), fmt(y.trades), fmt(y.win_rate, 1) + '%', fmt(y.profit_factor, 2), y.bench_ret != null ? pct(y.bench_ret) : '–']; });
    root.appendChild(card('Year by year', 'strategy vs ' + esc(d.bench_label), table(['Year', meta.hideGrowth ? 'Return (not compounded)' : 'Return', 'Sharpe', 'Max DD', 'Trades', 'Win', 'PF', 'Benchmark'], yrows, function (i, c) { return (i === 1 || i === 7) ? (/^−/.test(c) ? 'neg' : (c !== '–' ? 'pos' : '')) : (i === 3 ? 'neg' : ''); })));
    if (!meta.hideGrowth && d.months.length) root.appendChild(card('Monthly returns', '%', heat(d.months)));
    return root;
  }
  function heat(m) {
    var yrs = {}, mn = 'JanFebMarAprMayJunJulAugSepOctNovDec'; m.forEach(function (r) { (yrs[r.y] = yrs[r.y] || {})[r.m] = r.ret; });
    var mx = Math.max.apply(null, m.map(function (r) { return Math.abs(r.ret); })) || 1, h = '<div class="ra-scroll"><table class="ra-table"><thead><tr><th>Year</th>';
    for (var i = 0; i < 12; i++) h += '<th>' + mn.slice(i * 3, i * 3 + 3) + '</th>'; h += '</tr></thead><tbody>';
    Object.keys(yrs).forEach(function (y) { h += '<tr><td>' + y + '</td>'; for (var k = 1; k <= 12; k++) { var v = yrs[y][k]; var al = v == null ? 0 : Math.min(.55, Math.abs(v) / mx * .9 + .08); h += '<td style="' + (v == null ? '' : 'background:' + (v >= 0 ? 'rgba(61,220,151,' : 'rgba(248,113,113,') + al.toFixed(2) + ')') + '">' + (v == null ? '' : fmt(v, 1)) + '</td>'; } h += '</tr>'; });
    return h + '</tbody></table></div>';
  }

  /* ---------- strategy panels ---------- */
  var META = {
    hawkes: { futures: { note: 'Futures run: signals on NIFTY spot, fills on NIFTY futures, after 0.0083% a side. 1x notional, ₹10 lakh start.' }, options: { note: 'Options run: the same signals priced on real 1-minute option-chain data: 1 lot, sell ITM3 put (current week) on long signals, mirrored on short signals, with exchange charges and 0.1% slippage a fill.' } },
    gapfade: { futures: { hideGrowth: true, log: true, note: 'Compounded daily the equity curve explodes, which is an artefact of reinvesting ~9 trades a day; it is not a forecast, so the headline is the non-compounded return. Fills are assumed at the bar price after 0.025% a side. The edge has faded in recent years (see year table).' } },
    pcr: { futures: { note: 'Futures run: signals on NIFTY spot, fills on futures, before costs (points). Costs matter here: about half of the per-trade edge is lost at 0.02% a side, which is why the system is tested as options.' }, options: { note: 'Options run: the same signals priced on real 1-minute option-chain data: 1 lot, sell ATM put (current week) on long signals, mirrored on short signals, with exchange charges and 0.25% slippage a fill.' } },
    lowbeta: { futures: { note: 'Long-only portfolio, half-yearly rebalance, after 0.25% a side. Benchmark is the equal-weight NIFTY 500.' } },
    box: { futures: { note: 'Built from the research result tables (48 trades, 2019 - 2026), 1 lot, capital assumed at ₹3 lakh a lot. Parameters were chosen on the same sample, the top five trades are 59% of profit, and the edge roughly halves at 2 points of slippage: a hypothesis, not a proven edge. Sharpe is not shown because the sample is too small.' } },
    alpha: { futures: { note: 'Rebalanced portfolio, after 0.125% a side. Benchmark is the equal-weight NIFTY 500.' } }
  };
  function panel(o, first) {
    var box = el('div'), views = [['futures', o.options ? 'Futures' : 'Backtest']]; if (o.options) views.push(['options', 'Options']);
    var sub = el('div', 'ra-sub'), body = el('div'), cur;
    function show(k) {
      cur = k; body.innerHTML = ''; var meta = Object.assign({}, (META[o.id] || {})[k] || {}); if (o.simple_ret_yr) meta.simple = o.simple_ret_yr;
      body.appendChild(dashboard(o[k], meta));
      var t = k === 'options' ? o.options_trades : o.futures_trades; body.appendChild(card('Trade log', 'latest trades, newest first', tradeLog(t)));
      [].forEach.call(sub.children, function (b) { b.setAttribute('aria-selected', b.dataset.k === k); });
    }
    if (views.length > 1) views.forEach(function (v) { var b = el('button', 'ra-tab', v[1]); b.dataset.k = v[0]; b.onclick = function () { show(v[0]); }; sub.appendChild(b); }), box.appendChild(sub);
    box.appendChild(body); show(first && o[first] ? first : 'futures'); return box;
  }

  /* ---------- chat transcript ---------- */
  function md(s) {
    var lines = s.split('\n'), out = '', tb = null, ul = false;
    var inl = function (t) { return esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code>$1</code>'); };
    lines.forEach(function (l) {
      if (/^\|/.test(l)) { if (/^\|[-| ]+\|$/.test(l.trim())) return; var cells = l.trim().replace(/^\||\|$/g, '').split('|').map(function (c) { return inl(c.trim()); }); if (!tb) { tb = '<table><thead><tr>' + cells.map(function (c) { return '<th>' + c + '</th>'; }).join('') + '</tr></thead><tbody>'; } else tb += '<tr>' + cells.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; return; }
      if (tb) { out += tb + '</tbody></table>'; tb = null; }
      if (/^- /.test(l)) { if (!ul) { out += '<ul>'; ul = true; } out += '<li>' + inl(l.slice(2)) + '</li>'; return; }
      if (ul) { out += '</ul>'; ul = false; }
      if (l.trim()) out += '<p>' + inl(l) + '</p>';
    });
    if (tb) out += tb + '</tbody></table>'; if (ul) out += '</ul>'; return out;
  }
  function chat(c) {
    var box = el('div', 'chat'); box.appendChild(el('div', 'msg user', '<div class="who">You</div>' + esc(c.prompt)));
    c.steps.forEach(function (s) {
      if (s.k === 'text') { box.appendChild(el('div', 'msg', '<div class="who">Research agent</div><div class="md">' + md(s.text) + '</div>')); return; }
      var d = el('details', 'tool'), inp = s.input, label = s.name === 'read_strategy' ? 'reads the template strategy' : s.name === 'write_strategy' ? 'writes strategies/' + esc(inp.slug) + '/strategy.py and commits it to git' : s.name === 'run_backtest' ? 'runs the backtest (' + esc(inp.slug) + ')' : '';
      var body = s.name === 'write_strategy' ? inp.code : JSON.stringify(inp, null, 1);
      d.innerHTML = '<summary><b>' + esc(s.name) + '</b><span>' + label + '</span></summary><pre>' + esc(body) + '</pre><div class="res">→ ' + esc(s.result) + '</div>';
      if (s.name === 'write_strategy') d.open = false; box.appendChild(d);
    });
    box.appendChild(el('div', 'chat-meta', 'Real session, recorded unedited: ' + c.usage.turns + ' turns, ' + c.usage.seconds + ' s, about $' + c.usage.cost_usd.toFixed(2) + ' of model usage. Tool inputs and results are expandable.'));
    return box;
  }

  /* ---------- boot ---------- */
  var IDS = ['hawkes', 'pcr', 'gapfade', 'alpha', 'lowbeta', 'box'], store = {}, host = $('#ra-panels'), tabs = $('#ra-tabs');
  function load(id) { return store[id] ? Promise.resolve(store[id]) : fetch('research-app/data/' + id + '.json').then(function (r) { return r.json(); }).then(function (j) { return (store[id] = j); }); }
  function open(id, view) {
    [].forEach.call(tabs.children, function (b) { b.setAttribute('aria-selected', b.dataset.id === id); });
    host.innerHTML = '<p class="ra-note">Loading…</p>';
    load(id).then(function (o) {
      host.innerHTML = ''; host.appendChild(el('div', 'section-head', '<div><h2>' + esc(o.title) + '</h2><p>' + esc(o.sub) + ' · ' + esc(o.blurb) + '</p></div>')); host.appendChild(panel(o, view));
    }).catch(function () { host.innerHTML = '<p class="ra-note">Could not load data. If you opened this file directly, serve the folder (python3 -m http.server) instead.</p>'; });
  }
  var T = { hawkes: 'Hawkes Momentum', pcr: 'PCR Regime System', gapfade: 'Gap Fade v2', alpha: 'Alpha Portfolio', lowbeta: 'Low-Beta Momentum', box: 'Box / Calendar Spread' };
  IDS.forEach(function (id) { var b = el('button', 'ra-tab', T[id]); b.dataset.id = id; b.onclick = function () { open(id); }; tabs.appendChild(b); });
  var h = (location.hash || '#hawkes').slice(1).split('-'); open(IDS.indexOf(h[0]) < 0 ? 'hawkes' : h[0], h[1]);
  fetch('research-app/data/chat.json').then(function (r) { return r.json(); }).then(function (c) { $('#ra-chat').appendChild(chat(c)); });
})();
