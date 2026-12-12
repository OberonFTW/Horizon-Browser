// Universal Cloudflare Worker proxy: https://<worker-host>/?url=<encoded_url>
const FALLBACK = 'https://oscarsgoofy.site';
const STRIP = ['x-frame-options', 'content-security-policy', 'content-security-policy-report-only',
  'cross-origin-opener-policy', 'cross-origin-embedder-policy', 'cross-origin-resource-policy',
  'permissions-policy', 'document-policy'];
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Expose-Headers': '*',
};

// ---- Ad blocker (enabled per request by the hzab=1 URL flag that the browser adds) ----
const AD_HOSTS = ['doubleclick.net', 'googlesyndication.com', 'googleadservices.com', 'googletagservices.com', 'adservice.google.com',
  '2mdn.net', 'adnxs.com', 'adsrvr.org', 'advertising.com', 'adform.net', 'amazon-adsystem.com', 'criteo.com', 'criteo.net',
  'taboola.com', 'outbrain.com', 'revcontent.com', 'mgid.com', 'pubmatic.com', 'rubiconproject.com', 'openx.net',
  'casalemedia.com', 'smartadserver.com', 'media.net', 'moatads.com', 'adsafeprotected.com', 'popads.net', 'exoclick.com',
  'juicyads.com', 'trafficjunky.com', 'adskeeper.com', 'bidswitch.net', 'contextweb.com', 'sharethrough.com', 'teads.tv',
  'yieldmo.com', '33across.com', 'lijit.com', 'indexww.com', 'sovrn.com', 'zedo.com', 'serving-sys.com', 'adition.com',
  'undertone.com', 'conversantmedia.com', 'adblade.com', 'bannerflow.net', 'a-ads.com', 'adsterra.com', 'propellerads.com'];
const AD_CSS = 'ins.adsbygoogle,.adsbygoogle,[id^="google_ads_"],[id^="div-gpt-ad"],[id^="aswift_"],[data-ad-slot],[data-ad-client],[data-google-query-id],' +
  'iframe[src*="doubleclick.net"],iframe[src*="googlesyndication.com"],iframe[src*="adnxs.com"],iframe[src*="amazon-adsystem.com"],' +
  'iframe[src*="taboola.com"],iframe[src*="outbrain.com"],iframe[src*="criteo.com"],' +
  '.ad-banner,.ad-slot,.ad-unit,.ad-container,.ad-wrapper,.advert,.advertisement,.banner-ad,.banner_ad,.bannerad,.adbanner,.top-ad,' +
  '[id*="banner-ad"],[id*="banner_ad"],[aria-label="Advertisement"],[aria-label="advertisement"]{display:none!important}';
const isAdUrl = (u) => {
  const h = u.hostname;
  return AD_HOSTS.some((d) => h === d || h.endsWith('.' + d)) || u.pathname.startsWith('/pagead/');
};
const GIF1 = 'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
function blockedResponse(request) {
  const dest = request.headers.get('sec-fetch-dest') || '';
  if (dest === 'script') return new Response('/* blocked */', { headers: { ...CORS, 'Content-Type': 'application/javascript' } });
  if (dest === 'image') return new Response(Uint8Array.from(atob(GIF1), (c) => c.charCodeAt(0)), { headers: { ...CORS, 'Content-Type': 'image/gif' } });
  if (dest === 'style') return new Response('', { headers: { ...CORS, 'Content-Type': 'text/css' } });
  if (dest === 'iframe' || dest === 'frame' || dest === 'document') return new Response('<!doctype html><title></title>', { headers: { ...CORS, 'Content-Type': 'text/html; charset=utf-8' } });
  return new Response(null, { status: 204, headers: CORS });
}

// Script injected into every proxied HTML page. It reports the real URL/title to the
// parent browser and keeps JS-driven navigation (links, fetch, XHR, pushState, forms) inside the proxy.
const injected = (real, ck, ab, sn) => `<script data-hzi="1">(function(){
var cur=${JSON.stringify(real).replace(/</g, '\\u003c')};
var W=location.origin,N=window.name;
var CP=${JSON.stringify(ck)},SP=new URL(cur).origin+'|';
var SN=${sn ? 1 : 0},snT=0,snHard=false;
var AB=${ab ? 1 : 0},ADH=${JSON.stringify(AD_HOSTS)},ADC=${JSON.stringify(AD_CSS)},GIF='data:image/gif;base64,${GIF1}';
function isAdU(u){try{var x=new URL(String(u),cur),h=x.hostname;for(var i=0;i<ADH.length;i++){var d=ADH[i];if(h===d||h.slice(-d.length-1)==='.'+d)return true}return x.pathname.indexOf('/pagead/')===0}catch(e){return false}}
function adHref(h){try{var x=new URL(h,cur),r=x.origin===W?x.searchParams.get('url'):x.href;return !!r&&isAdU(r)}catch(e){return false}}
if(AB){try{var adst=document.createElement('style');adst.textContent=ADC;(document.head||document.documentElement).appendChild(adst)}catch(e){}}
function mem(){var m={};return{get length(){return Object.keys(m).length},key:function(i){return Object.keys(m)[i]||null},getItem:function(k){return k in m?m[k]:null},setItem:function(k,v){m[k]=String(v)},removeItem:function(k){delete m[k]}}}
function raw(n){try{var s=window[n];s.length;return s}catch(e){return mem()}}
function wrap(st){
function mine(){var o=[];for(var i=0;i<st.length;i++){var k=st.key(i);if(k.indexOf(SP)===0)o.push(k.slice(SP.length))}return o}
var o={getItem:function(k){return st.getItem(SP+k)},setItem:function(k,v){st.setItem(SP+k,String(v))},removeItem:function(k){st.removeItem(SP+k)},clear:function(){mine().forEach(function(k){st.removeItem(SP+k)})},key:function(i){var m=mine();return i<m.length?m[i]:null}};
Object.defineProperty(o,'length',{get:function(){return mine().length}});
return new Proxy(o,{get:function(t,k){if(k in t)return t[k];return typeof k==='string'?st.getItem(SP+k):undefined},set:function(t,k,v){if(typeof k==='string')st.setItem(SP+k,String(v));return true},deleteProperty:function(t,k){if(typeof k==='string')st.removeItem(SP+k);return true},has:function(t,k){return k in t||(typeof k==='string'&&st.getItem(SP+k)!==null)}})}
try{var LS=wrap(raw('localStorage')),SS=wrap(raw('sessionStorage'));Object.defineProperty(window,'localStorage',{get:function(){return LS},configurable:true});Object.defineProperty(window,'sessionStorage',{get:function(){return SS},configurable:true})}catch(e){}
var cd=Object.getOwnPropertyDescriptor(Document.prototype,'cookie');
function cget(){var out=[],a=cd.get.call(document).split('; ');for(var i=0;i<a.length;i++){if(a[i].indexOf(CP)===0)out.push(a[i].slice(CP.length))}return out.join('; ')}
function cset(v){var p=String(v).split(';'),k=[CP+p[0]];for(var i=1;i<p.length;i++){var l=p[i].trim().toLowerCase();if(l.indexOf('domain=')===0||l.indexOf('path=')===0||l.indexOf('samesite=')===0||l==='secure')continue;k.push(p[i])}k.push('path=/','SameSite=None','Secure');cd.set.call(document,k.join(';'))}
try{Object.defineProperty(document,'cookie',{get:cget,set:cset,configurable:true})}catch(e){}
function px(u){if(u===''||u==null)return u;try{var a=new URL(String(u),cur);if(a.origin===W){if(a.searchParams.has('url')||a.searchParams.has('__proxy_url')){if(AB){var rt=a.searchParams.get('url');if(rt&&isAdU(rt))return 'data:,';if(!a.searchParams.has('hzab'))a.searchParams.set('hzab','1')}if(SN&&!a.searchParams.has('hzsn'))a.searchParams.set('hzsn','1');return a.href}a=new URL(a.pathname+a.search+a.hash,cur)}if(a.protocol!=='http:'&&a.protocol!=='https:')return String(u);var hn=a.hostname;if(hn==='googlevideo.com'||hn.slice(-16)==='.googlevideo.com')return a.href;if(AB&&isAdU(a.href))return 'data:,';return W+a.pathname+'?url='+encodeURIComponent(a.href)+(AB?'&hzab=1':'')+(SN?'&hzsn=1':'')}catch(e){return u}}
function post(m){try{m.nonce=N;parent.postMessage(m,'*')}catch(e){}}
function nav(){post({type:'hz-nav',url:cur,title:document.title||''})}
function resync(){try{var p=new URL(location.href).searchParams.get('url');if(p)cur=p.split('#')[0]+location.hash}catch(e){}nav()}
['pushState','replaceState'].forEach(function(k){var o=history[k];history[k]=function(s,t,u){if(u!=null){try{cur=new URL(String(u),cur).href;u=px(cur)}catch(e){}}var r=o.call(this,s,t,u);nav();return r}});
window.addEventListener('popstate',resync);window.addEventListener('hashchange',resync);
var f=window.fetch;if(f)window.fetch=function(i,o){try{if(typeof i==='string'||i instanceof URL)i=px(i);else if(i&&i.url)i=new Request(px(i.url),i)}catch(e){}return f.call(this,i,o)};
function hook(C,p){var d=Object.getOwnPropertyDescriptor(C.prototype,p);if(!d||!d.set)return;Object.defineProperty(C.prototype,p,{get:d.get,set:function(v){d.set.call(this,px(v))},configurable:true,enumerable:d.enumerable})}
hook(HTMLScriptElement,'src');hook(HTMLLinkElement,'href');
if(AB){[HTMLImageElement,HTMLIFrameElement].forEach(function(C){var d=Object.getOwnPropertyDescriptor(C.prototype,'src');if(!d||!d.set)return;var isI=C===HTMLImageElement;Object.defineProperty(C.prototype,'src',{get:d.get,set:function(v){d.set.call(this,isAdU(v)?(isI?GIF:'about:blank'):v)},configurable:true,enumerable:d.enumerable})})}
var sa=Element.prototype.setAttribute;Element.prototype.setAttribute=function(n,v){try{var ln=String(n).toLowerCase(),tg=this.tagName;if((ln==='src'&&tg==='SCRIPT')||(ln==='href'&&tg==='LINK'))v=px(v);else if(AB&&ln==='src'&&(tg==='IMG'||tg==='IFRAME')&&isAdU(v))v=tg==='IMG'?GIF:'about:blank'}catch(e){}return sa.call(this,n,v)};
var sb=navigator.sendBeacon;if(sb)navigator.sendBeacon=function(u,d){return sb.call(navigator,px(u),d)};
try{if(navigator.serviceWorker){navigator.serviceWorker.getRegistrations().then(function(r){r.forEach(function(x){x.unregister()})}).catch(function(){});navigator.serviceWorker.register=function(){return Promise.reject(new Error('Service workers are disabled in the proxy'))}}}catch(e){}
var xo=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(m,u){var a=[].slice.call(arguments);a[1]=px(u);return xo.apply(this,a)};
window.open=function(u){if(u&&navigator.userActivation&&navigator.userActivation.isActive){try{var r=new URL(px(u)).searchParams.get('url');if(r)post({type:'hz-open',url:r})}catch(e){}}return null};
document.addEventListener('click',function(e){
if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey)return;
var a=e.target&&e.target.closest?e.target.closest('a[href]'):null;if(!a)return;
var h=a.getAttribute('href');if(!h)return;if(AB&&adHref(h)){e.preventDefault();return}
var l=h.trim().toLowerCase();
if(l.indexOf('javascript:')===0||l.indexOf('mailto:')===0||l.indexOf('tel:')===0||l.charAt(0)==='#')return;
var p=px(h),real=null;try{real=new URL(p).searchParams.get('url')}catch(x){}
if(a.target==='_blank'&&real){e.preventDefault();post({type:'hz-open',url:real});return}
if(p!==h){e.preventDefault();location.href=p}
},true);
// ---- Smooth navigation: swap page content in place instead of reloading the iframe ----
function sCS(o){var s=document.createElement('script');for(var i=0;i<o.attributes.length;i++)s.setAttribute(o.attributes[i].name,o.attributes[i].value);s.text=o.textContent;return s}
function sHead(nd){
var oh=document.head,nh=nd.head,oldS={},newS={},i,n;
for(i=0;i<oh.children.length;i++){n=oh.children[i];oldS[n.outerHTML]=n}
for(i=0;i<nh.children.length;i++)newS[nh.children[i].outerHTML]=1;
for(var k in oldS){n=oldS[k];if(newS[k]||n===adst||n.hasAttribute('data-hzi'))continue;var tg=n.tagName;if(tg==='LINK'||tg==='STYLE'||tg==='META'||tg==='BASE')n.remove()}
var add=[];for(i=0;i<nh.children.length;i++){n=nh.children[i];if(n.hasAttribute('data-hzi')||oldS[n.outerHTML])continue;add.push(n)}
add.forEach(function(n){oh.appendChild(n.tagName==='SCRIPT'?sCS(n):document.importNode(n,true))});
}
function sBody(nd){
var nb=nd.body;if(!nb||nb.tagName!=='BODY')throw new Error('nobody');
var db=document.body,i;
for(i=db.attributes.length-1;i>=0;i--)db.removeAttribute(db.attributes[i].name);
for(i=0;i<nb.attributes.length;i++)db.setAttribute(nb.attributes[i].name,nb.attributes[i].value);
var ch=[];for(i=0;i<nb.childNodes.length;i++)ch.push(document.importNode(nb.childNodes[i],true));
db.replaceChildren.apply(db,ch);
var sc=db.querySelectorAll('script');for(i=0;i<sc.length;i++)sc[i].parentNode.replaceChild(sCS(sc[i]),sc[i]);
}
async function sSoft(dest,tok,typ){
var r=await f.call(window,dest.href,{headers:{Accept:'text/html,application/xhtml+xml'},credentials:'same-origin'});
var ct=r.headers.get('content-type')||'';
if(!r.ok||ct.indexOf('text/html')<0)throw new Error('nothtml');
var fin=cur;try{var q=new URL(r.url);var rr=q.origin===W?q.searchParams.get('url'):null;if(rr)fin=rr}catch(e){}
if(new URL(fin).origin!==new URL(cur).origin)throw new Error('xsite');
var txt=await r.text();if(tok!==snT)return;
var nd=new DOMParser().parseFromString(txt,'text/html');
if(!nd.body||nd.body.tagName!=='BODY')throw new Error('nobody');
var errs=0,eh=function(ev){if(ev&&ev.message&&(ev.message.indexOf('already been declared')>-1||ev.message.indexOf('redeclaration')>-1))errs++};
window.addEventListener('error',eh,true);
var ha=document.documentElement,na=nd.documentElement,j;
for(j=ha.attributes.length-1;j>=0;j--)ha.removeAttribute(ha.attributes[j].name);
for(j=0;j<na.attributes.length;j++)ha.setAttribute(na.attributes[j].name,na.attributes[j].value);
cur=fin.split('#')[0]+(dest.hash||'');
sHead(nd);sBody(nd);
document.title=nd.title||document.title;
if(typ!=='traverse')window.scrollTo(0,0);
setTimeout(function(){try{document.dispatchEvent(new Event('DOMContentLoaded',{bubbles:true}));window.dispatchEvent(new Event('load'))}catch(e){}},0);
setTimeout(function(){window.removeEventListener('error',eh,true);if(errs&&tok===snT){snHard=true;location.replace(dest.href)}},1500);
nav();
}
if(SN&&window.navigation&&window.navigation.addEventListener){navigation.addEventListener('navigate',function(e){
if(snHard||!e.canIntercept||e.hashChange||e.downloadRequest!==null||e.formData||e.destination.sameDocument)return;
var typ=e.navigationType;if(typ==='reload')return;
var d,ro;try{d=new URL(e.destination.url);ro=new URL(d.searchParams.get('url')).origin}catch(x){return}
if(d.origin!==W||ro!==new URL(cur).origin||d.href===location.href)return;
var tok=++snT;
e.intercept({scroll:'manual',focusReset:'manual',handler:async function(){try{await sSoft(d,tok,typ)}catch(err){if(tok!==snT)return;snHard=true;location.replace(d.href)}}});
})}
document.addEventListener('submit',function(e){
var fm=e.target;if(!fm||!fm.getAttribute)return;
var act=fm.getAttribute('action')||'';
if(act.indexOf(W+'/')===0)return;
var m=(fm.getAttribute('method')||'get').toLowerCase();
if(m==='get'){var abs=new URL(act||cur,cur).href;var i=document.createElement('input');i.type='hidden';i.name='__proxy_url';i.value=abs;fm.appendChild(i);fm.setAttribute('action',W+'/')}
else fm.setAttribute('action',px(act||cur));
},true);
try{var yh=new URL(cur).hostname;if(yh==='youtube.com'||yh==='www.youtube.com'||yh==='m.youtube.com'){
function ytgo(v){v=(v||'').trim();if(v)location.href=px('https://www.youtube.com/results?search_query='+encodeURIComponent(v))}
document.addEventListener('keydown',function(e){var t=e.target;if(e.key==='Enter'&&t&&t.name==='search_query'){e.preventDefault();e.stopImmediatePropagation();ytgo(t.value)}},true);
document.addEventListener('click',function(e){var b=e.target&&e.target.closest?e.target.closest('button[aria-label=Search],button.ytSearchboxComponentSearchButton,button[id=search-icon-legacy]'):null;if(b){var i=document.querySelector('input[name=search_query]');e.preventDefault();e.stopImmediatePropagation();ytgo(i&&i.value)}},true)}}catch(e){}
function t(){nav();var el=document.querySelector('title');if(el)new MutationObserver(nav).observe(el,{childList:true,characterData:true,subtree:true})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',t);else t();
window.addEventListener('load',nav);
nav();
})();</script>`;

// ---- YouTube Lite: a home feed, search and channel pages plus an embed-player page served by the Worker ----
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const jsonForScript = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const HTML_HEADERS = {
  ...CORS,
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};
const txt = (t) => (t && (t.simpleText || (t.runs && t.runs.map((r) => r.text).join('')))) || '';
const okImg = (u) => (/^https:\/\/(yt3\.ggpht\.com|yt3\.googleusercontent\.com|i\.ytimg\.com)\//.test(u || '') ? u : '');
const cLink = (p) => '/ytlite?c=' + encodeURIComponent(String(p).replace(/^\//, '')).replace(/%40/g, '@').replace(/%2F/g, '/');
const CHIPS = [['All', ''], ['Music', 'music'], ['Gaming', 'gaming'], ['Live', 'live'], ['News', 'news'], ['Sports', 'sports'], ['Podcasts', 'podcasts'], ['Movies', 'movie trailers'], ['Learning', 'how to learn'], ['Comedy', 'comedy']];

async function ytPlayer(self) {
  const id = self.searchParams.get('v') || '';
  if (!/^[\w-]{6,20}$/.test(id)) return new Response('Bad video id', { status: 400, headers: CORS });
  let title = 'YouTube video';
  try {
    const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id), { signal: AbortSignal.timeout(3000) });
    if (r.ok) title = (await r.json()).title || title;
  } catch (e) {}
  const nav = jsonForScript({ type: 'hz-nav', url: 'https://www.youtube.com/watch?v=' + id, title });
  const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="referrer" content="strict-origin-when-cross-origin"><title>' + esc(title) + '</title>' +
    '<style>html,body{margin:0;height:100%;background:rgb(0,0,0)}iframe{border:0;width:100%;height:100%;display:block}</style></head><body>' +
    '<iframe src="https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0&playsinline=1" ' +
    'allow="autoplay; fullscreen; picture-in-picture; encrypted-media; clipboard-write" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>' +
    '<script>try{var m=' + nav + ';m.nonce=window.name;parent.postMessage(m,"*")}catch(e){}</script></body></html>';
  return new Response(html, { headers: HTML_HEADERS });
}

function ytCollect(node, st) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { for (const n of node) ytCollect(n, st); return; }
  for (const k of Object.keys(node)) {
    const v = node[k];
    if (k === 'adSlotRenderer' || k === 'promotedSparklesWebRenderer' || k === 'reelShelfRenderer') continue;
    if ((k === 'videoRenderer' || k === 'gridVideoRenderer' || k === 'compactVideoRenderer') && v && v.videoId) {
      const ch = v.ownerText || v.longBylineText || v.shortBylineText;
      const run = ch && ch.runs && ch.runs[0];
      const be = run && run.navigationEndpoint && run.navigationEndpoint.browseEndpoint;
      const ct = v.channelThumbnailSupportedRenderers && v.channelThumbnailSupportedRenderers.channelThumbnailWithLinkRenderer;
      const th = ct && ct.thumbnail && ct.thumbnail.thumbnails && ct.thumbnail.thumbnails[0];
      st.items.push({
        id: v.videoId, title: txt(v.title), channel: txt(ch), cpath: (be && be.canonicalBaseUrl) || '',
        avatar: okImg(th && th.url), len: txt(v.lengthText),
        meta: [txt(v.shortViewCountText) || txt(v.viewCountText), txt(v.publishedTimeText)].filter(Boolean).join(' \u00b7 '),
      });
    } else if (k === 'lockupViewModel' && v && v.contentId && v.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO') {
      const md = v.metadata && v.metadata.lockupMetadataViewModel;
      st.items.push({ id: v.contentId, title: (md && md.title && md.title.content) || '', channel: '', cpath: '', avatar: '', len: '', meta: '' });
    } else if (k === 'channelRenderer' && v && v.channelId) {
      const be = v.navigationEndpoint && v.navigationEndpoint.browseEndpoint;
      st.channels.push({ title: txt(v.title), meta: txt(v.subscriberCountText) || txt(v.videoCountText), cpath: (be && be.canonicalBaseUrl) || '/channel/' + v.channelId });
    } else if (k === 'continuationItemRenderer') {
      const t = v && v.continuationEndpoint && v.continuationEndpoint.continuationCommand && v.continuationEndpoint.continuationCommand.token;
      if (t) st.next = t;
    } else ytCollect(v, st);
  }
}

function ytCard(v) {
  const href = '/yt?v=' + esc(v.id);
  return '<div class="v" data-id="' + esc(v.id) + '"><a class="th" href="' + href + '"><img loading="lazy" alt="" src="https://i.ytimg.com/vi/' + esc(v.id) + '/mqdefault.jpg">' +
    (v.len ? '<span class="ln">' + esc(v.len) + '</span>' : '') + '</a><div class="row">' +
    (v.avatar ? '<img class="av" alt="" src="' + esc(v.avatar) + '">' : '') +
    '<div class="m"><a class="t" href="' + href + '">' + esc(v.title) + '</a>' +
    '<div class="s">' + (v.channel ? (v.cpath ? '<a href="' + esc(cLink(v.cpath)) + '">' + esc(v.channel) + '</a>' : esc(v.channel)) : '') + '</div>' +
    '<div class="s">' + esc(v.meta) + '</div></div></div></div>';
}

async function ytFetchData(url) {
  const r = await fetch(url, {
    headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9', 'Cookie': 'CONSENT=YES+1; SOCS=CAI' },
    signal: AbortSignal.timeout(9000),
  });
  const html = await r.text();
  const m = html.match(/var ytInitialData\s*=\s*(\{.+?\});\s*<\/script>/s);
  if (!m) throw new Error('YouTube did not return a page (HTTP ' + r.status + ')');
  const grab = (re) => { const x = html.match(re); return x ? x[1] : ''; };
  return {
    data: JSON.parse(m[1]),
    cv: grab(/"INNERTUBE_CONTEXT_CLIENT_VERSION":"([\d.]+)"/),
    key: grab(/"INNERTUBE_API_KEY":"([\w-]+)"/),
    vd: grab(/"visitorData":"([\w%=-]+)"/),
  };
}

async function ytMore(request) {
  const J = (o) => new Response(JSON.stringify(o), { headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  let b = {};
  try { b = await request.json(); } catch (e) { return J({ cards: [], next: null }); }
  const token = String(b.next || '');
  if (!token || token.length > 8000) return J({ cards: [], next: null });
  const kind = b.kind === 'search' ? 'search' : 'browse';
  const cv = /^[\d.]{5,30}$/.test(b.cv || '') ? b.cv : '2.20250101.00.00';
  const key = /^[\w-]{20,60}$/.test(b.key || '') ? b.key : '';
  const vd = /^[\w%=-]{5,400}$/.test(b.vd || '') ? b.vd : '';
  try {
    const client = { clientName: 'WEB', clientVersion: cv, hl: 'en', gl: 'US' };
    if (vd) client.visitorData = vd;
    const r = await fetch('https://www.youtube.com/youtubei/v1/' + kind + '?prettyPrint=false' + (key ? '&key=' + key : ''), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9', 'Origin': 'https://www.youtube.com', 'Cookie': 'CONSENT=YES+1; SOCS=CAI' },
      body: JSON.stringify({ context: { client }, continuation: token }),
      signal: AbortSignal.timeout(9000),
    });
    const st = { items: [], channels: [], next: null };
    ytCollect(await r.json(), st);
    return J({ cards: st.items.map((v) => ({ id: v.id, html: ytCard(v) })), next: st.next });
  } catch (e) { return J({ cards: [], next: null, error: String(e.message || e) }); }
}

const YT_CSS = ':root{color-scheme:light dark;--bg:rgb(255,255,255);--tx:rgb(15,15,15);--mu:rgb(96,96,96);--sf:rgb(242,242,242);--ac:rgb(255,0,0);--cx:rgb(15,15,15);--ct:rgb(255,255,255)}' +
  '@media (prefers-color-scheme:dark){:root{--bg:rgb(15,15,15);--tx:rgb(241,241,241);--mu:rgb(170,170,170);--sf:rgb(39,39,39);--cx:rgb(241,241,241);--ct:rgb(15,15,15)}}' +
  '*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);font:14px Roboto,system-ui,sans-serif}' +
  '.top{position:sticky;top:0;z-index:5;background:var(--bg)}header{display:flex;align-items:center;gap:14px;padding:10px 16px}' +
  '.lg{display:flex;align-items:center;gap:6px;color:var(--tx);text-decoration:none;font-weight:700;font-size:18px;letter-spacing:-.5px;white-space:nowrap}' +
  '.pl{width:28px;height:20px;border-radius:6px;background:var(--ac);position:relative;display:inline-block}.pl:after{content:"";position:absolute;left:11px;top:5px;border-left:9px solid rgb(255,255,255);border-top:5px solid transparent;border-bottom:5px solid transparent}' +
  'form{flex:1;display:flex;max-width:640px;margin:0 auto}input{flex:1;min-width:0;padding:9px 16px;border-radius:20px 0 0 20px;border:1px solid var(--sf);background:var(--bg);color:inherit;font:inherit;outline:none}' +
  'input:focus{border-color:rgb(28,98,185)}button{padding:0 18px;border:1px solid var(--sf);border-left:0;border-radius:0 20px 20px 0;background:var(--sf);color:inherit;font:inherit;cursor:pointer}' +
  '.chips{display:flex;gap:10px;overflow-x:auto;padding:6px 16px 10px;scrollbar-width:none}.chips a{flex:none;padding:7px 12px;border-radius:8px;background:var(--sf);color:var(--tx);text-decoration:none;font-weight:500}' +
  '.chips a.on{background:var(--cx);color:var(--ct)}h1{font-size:15px;color:var(--mu);font-weight:500;margin:10px 16px 0}' +
  '.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:22px 14px;padding:12px 16px 24px}' +
  '.th{position:relative;display:block}.th img{width:100%;aspect-ratio:16/9;border-radius:12px;object-fit:cover;background:var(--sf);display:block}' +
  '.ln{position:absolute;right:6px;bottom:6px;background:rgba(0,0,0,.8);color:rgb(255,255,255);font-size:12px;font-weight:500;padding:1px 5px;border-radius:4px}' +
  '.row{display:flex;gap:10px;margin-top:10px}.av{width:36px;height:36px;border-radius:50%;flex:none;background:var(--sf)}.m{min-width:0}' +
  '.t{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-weight:500;font-size:15px;line-height:1.3;color:var(--tx);text-decoration:none}' +
  '.s{color:var(--mu);font-size:13px;margin-top:3px}.s a{color:var(--mu);text-decoration:none}.s a:hover,.t:hover{text-decoration:underline}' +
  '.grid.list{grid-template-columns:1fr;max-width:980px;margin:0 auto}.list .v{display:flex;gap:16px}.list .th{width:min(360px,42%);flex:none}.list .row{margin-top:0}.list .av{display:none}' +
  '.chn{display:flex;align-items:center;gap:14px;padding:8px 0}.chn a{font-weight:600;color:var(--tx);text-decoration:none;font-size:16px}' +
  '.more{text-align:center;color:var(--mu);padding:20px;cursor:pointer}.n{color:var(--mu);padding:30px 16px;text-align:center}' +
  '@media (max-width:560px){.list .v{flex-direction:column}.list .th{width:100%}.grid{grid-template-columns:1fr}}';

const YT_CLIENT = '(function(){var g=document.querySelector(".grid"),mo=document.querySelector(".more"),busy=false,seen={};' +
  'if(!g)return;g.querySelectorAll(".v").forEach(function(e){seen[e.getAttribute("data-id")]=1});' +
  'function more(){if(!B.next||busy)return;busy=true;if(mo)mo.textContent="Loading...";' +
  'fetch("/ytlite/more",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(B)}).then(function(r){return r.json()}).then(function(j){' +
  '(j.cards||[]).forEach(function(c){if(!seen[c.id]){seen[c.id]=1;g.insertAdjacentHTML("beforeend",c.html)}});' +
  'B.next=j.next||null;busy=false;if(mo)mo.textContent=B.next?"Show more":""}).catch(function(){busy=false;if(mo)mo.textContent="Could not load more. Tap to retry."})}' +
  'if(mo){mo.onclick=more;if(window.IntersectionObserver)new IntersectionObserver(function(es){if(es[0].isIntersecting)more()},{rootMargin:"900px"}).observe(mo)}})();';

async function ytLite(self) {
  const q = (self.searchParams.get('q') || '').trim().slice(0, 200);
  let c = (self.searchParams.get('c') || '').trim();
  if (!/^(@[^\/?\s]+|channel\/[\w-]+)$/.test(c)) c = '';
  let st = { items: [], channels: [], next: null }, meta = {}, kind = 'browse', note = '', heading = '';
  try {
    if (c) {
      heading = c;
      meta = await ytFetchData(new URL('https://www.youtube.com/' + c + '/videos').href);
      ytCollect(meta.data, st);
      st.channels = [];
    } else if (q) {
      heading = 'Results for ' + q;
      kind = 'search';
      meta = await ytFetchData('https://www.youtube.com/results?search_query=' + encodeURIComponent(q));
      ytCollect(meta.data, st);
    } else {
      meta = await ytFetchData('https://www.youtube.com/');
      ytCollect(meta.data, st);
      if (!st.items.length) {
        st = { items: [], channels: [], next: null };
        kind = 'search';
        meta = await ytFetchData('https://www.youtube.com/results?search_query=trending');
        ytCollect(meta.data, st);
        st.channels = [];
        heading = 'Trending';
      }
    }
  } catch (e) { note = e.message || 'Could not load YouTube'; }
  const seen = new Set();
  const items = st.items.filter((v) => v.id && !seen.has(v.id) && seen.add(v.id)).slice(0, 60);
  const chHtml = st.channels.slice(0, 3).map((h) => '<div class="chn"><a href="' + esc(cLink(h.cpath)) + '">' + esc(h.title) + '</a><span class="s">' + esc(h.meta) + '</span></div>').join('');
  const chips = CHIPS.map(([label, term]) => '<a' + ((term === q && !c) ? ' class="on"' : '') + ' href="/ytlite' + (term ? '?q=' + encodeURIComponent(term) : '') + '">' + esc(label) + '</a>').join('');
  const empty = '<p class="n">' + esc(note || 'Nothing to show right now.') + '</p>';
  const gridHtml = items.length || chHtml ? '<div class="grid' + (q || c ? ' list' : '') + '">' + chHtml + items.map(ytCard).join('') + '</div>' : empty;
  const boot = { next: st.next || null, kind, cv: meta.cv || '', key: meta.key || '', vd: meta.vd || '' };
  const pageUrl = c ? 'https://www.youtube.com/' + c : q ? 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q) : 'https://www.youtube.com/';
  const nav = jsonForScript({ type: 'hz-nav', url: pageUrl, title: 'YouTube' + (q ? ' - ' + q : c ? ' - ' + c : '') });
  const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>YouTube Lite</title><style>' + YT_CSS + '</style></head><body>' +
    '<div class="top"><header><a class="lg" href="/ytlite"><span class="pl"></span>YouTube Lite</a>' +
    '<form action="/ytlite" method="get"><input name="q" value="' + esc(q) + '" placeholder="Search" autocomplete="off"><button>Search</button></form></header>' +
    (c ? '' : '<nav class="chips">' + chips + '</nav>') + '</div>' +
    (heading && !c ? '<h1>' + esc(heading) + '</h1>' : c ? '<h1>' + esc(c) + '</h1>' : '') + gridHtml +
    (st.next && items.length ? '<div class="more">Show more</div>' : '') +
    '<script>var B=' + jsonForScript(boot) + ';' + YT_CLIENT + '</script>' +
    '<script>try{var m=' + nav + ';m.nonce=window.name;parent.postMessage(m,"*")}catch(e){}</script></body></html>';
  return new Response(html, { headers: HTML_HEADERS });
}

export default {
  async fetch(request) {
    // CORS preflight (data: and file:// pages send Origin: null)
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: { ...CORS, 'Access-Control-Max-Age': '86400' } });
    }

    const self = new URL(request.url);
    const origin = self.origin;

    // Lightweight health check used by the browser to pick a working Worker
    if (self.pathname === '/__ping' && !self.searchParams.has('url')) {
      return new Response('ok', { headers: { ...CORS, 'Cache-Control': 'no-store' } });
    }

    // Built-in YouTube Lite pages (only when this is not a proxied request)
    if (!self.searchParams.has('url') && !self.searchParams.has('__proxy_url')) {
      if (self.pathname === '/yt') return ytPlayer(self);
      if (self.pathname === '/ytlite') return ytLite(self);
      if (self.pathname === '/ytlite/more' && request.method === 'POST') return ytMore(request);
    }
    // The real path is kept in front of ?url= so relative URLs inside scripts and CSS still resolve correctly
    // Ad blocker flag: on the URL itself, or inherited from the page that made this request
    let ab = self.searchParams.has('hzab');
    let sn = self.searchParams.has('hzsn');
    if (!ab || !sn) {
      try {
        const rf = new URL(request.headers.get('Referer') || '');
        if (rf.origin === origin) {
          if (!ab) ab = rf.searchParams.has('hzab');
          if (!sn) sn = rf.searchParams.has('hzsn');
        }
      } catch (e) {}
    }
    const proxify = (u) => origin + new URL(u).pathname + '?url=' + encodeURIComponent(u) + (ab ? '&hzab=1' : '') + (sn ? '&hzsn=1' : '');

    // Resolve target. GET forms arrive as /?__proxy_url=<page>&field=value...
    let target;
    try {
      const formUrl = self.searchParams.get('__proxy_url');
      if (formUrl) {
        target = new URL(formUrl);
        target.search = '';
        self.searchParams.forEach((v, k) => {
          if (k !== '__proxy_url' && k !== 'url' && k !== 'hzab' && k !== 'hzsn') target.searchParams.append(k, v);
        });
      } else if (self.searchParams.get('url')) {
        target = new URL(self.searchParams.get('url'));
        // Site code often builds chunk URLs by swapping the last path segment and keeping ?url=...
        // If the path differs from the real URL's path, trust the path the browser actually asked for.
        if (self.pathname !== '/' && self.pathname !== target.pathname) target.pathname = self.pathname;
      } else {
        // Page JS navigated to a bare path on the Worker: resolve it against the page that sent it
        let base = null;
        try {
          const ref = new URL(request.headers.get('Referer') || '');
          const ru = ref.origin === origin && (ref.searchParams.get('url') || ref.searchParams.get('__proxy_url'));
          if (ru) base = new URL(ru);
        } catch (e) {}
        target = base ? new URL(self.pathname + self.search, base) : new URL(FALLBACK);
      }
      if (target.protocol !== 'http:' && target.protocol !== 'https:') throw new Error('protocol');
    } catch (e) {
      return new Response('Bad or missing url parameter', { status: 400, headers: CORS });
    }

    if (ab && isAdUrl(target)) return blockedResponse(request);

    // Per-site cookie jar: every site gets its own prefixed cookies on the Worker domain
    const ck = 'hz_' + target.hostname.replace(/[^a-z0-9.-]/gi, '_') + '__';

    // Outgoing request
    const h = new Headers(request.headers);
    ['host', 'cf-connecting-ip', 'cf-ipcountry', 'cf-ray', 'cf-visitor', 'x-forwarded-for',
      'x-forwarded-proto', 'x-real-ip'].forEach((k) => h.delete(k));
    h.set('Referer', target.href);
    const cin = request.headers.get('Cookie');
    if (cin) {
      const mine = cin.split(/;\s*/).filter((c) => c.startsWith(ck)).map((c) => c.slice(ck.length));
      if (mine.length) h.set('Cookie', mine.join('; ')); else h.delete('Cookie');
    }
    if (request.method === 'GET' || request.method === 'HEAD') h.delete('origin');
    else h.set('Origin', target.origin);

    const init = {
      method: request.method,
      headers: h,
      redirect: 'manual',
      body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body,
    };

    let up;
    try {
      up = await fetch(target.href, init);
    } catch (e) {
      return new Response('Upstream fetch failed: ' + e.message, { status: 502, headers: CORS });
    }

    // Response headers
    const rh = new Headers(up.headers);
    STRIP.forEach((k) => rh.delete(k));
    rh.delete('referrer-policy');
    Object.entries(CORS).forEach(([k, v]) => rh.set(k, v));

    // Redirects stay inside the proxy
    const loc = rh.get('location');
    if (loc) {
      try { rh.set('location', proxify(new URL(loc, target.href).href)); } catch (e) {}
    }

    // Cookies: drop Domain so they bind to the Worker host; make them usable in a cross-site iframe
    const cookies = up.headers.getSetCookie ? up.headers.getSetCookie() : [];
    if (cookies.length) {
      rh.delete('set-cookie');
      for (const c of cookies) {
        const cleaned = c
          .replace(/;\s*domain=[^;]*/ig, '')
          .replace(/;\s*path=[^;]*/ig, '')
          .replace(/;\s*samesite=[^;]*/ig, '')
          .replace(/;\s*secure/ig, '');
        rh.append('set-cookie', ck + cleaned + '; Path=/; SameSite=None; Secure');
      }
    }

    const init2 = { status: up.status, statusText: up.statusText, headers: rh };
    const type = (rh.get('content-type') || '').toLowerCase();
    if (!type.includes('text/html')) return new Response(up.body, init2);

    rh.delete('content-length');

    // HTML rewriting
    const rewrite = (val) => {
      if (!val) return val;
      const v = val.trim();
      if (/^(javascript:|data:|mailto:|tel:|blob:|about:|#)/i.test(v)) return val;
      try {
        const abs = new URL(v, target.href);
        if (abs.protocol !== 'http:' && abs.protocol !== 'https:') return val;
        return proxify(abs.href);
      } catch (e) { return val; }
    };
    const attr = (name) => ({
      element(el) {
        const v = el.getAttribute(name);
        if (v) el.setAttribute(name, rewrite(v));
      },
    });
    const form = {
      element(el) {
        const method = (el.getAttribute('method') || 'get').toLowerCase();
        const action = el.getAttribute('action');
        const abs = action ? new URL(action, target.href).href : target.href;
        if (method === 'get') {
          el.setAttribute('action', origin + '/');
          const safe = abs.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
          el.prepend('<input type="hidden" name="__proxy_url" value="' + safe + '">', { html: true });
        } else {
          el.setAttribute('action', proxify(abs));
        }
      },
    };

    return new HTMLRewriter()
      .on('a', attr('href'))
      .on('link', attr('href'))
      .on('script', attr('src'))
      .on('img', attr('src'))
      .on('iframe', attr('src'))
      .on('form', form)
      .on('html', { element(el) { el.prepend(injected(target.href, ck, ab, sn), { html: true }); } })
      .transform(new Response(up.body, init2));
  },
};
