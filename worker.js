// Ruang Robot XAUUSD. Perlu: binding D1 bernama DB, dan secret KUNCI.
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const tabel = () => env.DB.prepare("CREATE TABLE IF NOT EXISTS s (id INTEGER PRIMARY KEY, t INTEGER, j TEXT)").run();
    if (url.pathname === "/api/push" && req.method === "POST") {
      if (!env.KUNCI || req.headers.get("X-Kunci") !== env.KUNCI) return new Response("ditolak", { status: 401 });
      const teks = await req.text();
      if (teks.length > 100000) return new Response("terlalu besar", { status: 413 });
      try { JSON.parse(teks); } catch { return new Response("bukan JSON", { status: 400 }); }
      await tabel();
      await env.DB.prepare("INSERT OR REPLACE INTO s VALUES (1, ?, ?)").bind(Date.now(), teks).run();
      return new Response("ok");
    }
    if (url.pathname === "/api/data") {
      await tabel();
      const b = await env.DB.prepare("SELECT t, j FROM s WHERE id = 1").first();
      const d = b ? { umur: Date.now() - b.t, data: JSON.parse(b.j) } : {};
      return Response.json(d, { headers: { "Cache-Control": "no-store" } });
    }
    return new Response(HALAMAN, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
};

const HALAMAN = `<!doctype html><html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Ruang Robot XAUUSD</title>
<style>
body{margin:0;background:#0b1512;color:#e8f3ee;font:14px system-ui,sans-serif}
main{max-width:520px;margin:auto;padding:10px}
.k{background:#14261f;border:1px solid #27463a;border-radius:12px;padding:12px;margin-bottom:8px}
.g{display:grid;grid-template-columns:1fr 1fr;gap:8px}.g .k{margin:0 0 8px}
small{color:#8fb3a4;display:block;text-transform:uppercase;font-size:11px}
b{font-size:18px}.besar{font-size:34px;font-weight:800;text-align:center}
.n{color:#3fe08f}.r{color:#ff6b6b}.y{color:#ffc857}
.p{display:flex;justify-content:space-between;gap:8px;border-top:1px solid #27463a;padding:8px 0}
canvas{width:100%;height:240px}
</style></head><body><main>
<div class="k p" style="border:1px solid #27463a"><b id="simbol">XAUUSD</b><b id="harga" class="n">-</b></div>
<div id="status" class="k y">Menunggu data MT5…</div>
<div class="k"><small>Profit berjalan</small><div id="float" class="besar">-</div>
<small style="text-align:center">Hari ini <span id="hari">-</span></small></div>
<div class="g">
<div class="k"><small>Balance</small><b id="balance">-</b></div>
<div class="k"><small>Win rate 30 hari</small><b id="rate" class="y">-</b></div>
<div class="k"><small>Margin</small><b id="margin">-</b></div>
<div class="k"><small>Free margin</small><b id="free" class="n">-</b></div>
<div class="k"><small>Menang / kalah</small><b id="mk">-</b></div>
<div class="k"><small>Net 30 hari</small><b id="net">-</b></div>
</div>
<div class="k"><small>Kejadian terakhir swing</small><div id="event" class="y">-</div></div>
<div class="k"><small>Posisi aktif</small><div id="pos"></div></div>
<div class="k"><small>Menunggu (limit)</small><div id="ord"></div></div>
<div class="k"><small>Swing</small><div id="swing">-</div><small style="margin-top:8px">Fibo</small><div id="fibo">-</div></div>
<div class="k"><small>M5</small><canvas id="c" width="960" height="480"></canvas></div>
</main><script>
const $ = id => document.getElementById(id);
const aman = s => String(s).replace(/[&<>"]/g, c => "&#" + c.charCodeAt(0) + ";");
let mata = "";
const uang = x => x.toLocaleString("id-ID", { maximumFractionDigits: 2 }) + " " + mata;
function nilai(id, x) { $(id).textContent = (x > 0 ? "+" : "") + uang(x); $(id).style.color = x < 0 ? "#ff6b6b" : "#3fe08f"; }
// Label jika SL sudah di entry (BE) atau di zona profit (SL PLUS)
function amankan(p) {
  if (!p[3]) return "";
  const s = p[0] === "BUY" ? p[3] - p[2] : p[2] - p[3];
  return Math.abs(s) < 0.02 ? "• BE" : s > 0 ? "• SL PLUS" : "";
}
function daftar(id, a, untung) {
  $(id).innerHTML = a.length ? a.map(p => '<div class="p"><div><b class="' + (p[0].startsWith("BUY") ? "n" : "r") + '">' + aman(p[0]) +
    "</b> " + p[1] + " lot " + (untung ? aman(amankan(p)) : "") + "<small>Entry " + p[2] + " · SL " + p[3] + " · TP " + p[4] + "</small></div>" +
    (untung ? '<b class="' + (p[5] < 0 ? "r" : "n") + '">' + aman(uang(p[5])) + "</b>" : "") + "</div>").join("") : "Tidak ada";
}
function grafik(d) {
  const c = $("c"), x = c.getContext("2d"), a = d.lilin;
  x.clearRect(0, 0, c.width, c.height);
  if (!a.length) return;
  const garis = d.pos.concat(d.ord).map(p => [p[2], p[0].startsWith("BUY") ? "#3fe08f" : "#ff6b6b"]);
  const semua = a.flatMap(l => [l[1], l[2]]).concat(garis.map(g => g[0]));
  const lo = Math.min(...semua), hi = Math.max(...semua);
  const y = v => 10 + (hi - v) / (hi - lo || 1) * (c.height - 20), w = c.width / a.length;
  a.forEach((l, i) => {
    x.fillStyle = l[3] >= l[0] ? "#3fe08f" : "#ff6b6b";
    x.fillRect(i * w + w / 2 - 1, y(l[1]), 2, y(l[2]) - y(l[1]));
    x.fillRect(i * w + 2, y(Math.max(l[0], l[3])), w - 4, Math.max(2, Math.abs(y(l[0]) - y(l[3]))));
  });
  garis.forEach(g => { x.fillStyle = g[1]; x.fillRect(0, y(g[0]), c.width, 2); x.font = "20px sans-serif"; x.fillText(g[0], 4, y(g[0]) - 4); });
}
async function muat() {
  try {
    const j = await (await fetch("/api/data")).json();
    if (!j.data) return;
    const d = j.data; mata = d.mata;
    const basi = j.umur > 30000;
    $("status").textContent = basi ? "Data terhenti " + Math.round(j.umur / 1000) + " detik. Cek MT5." : "Terhubung ke MT5";
    $("status").className = "k " + (basi ? "r" : "n");
    $("simbol").textContent = d.simbol; $("harga").textContent = d.harga.toFixed(2);
    nilai("float", d.float); nilai("hari", d.hari); nilai("net", d.net);
    for (const k of ["balance", "margin", "free"]) $(k).textContent = uang(d[k]);
    const total = d.menang + d.kalah;
    $("rate").textContent = total ? Math.round(d.menang / total * 100) + "%" : "-";
    $("mk").textContent = d.menang + " / " + d.kalah;
    $("swing").textContent = d.swing; $("fibo").textContent = d.fibo; $("event").textContent = d.event || "-";
    daftar("pos", d.pos, true); daftar("ord", d.ord, false); grafik(d);
  } catch { $("status").textContent = "Gagal mengambil data"; $("status").className = "k r"; }
}
muat(); setInterval(muat, 5000);
</script></body></html>`;
