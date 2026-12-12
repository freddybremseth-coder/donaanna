import type { IncomingMessage, ServerResponse } from "http";
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c] || c));
function safeUrl(v: unknown, facebook = false) {
  try { const u = new URL(String(v)); return u.protocol === "https:" && !u.username && !u.password && (facebook ? u.hostname === "www.facebook.com" : u.hostname.endsWith(".supabase.co") && u.pathname.startsWith("/storage/v1/object/public/")) ? u.href : ""; } catch { return ""; }
}
export default async function handler(req: IncomingMessage & {query?: Record<string,string|string[]>},res: ServerResponse) {
  const source = req.query?.source;
  const articles = req.query?.type === "artikler";
  const page = Number(req.query?.page || 1);
  if (!Number.isSafeInteger(page) || page < 1 || page > 100) {
    res.writeHead(400);
    res.end("Ugyldig sidenummer");
    return;
  }
  const url = new URL("https://realtyflow.chatgenius.pro/api/public/social-feed");
  url.searchParams.set("site","donaanna");
  if (source === "donaanna" || source === "pinosoecolife") url.searchParams.set("source",source);
  url.searchParams.set("page", String(page));
  url.searchParams.set("limit", "12");
  const base = articles ? "?type=artikler&" : url.searchParams.has("source") ? "?source="+source+"&" : "?";
  let more = false;
  let cards = "", unavailable = false;
  try {
    if (articles) {
      const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
      const origin = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
      if (!key || !origin) throw new Error("Missing configuration");
      const endpoint = new URL("/rest/v1/website_posts",origin);
      endpoint.search = new URLSearchParams({
        select:"slug,title,summary,image_url,destination_id,published_at",
        brand_id:"eq.donaanna", destination_id:"in.(artikler,magasin,blogg)",
        status:"eq.published", published_at:"lte."+new Date().toISOString(),
        order:"published_at.desc,slug.asc", limit:"13", offset:String((page-1)*12)
      }).toString();
      const response = await fetch(endpoint,{headers:{apikey:key,Authorization:"Bearer "+key},signal:AbortSignal.timeout(6000)});
      if (!response.ok) throw new Error("Articles unavailable");
      const rows = await response.json();
      more = rows.length > 12;
      cards = rows.slice(0,12).map((row:Record<string,string>)=>{
        if (!/^[a-z0-9][a-z0-9-]{0,89}$/.test(row.slug || "") ||
            !["artikler","magasin","blogg"].includes(row.destination_id)) return "";
        const image = safeUrl(row.image_url);
        return '<article>'+(image?'<img loading="lazy" src="'+esc(image)+'" alt="">':'')+
          '<p class="brand">Doña Anna · '+new Date(row.published_at).toLocaleDateString("nb-NO")+
          '</p><h2><a href="/'+row.destination_id+'/'+row.slug+'">'+esc(row.title)+'</a></h2><p>'+esc(row.summary)+'</p></article>';
      }).join("");
    } else {
    const response = await fetch(url,{signal:AbortSignal.timeout(6000)});
    if (!response.ok) throw new Error("Feed unavailable");
    const {items,hasMore} = await response.json();
    more = hasMore === true;
    if (!Array.isArray(items)) throw new Error("Invalid feed");
    cards = items.map(post=>{
      const images = (Array.isArray(post.images)?post.images:[]).map((v:unknown)=>safeUrl(v)).filter(Boolean);
      const link = safeUrl(post.permalink,true);
      if (!post.text && !images.length && !link) return "";
      const title = /^(Dona Anna –|AI-bilde:|Facebook-innlegg|Instagram-innlegg)/i.test(post.title)
        ? "" : post.title;
      const date = Number.isFinite(Date.parse(post.publishedAt)) ? new Date(post.publishedAt).toLocaleDateString("nb-NO") : "";
      return '<article>'+images.map((image:string)=>'<img loading="lazy" referrerpolicy="no-referrer" src="'+esc(image)+'" alt="'+esc(post.title || "Bilde fra innlegget")+'">').join("")+'<p class="brand">'+esc(post.brand==="donaanna"?"Doña Anna":"PinosoEcoLife")+' · '+esc(date)+'</p>'+(title?'<h2>'+esc(title)+'</h2>':'')+'<p class="copy">'+esc(post.text)+'</p>'+(link?'<a rel="noopener noreferrer" target="_blank" href="'+esc(link)+'">Se innlegget på Facebook</a>':'')+'</article>';
    }).join("");
    }
  } catch { unavailable = true; }
  const pager = '<nav aria-label="Bla i arkivet">'+
    (page>1?'<a href="'+esc(base)+'page='+(page-1)+'">← Nyere</a>':'')+
    (more && page<100?'<a href="'+esc(base)+'page='+(page+1)+'">Eldre →</a>':'')+'</nav>';
  res.writeHead(unavailable?503:200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":unavailable?"no-store":"public, s-maxage=1800, stale-while-revalidate=3600"});
  res.end('<!doctype html><html lang="no"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Livet på landet | Doña Anna</title><meta name="description" content="Følg livet på olivengården i Biar og det spanske innlandet med Doña Anna og PinosoEcoLife."><link rel="canonical" href="https://www.donaanna.com/livet-pa-landet"><style>*{box-sizing:border-box}body{margin:0;background:#f4efe3;color:#191713;font:16px/1.65 Arial,sans-serif}header{background:#15120e;color:#fff;padding:22px max(24px,6vw)}header a{color:#d4af37}nav{display:flex;flex-wrap:wrap;gap:20px}main{max-width:1200px;margin:auto;padding:40px 24px}h1{font:600 clamp(2.6rem,6vw,4.8rem)/1.1 Georgia,serif}h2{font:600 1.5rem Georgia,serif}a{color:#765916}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:22px;margin-top:32px}article{background:white;border:1px solid #d5cbb7;padding:20px}article img{width:100%;max-height:300px;object-fit:cover}.brand{color:#765916;font-weight:bold}.copy{white-space:pre-wrap;overflow-wrap:anywhere}main nav{margin:24px 0}main nav a{padding:8px 14px;border:1px solid #aa9566;border-radius:22px;text-decoration:none}main nav a:hover,main nav a[aria-current]{background:#424a2e;color:white}article{overflow-wrap:anywhere;border-radius:10px}article img{border-radius:5px}</style></head><body><header><nav aria-label="Hovedmeny"><a href="/">DOÑA ANNA</a><a href="/magasin">Magasin</a><a href="/artikler">Artikler</a><a href="/livet-pa-landet" aria-current="page">Livet på landet</a></nav></header><main><h1>Livet på landet</h1><p>Fra olivenlunden i Biar til en mer selvforsynt hverdag i det spanske innlandet. Følg Doña Anna og PinosoEcoLife.</p><nav aria-label="Velg innhold"><a href="/livet-pa-landet"'+(!articles?' aria-current="page"':'')+'>Sosiale medier</a><a href="?type=artikler"'+(articles?' aria-current="page"':'')+'>Artikler fra gården</a></nav>'+(articles?'<p>Om livet i Biar, olivenproduksjon og hvordan du velger og bruker olivenolje.</p>':'<nav aria-label="Filtrer innlegg"><a href="/livet-pa-landet">Alle innlegg</a><a href="?source=donaanna">Doña Anna</a><a href="?source=pinosoecolife">PinosoEcoLife</a></nav>')+'<section class="grid">'+(cards||'<p>'+(unavailable?'Innleggene er midlertidig utilgjengelige.':'Her vises nye innlegg når de er klare.')+'</p>')+'</section>'+pager+'<p><a href="https://www.pinosoecolife.com/livet-pa-landet">Utforsk livet i innlandet hos PinosoEcoLife</a></p></main></body></html>');
}
