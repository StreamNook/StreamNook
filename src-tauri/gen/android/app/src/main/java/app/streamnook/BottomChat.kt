package app.streamnook

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.view.View
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import org.json.JSONObject

/**
 * The chat on the other screen. The app's own page already holds the chat
 * connection and has parsed every message, so this is only a picture of it: the
 * page sends the newest rows (`pushBottomChat`), and this draws them. Nothing
 * here connects anywhere but to the emote and badge images.
 *
 * Chat is other people's text: every string goes in with textContent, and only
 * https images are loaded.
 *
 * Main thread only.
 */
object BottomChat {
  private var web: WebView? = null
  private var ready = false
  private var last: String? = null

  @SuppressLint("SetJavaScriptEnabled")
  fun view(ctx: Context, onClose: () -> Unit): View {
    web?.let {
      (it.parent as? ViewGroup)?.removeView(it)
      return it
    }
    val w = WebView(ctx)
    w.setBackgroundColor(Color.BLACK)
    w.settings.javaScriptEnabled = true
    w.keepScreenOn = true
    w.addJavascriptInterface(
      object {
        @JavascriptInterface
        fun close() {
          w.post { onClose() }
        }
      },
      "SNBottom",
    )
    w.webViewClient = object : WebViewClient() {
      override fun onPageFinished(view: WebView, url: String) {
        ready = true
        draw()
      }

      // Nothing on this page navigates.
      override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = true
    }
    web = w
    ready = false
    w.loadDataWithBaseURL("https://chat.invalid/", PAGE, "text/html", "utf-8", null)
    return w
  }

  fun push(json: String) {
    last = json
    draw()
  }

  private fun draw() {
    val w = web ?: return
    val json = last ?: return
    // Quoted and parsed on the page, so message text is never read as script.
    if (ready) w.evaluateJavascript("show(JSON.parse(${JSONObject.quote(json)}))", null)
  }

  fun close() {
    val w = web ?: return
    web = null
    ready = false
    (w.parent as? ViewGroup)?.removeView(w)
    w.destroy()
  }

  private const val PAGE = """<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
html,body{margin:0;height:100%;background:#000;color:#efeff1;font:16px/1.45 sans-serif}
#head{position:fixed;top:0;left:0;right:0;height:40px;display:flex;align-items:center;padding:0 12px;background:#141418;font-weight:600;font-size:14px}
#name{flex:1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
button{border:0;border-radius:18px;background:#26262c;color:#fff;font:600 13px sans-serif;height:30px;padding:0 14px}
#list{position:fixed;top:40px;left:0;right:0;bottom:0;overflow-y:auto;padding:4px 12px;overflow-wrap:anywhere}
.row{padding:2px 0}
.badge{height:18px;margin-right:3px;vertical-align:-3px}
.emote{height:28px;vertical-align:middle;margin:-4px 1px}
.who{font-weight:700}
#more{position:fixed;bottom:10px;left:50%;transform:translateX(-50%);display:none}
</style></head><body>
<div id="head"><span id="name">Chat</span><button onclick="SNBottom.close()">Close chat</button></div>
<div id="list"></div>
<button id="more">Jump to newest</button>
<script>
var list=document.getElementById('list'),more=document.getElementById('more'),rows={},stick=true,touched=0;
function bottom(){list.scrollTop=list.scrollHeight}
// Only a finger stops the following: a fast chat grows between our own scroll
// and its event, which would otherwise read as the viewer scrolling up.
['touchstart','touchmove','touchend'].forEach(function(t){list.addEventListener(t,function(){touched=Date.now()},{passive:true})});
list.addEventListener('scroll',function(){
  if(list.scrollHeight-list.scrollTop-list.clientHeight<48)stick=true;else if(Date.now()-touched<1500)stick=false;
  more.style.display=stick?'none':'block'});
more.onclick=function(){stick=true;more.style.display='none';bottom()};
function img(cls,url,alt){if(!/^https:\/\//.test(url))return document.createTextNode(alt||'');var i=document.createElement('img');i.className=cls;i.src=url;i.alt=alt||'';i.onload=function(){if(stick)bottom()};return i}
function lift(h){
  var c=[1,3,5].map(function(i){return parseInt(h.slice(i,i+2),16)});
  for(var n=0;n<8&&.299*c[0]+.587*c[1]+.114*c[2]<110;n++)c=c.map(function(v){return Math.round(v+(255-v)*.2)});
  return 'rgb('+c.join(',')+')';
}
function build(m){
  var d=document.createElement('div');d.className='row';
  (m.badges||[]).forEach(function(u){d.appendChild(img('badge',u,''))});
  var w=document.createElement('span');w.className='who';w.textContent=m.name;
  if(/^#[0-9a-fA-F]{6}$/.test(m.color))w.style.color=lift(m.color);
  d.appendChild(w);d.appendChild(document.createTextNode(': '));
  m.parts.forEach(function(p){d.appendChild(p.img?img('emote',p.img,p.text):document.createTextNode(p.text))});
  return d;
}
function show(s){
  document.getElementById('name').textContent=s.title;
  var keep={};
  s.rows.forEach(function(m){keep[m.id]=1;if(!rows[m.id]){rows[m.id]=build(m);list.appendChild(rows[m.id])}});
  Object.keys(rows).forEach(function(id){if(!keep[id]){
    if(!stick&&rows[id].offsetTop<list.scrollTop)list.scrollTop-=rows[id].offsetHeight;
    rows[id].remove();delete rows[id]}});
  if(stick)bottom();
}
</script></body></html>"""
}
