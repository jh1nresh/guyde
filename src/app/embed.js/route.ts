import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";

const scriptCache = new Map<string, { body: string; etag: string }>();

function buildEmbedScript(origin: string): { body: string; etag: string } {
  const hit = scriptCache.get(origin);
  if (hit) return hit;

  const body = `(function(){if(window.__GUYDE_EMBED_LOADED__)return;window.__GUYDE_EMBED_LOADED__=true;var O=${JSON.stringify(origin)};
function slugify(r){if(!r||typeof r!=="string")return null;var s=r.trim().toLowerCase();return /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/.test(s)?s:null;}
function makeFrame(slug,base,h){var f=document.createElement("iframe");f.src=base+"/embed/"+encodeURIComponent(slug);f.title="Interactive product demo — Guyde";f.loading="lazy";f.allow="clipboard-write; fullscreen";f.style.cssText="width:100%;height:"+(h||620)+"px;border:0;border-radius:14px;background:#0B0D14;box-shadow:0 24px 60px -16px rgba(0,0,0,0.45);";f.setAttribute("data-guyde-iframe",slug);return f;}
function mount(el){if(el.getAttribute("data-guyde-mounted")==="1")return;var s=slugify(el.getAttribute("data-guyde-demo"));if(!s)return;var b=(el.getAttribute("data-guyde-origin")||O).replace(/\\/$/,"");var h=parseInt(el.getAttribute("data-guyde-height")||"620",10);el.setAttribute("data-guyde-mounted","1");el.innerHTML="";el.appendChild(makeFrame(s,b,isFinite(h)?h:620));}
function mountAll(){var n=document.querySelectorAll("[data-guyde-demo]");for(var i=0;i<n.length;i++)mount(n[i]);}
window.addEventListener("message",function(e){if(!e.data||e.data.type!=="guyde:resize")return;var s=slugify(e.data.slug),h=Number(e.data.height);if(!s||!isFinite(h)||h<280||h>1600)return;var fs=document.querySelectorAll('iframe[data-guyde-iframe="'+s+'"]');for(var i=0;i<fs.length;i++)fs[i].style.height=Math.round(h)+"px";});
window.Guyde={mount:function(t,o){var el=typeof t==="string"?document.querySelector(t):t;var s=slugify(o&&o.slug);if(!el||!s)return;el.setAttribute("data-guyde-demo",s);if(o&&o.height)el.setAttribute("data-guyde-height",String(o.height));if(o&&o.origin)el.setAttribute("data-guyde-origin",String(o.origin));el.removeAttribute("data-guyde-mounted");mount(el);},openModal:function(slug,o){var s=slugify(slug);if(!s)return;var b=((o&&o.origin)||O).replace(/\\/$/,"");var ov=document.createElement("div");ov.style.cssText="position:fixed;inset:0;z-index:999999;background:rgba(6,6,8,0.82);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;padding:24px;";var bx=document.createElement("div");bx.style.cssText="width:100%;max-width:1040px;position:relative;";var cb=document.createElement("button");cb.textContent="×";cb.setAttribute("aria-label","Close demo");cb.style.cssText="position:absolute;top:-14px;right:-14px;width:36px;height:36px;border-radius:999px;border:1px solid rgba(255,255,255,0.2);background:#141418;color:#fff;font-size:20px;cursor:pointer;z-index:2;";var close=function(){if(ov.parentNode)ov.parentNode.removeChild(ov);};cb.onclick=close;ov.onclick=function(e){if(e.target===ov)close();};bx.appendChild(cb);bx.appendChild(makeFrame(s,b,640));ov.appendChild(bx);document.body.appendChild(ov);}};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mountAll);else mountAll();})();\n`;

  const etag = `"${crypto.createHash("sha256").update(body).digest("hex").slice(0, 16)}"`;
  const entry = { body, etag };
  if (scriptCache.size > 32) scriptCache.clear();
  scriptCache.set(origin, entry);
  return entry;
}

export async function GET(req: NextRequest) {
  const origin = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || req.nextUrl.origin;
  const { body, etag } = buildEmbedScript(origin);
  const headers = {
    "Content-Type": "application/javascript; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
    ETag: etag,
  };
  if (req.headers.get("if-none-match") === etag) {
    return new NextResponse(null, { status: 304, headers });
  }
  return new NextResponse(body, { status: 200, headers });
}
