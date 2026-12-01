// Tạo web phim tĩnh từ TMDB. Chạy: TMDB_API_KEY=xxx node build.mjs
// Không có key thì dùng data/sample.json để thử giao diện.
import { mkdir, writeFile, readFile, rm, cp, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';

const KEY = process.env.TMDB_API_KEY || '';
const SITE_URL = (process.env.SITE_URL || 'http://localhost:8080').replace(/\/$/, '');
const SITE_NAME = process.env.SITE_NAME || 'Gợi Ý Phim';
const ADSENSE = process.env.ADSENSE_CLIENT || ''; // ví dụ ca-pub-1234567890123456
const REGION = process.env.REGION || 'VN';
const MAX = Number(process.env.MAX_MOVIES || 60);
const IMG = 'https://image.tmdb.org/t/p/w500';
const OUT = 'dist';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const slugify = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'phim';
const mslug = m => `${m.id}-${slugify(m.title)}`;
const year = m => (m.release_date || '').slice(0, 4);

async function api(path, params = {}) {
  const u = new URL('https://api.themoviedb.org/3' + path);
  u.searchParams.set('api_key', KEY);
  u.searchParams.set('language', 'vi-VN');
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  for (let i = 0; i < 3; i++) {
    const r = await fetch(u);
    if (r.ok) return r.json();
    if (r.status === 429) { await new Promise(r => setTimeout(r, 1500 * (i + 1))); continue; }
    throw new Error(`TMDB ${r.status} ${path}`);
  }
  throw new Error('TMDB rate limit ' + path);
}

async function loadData() {
  if (!KEY) {
    console.log('⚠ Không có TMDB_API_KEY → dùng dữ liệu mẫu');
    return JSON.parse(await readFile('data/sample.json', 'utf8'));
  }
  const [tr, np] = await Promise.all([api('/trending/movie/week'), api('/movie/now_playing', { region: REGION })]);
  const ids = [...new Set([...tr.results, ...np.results].map(m => m.id))].slice(0, MAX);
  const movies = [];
  for (let i = 0; i < ids.length; i += 5) {
    const batch = await Promise.all(ids.slice(i, i + 5).map(async id => {
      const d = await api(`/movie/${id}`, { append_to_response: 'credits,videos,watch/providers,similar' });
      const p = d['watch/providers']?.results?.[REGION];
      d.providers = p ? { link: p.link, flatrate: p.flatrate || [], rent: p.rent || [], buy: p.buy || [] } : null;
      delete d['watch/providers'];
      return d;
    }));
    movies.push(...batch);
  }
  return { movies, trending: tr.results.map(m => m.id), now_playing: np.results.map(m => m.id) };
}

// ---------- giao diện ----------
const CSS = `
:root{--bg:#0f1115;--fg:#e8e8ea;--mut:#9aa0a6;--card:#181b22;--acc:#f5b301;--line:#262a33}
*{box-sizing:border-box}body{margin:0;font:16px/1.6 system-ui,sans-serif;background:var(--bg);color:var(--fg)}
a{color:var(--acc);text-decoration:none}a:hover{text-decoration:underline}
header,main,footer{max-width:1100px;margin:0 auto;padding:16px}
header{display:flex;gap:16px;align-items:center;flex-wrap:wrap;border-bottom:1px solid var(--line)}
header .logo{font-weight:700;font-size:20px}nav a{margin-right:12px;color:var(--fg)}
h1{font-size:28px;margin:.5em 0}h2{font-size:20px;margin:1.5em 0 .6em}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px}
.card{background:var(--card);border-radius:10px;overflow:hidden;border:1px solid var(--line)}
.card img,.ph{width:100%;aspect-ratio:2/3;object-fit:cover;display:block;background:#222}
.ph{display:flex;align-items:center;justify-content:center;color:var(--mut);font-size:13px;padding:8px;text-align:center}
.card div.t{padding:8px 10px;font-size:14px}.card small{color:var(--mut);display:block}
.detail{display:grid;grid-template-columns:260px 1fr;gap:24px}
@media(max-width:700px){.detail{grid-template-columns:1fr}.detail img,.detail .ph{max-width:260px}}
.badge{display:inline-block;background:var(--card);border:1px solid var(--line);border-radius:99px;padding:2px 10px;margin:0 6px 6px 0;font-size:13px;color:var(--fg)}
.score{color:var(--acc);font-weight:700}.mut{color:var(--mut)}
.video{position:relative;aspect-ratio:16/9;max-width:720px}.video iframe{position:absolute;inset:0;width:100%;height:100%;border:0;border-radius:10px}
.note{background:var(--card);border-left:3px solid var(--acc);padding:10px 14px;border-radius:6px}
.ad{min-height:90px;margin:20px 0;text-align:center}
footer{color:var(--mut);font-size:13px;border-top:1px solid var(--line);margin-top:40px}
`;

const adSlot = () => ADSENSE
  ? `<div class="ad"><ins class="adsbygoogle" style="display:block" data-ad-client="${esc(ADSENSE)}" data-ad-format="auto" data-full-width-responsive="true"></ins><script>(adsbygoogle=window.adsbygoogle||[]).push({});</script></div>` : '';

function layout({ title, desc, path, body, ld, genres }) {
  const url = SITE_URL + path;
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc.slice(0, 155))}">
<link rel="canonical" href="${esc(url)}"><link rel="stylesheet" href="/style.css">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc.slice(0, 155))}">
${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}
${ADSENSE ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${esc(ADSENSE)}" crossorigin="anonymous"></script>` : ''}
</head><body>
<header><a class="logo" href="/">🎬 ${esc(SITE_NAME)}</a><nav><a href="/">Trang chủ</a>${(genres || []).slice(0, 6).map(g => `<a href="/the-loai/${slugify(g.name)}/">${esc(g.name)}</a>`).join('')}</nav></header>
<main>${body}</main>
<footer>Dữ liệu phim từ TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.
Chúng tôi không lưu trữ hay phát phim; mọi liên kết xem phim dẫn đến dịch vụ hợp pháp.
<br><a href="/gioi-thieu/">Giới thiệu</a> · <a href="/chinh-sach/">Chính sách riêng tư</a></footer></body></html>`;
}

const card = m => `<a class="card" href="/phim/${mslug(m)}/">${m.poster_path ? `<img loading="lazy" src="${IMG}${m.poster_path}" alt="Poster ${esc(m.title)}">` : `<div class="ph">${esc(m.title)}</div>`}
<div class="t">${esc(m.title)}<small>${year(m)} · <span class="score">★ ${(m.vote_average || 0).toFixed(1)}</span></small></div></a>`;

async function editorial(id) {
  const f = `data/editorial/${id}.md`;
  return existsSync(f) ? (await readFile(f, 'utf8')).trim() : '';
}

async function write(path, html) {
  const dir = path.endsWith('.xml') || path.endsWith('.txt') || path.endsWith('.css') ? OUT : `${OUT}${path}`;
  const file = dir === OUT ? `${OUT}${path}` : `${dir}index.html`;
  await mkdir(file.replace(/\/[^/]*$/, ''), { recursive: true });
  await writeFile(file, html);
}

// ---------- build ----------
const data = await loadData();
const byId = new Map(data.movies.map(m => [m.id, m]));
const pick = ids => ids.map(i => byId.get(i)).filter(Boolean);
const allGenres = [...new Map(data.movies.flatMap(m => m.genres || []).map(g => [g.id, g])).values()];

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
await writeFile(`${OUT}/style.css`, CSS);
const urls = ['/'];

// trang chủ
await write('/', layout({
  title: `${SITE_NAME} – Gợi ý phim hay, xem ở đâu hợp pháp`,
  desc: 'Phim đang thịnh hành và đang chiếu, kèm thông tin, trailer và nơi xem hợp pháp tại Việt Nam.',
  path: '/', genres: allGenres,
  body: `<h1>Phim đang thịnh hành tuần này</h1><div class="grid">${pick(data.trending).map(card).join('')}</div>${adSlot()}
<h2>Phim đang chiếu</h2><div class="grid">${pick(data.now_playing).map(card).join('')}</div>
<h2>Theo thể loại</h2>${allGenres.map(g => `<a class="badge" href="/the-loai/${slugify(g.name)}/">${esc(g.name)}</a>`).join('')}`
}));

// trang thể loại
for (const g of allGenres) {
  const list = data.movies.filter(m => (m.genres || []).some(x => x.id === g.id)).sort((a, b) => b.vote_average - a.vote_average);
  const p = `/the-loai/${slugify(g.name)}/`; urls.push(p);
  await write(p, layout({ title: `Phim ${g.name} hay nhất – ${SITE_NAME}`, desc: `Danh sách phim ${g.name} đáng xem, xếp theo điểm đánh giá.`, path: p, genres: allGenres,
    body: `<h1>Phim ${esc(g.name)}</h1><div class="grid">${list.map(card).join('')}</div>${adSlot()}` }));
}

// trang từng phim
for (const m of data.movies) {
  const p = `/phim/${mslug(m)}/`; urls.push(p);
  const trailer = (m.videos?.results || []).find(v => v.site === 'YouTube' && v.type === 'Trailer' && v.official) || (m.videos?.results || []).find(v => v.site === 'YouTube' && v.type === 'Trailer');
  const cast = (m.credits?.cast || []).slice(0, 8);
  const prov = m.providers;
  const names = l => (l || []).map(x => `<span class="badge">${esc(x.provider_name)}</span>`).join('');
  const sim = (m.similar?.results || []).filter(s => byId.has(s.id)).slice(0, 6).map(s => byId.get(s.id));
  const edit = await editorial(m.id);
  const overview = m.overview || 'Chưa có mô tả tiếng Việt cho phim này.';
  await write(p, layout({
    title: `${m.title} (${year(m)}) – Nội dung, diễn viên, xem ở đâu`, desc: overview, path: p, genres: allGenres,
    ld: { '@context': 'https://schema.org', '@type': 'Movie', name: m.title, alternateName: m.original_title, datePublished: m.release_date, description: overview,
      ...(m.poster_path && { image: IMG + m.poster_path }),
      ...(m.vote_count > 0 && { aggregateRating: { '@type': 'AggregateRating', ratingValue: m.vote_average, ratingCount: m.vote_count, bestRating: 10 } }) },
    body: `<div class="detail"><div>${m.poster_path ? `<img src="${IMG}${m.poster_path}" alt="Poster ${esc(m.title)}">` : `<div class="ph">${esc(m.title)}</div>`}</div>
<div><h1>${esc(m.title)} <span class="mut">(${year(m)})</span></h1>
${m.original_title && m.original_title !== m.title ? `<div class="mut">${esc(m.original_title)}</div>` : ''}
<p><span class="score">★ ${(m.vote_average || 0).toFixed(1)}</span> <span class="mut">(${m.vote_count || 0} lượt) · ${m.runtime || '?'} phút · ${esc(m.release_date || '')}</span></p>
<p>${(m.genres || []).map(g => `<a class="badge" href="/the-loai/${slugify(g.name)}/">${esc(g.name)}</a>`).join('')}</p>
<p>${esc(overview)}</p>
${edit ? `<h2>Nhận xét của biên tập viên</h2><div class="note">${esc(edit).replace(/\n\n/g, '</p><p>').replace(/\n/g, '<br>')}</div>` : ''}
</div></div>
${adSlot()}
<h2>Xem ở đâu (${REGION})</h2>
${prov ? `${prov.flatrate.length ? `<p>Có trong gói:</p>${names(prov.flatrate)}` : ''}${prov.rent.length ? `<p>Thuê:</p>${names(prov.rent)}` : ''}${prov.buy.length ? `<p>Mua:</p>${names(prov.buy)}` : ''}
<p><a href="${esc(prov.link)}" rel="nofollow noopener" target="_blank">Xem chi tiết các nền tảng (JustWatch)</a></p>` : '<p class="mut">Chưa có thông tin nền tảng chiếu hợp pháp tại Việt Nam cho phim này.</p>'}
${trailer ? `<h2>Trailer</h2><div class="video"><iframe loading="lazy" src="https://www.youtube-nocookie.com/embed/${esc(trailer.key)}" allowfullscreen title="Trailer ${esc(m.title)}"></iframe></div>` : ''}
${cast.length ? `<h2>Diễn viên</h2><p>${cast.map(c => `<span class="badge">${esc(c.name)}${c.character ? ` · ${esc(c.character)}` : ''}</span>`).join('')}</p>` : ''}
${sim.length ? `<h2>Phim tương tự</h2><div class="grid">${sim.map(card).join('')}</div>` : ''}`
  }));
}

// trang tĩnh bắt buộc (cần cho duyệt quảng cáo)
const stat = [
  ['/gioi-thieu/', 'Giới thiệu', `<h1>Giới thiệu</h1><p>${esc(SITE_NAME)} tổng hợp thông tin phim, trailer và chỉ dẫn nơi xem hợp pháp. Chúng tôi không lưu trữ hay phát phim.</p><p>Liên hệ: (điền email của bạn).</p>`],
  ['/chinh-sach/', 'Chính sách riêng tư', `<h1>Chính sách riêng tư</h1><p>Trang có thể dùng cookie của bên thứ ba (như Google AdSense) để hiển thị quảng cáo. Bạn có thể tắt cookie trong trình duyệt. Chúng tôi không thu thập dữ liệu cá nhân trực tiếp.</p>`],
];
for (const [p, t, b] of stat) { urls.push(p); await write(p, layout({ title: `${t} – ${SITE_NAME}`, desc: t, path: p, genres: allGenres, body: b })); }

await writeFile(`${OUT}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(u => `<url><loc>${esc(SITE_URL + u)}</loc></url>`).join('')}</urlset>`);
await writeFile(`${OUT}/robots.txt`, `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}/sitemap.xml\n`);
console.log(`✔ Đã tạo ${data.movies.length} trang phim, ${allGenres.length} thể loại → ${OUT}/`);
