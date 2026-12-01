# Three post-signup animations. Each fills the .anim slot and plays when .success gets the "play" class.
V = {}
V['envelope'] = dict(name="Offer letter arrives", html='''<div class="env"><div class="env-back"></div><div class="env-flap"></div><div class="letter"><span class="lt-tag">Offer</span><b>Welcome on board! 🥳</b><i></i><i></i><i class="s"></i></div><div class="env-front"></div></div>''', css='''
.anim{height:186px}
.env{position:absolute;left:50%;bottom:4px;width:210px;height:124px;margin-left:-105px;perspective:600px}
.env-back{position:absolute;inset:0;background:#D3DAE8;border-radius:8px}
.env-flap{position:absolute;left:0;right:0;top:0;height:76px;background:#BCC5DA;clip-path:polygon(0 0,100% 0,50% 100%);transform-origin:50% 0;transform:rotateX(180deg);z-index:1;border-radius:8px 8px 0 0}
.letter{position:absolute;left:16px;right:16px;top:10px;height:104px;background:#fff;border:2px solid var(--ink);border-radius:8px;padding:10px 12px;text-align:left;z-index:2;box-shadow:4px 4px 0 var(--hi);transform:translateY(-62px)}
.letter b{display:block;font-size:13px;margin:6px 0 8px;white-space:nowrap}
.letter i{display:block;height:5px;border-radius:3px;background:#E6EAF3;margin-bottom:6px}.letter i.s{width:60%}
.lt-tag{display:inline-block;font-size:9px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;background:var(--hi);padding:2px 6px;border-radius:4px}
.env-front{position:absolute;inset:0;z-index:3;border-radius:8px;background:#E9EDF5;clip-path:polygon(0 34%,50% 72%,100% 34%,100% 100%,0 100%)}
.env-front::before{content:"";position:absolute;inset:0;background:linear-gradient(160deg,transparent 49.4%,#CBD3E3 49.6%,#CBD3E3 50.4%,transparent 50.6%) left/50% 100% no-repeat,linear-gradient(200deg,transparent 49.4%,#CBD3E3 49.6%,#CBD3E3 50.4%,transparent 50.6%) right/50% 100% no-repeat;opacity:.9}
.success.play .env{animation:envIn .45s ease-out both}
.success.play .env-flap{animation:flapOpen .5s .45s ease-in-out both}
.success.play .letter{animation:letterOut .65s .9s cubic-bezier(.2,.9,.3,1.15) both}
@keyframes envIn{from{opacity:0;transform:translateY(20px)}}
@keyframes flapOpen{0%{transform:rotateX(0);z-index:4}99%{z-index:4}100%{transform:rotateX(180deg);z-index:1}}
@keyframes letterOut{0%{opacity:0;transform:translateY(8px)}20%{opacity:1}100%{opacity:1;transform:translateY(-62px)}}
''')
V['stamp'] = dict(name="Hired stamp", html='''<div class="paper"><i></i><i></i><i class="s"></i><i></i><i class="s"></i></div><span class="st rej">Rejected</span><span class="st hired">Hired</span>''', css='''
.anim{height:160px}
.paper{position:absolute;left:50%;top:6px;width:200px;height:136px;transform:translateX(-50%) rotate(-2deg);background:#fff;border:1px solid var(--rule);border-radius:6px;padding:18px 16px;box-shadow:0 12px 26px -14px rgba(20,33,61,.4)}
.paper i{display:block;height:6px;border-radius:3px;background:#E6EAF3;margin-bottom:10px}.paper i.s{width:55%}
.st{position:absolute;left:50%;top:50%;font-family:var(--display);font-weight:800;text-transform:uppercase;letter-spacing:.08em;font-size:30px;line-height:1;border:4px solid currentColor;border-radius:8px;padding:6px 14px;background:rgba(255,255,255,.85)}
.st.rej{color:#B7BECF;transform:translate(-62%,-78%) rotate(-10deg)}
.st.rej::after{content:"";position:absolute;left:-6%;right:-6%;top:50%;height:4px;background:var(--stamp);transform:scaleX(0) rotate(-8deg);transform-origin:left}
.st.hired{color:var(--mint);transform:translate(-40%,-22%) rotate(7deg)}
.success.play .st.rej{animation:pop .3s .1s ease-out both}
.success.play .st.rej::after{animation:strike .3s .45s ease-out forwards}
.success:not(.play) .st.rej::after{transform:scaleX(1) rotate(-8deg)}
.success.play .st.hired{animation:slam .45s .8s cubic-bezier(.3,1.5,.5,1) both}
.success.play .paper{animation:shake .3s 1.05s ease-in-out}
@keyframes pop{from{opacity:0;transform:translate(-62%,-78%) rotate(-10deg) scale(.6)}}
@keyframes strike{to{transform:scaleX(1) rotate(-8deg)}}
@keyframes slam{0%{opacity:0;transform:translate(-40%,-22%) rotate(7deg) scale(2.4)}70%{opacity:1;transform:translate(-40%,-22%) rotate(7deg) scale(.94)}100%{transform:translate(-40%,-22%) rotate(7deg) scale(1)}}
@keyframes shake{25%{transform:translateX(-50%) rotate(-3deg) translateY(2px)}75%{transform:translateX(-50%) rotate(-1deg) translateY(-1px)}}
''')
V['inbox'] = dict(name="New email in your inbox", html='''<div class="ibx"><div class="row new"><span class="dot"></span><div><b>Dinma Aniugbo</b><span>Your 40 free Claude prompts 🎉</span></div><em>Now</em></div><div class="row old"><span class="dot"></span><div><b>Talent Team</b><span>Update on your application</span></div><em>Fri</em></div><div class="row old"><span class="dot"></span><div><b>Recruiting</b><span>Thank you for your interest</span></div><em>Wed</em></div></div><div class="tick"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-16"/></svg></div>''', css='''
.anim{height:200px}
.ibx{position:absolute;left:0;right:0;top:4px;background:#fff;border:1px solid var(--rule);border-radius:10px;overflow:hidden;text-align:left;box-shadow:0 12px 26px -16px rgba(20,33,61,.4)}
.row{display:flex;gap:10px;align-items:center;padding:10px 12px;border-bottom:1px solid var(--rule);font-size:13px}
.row:last-child{border-bottom:0}
.row div{flex:1;min-width:0;display:flex;flex-direction:column}
.row b{font-size:13px}.row span{color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.row em{font-style:normal;font-size:11px;color:var(--muted)}
.dot{width:8px;height:8px;border-radius:50%;background:transparent;flex:none}
.row.old{opacity:.55}.row.old span{text-decoration:line-through;text-decoration-color:var(--stamp)}
.row.new{background:#FFFBE0}.row.new .dot{background:var(--hi);box-shadow:0 0 0 3px rgba(255,225,77,.4)}.row.new span{color:var(--ink);font-weight:600}
.tick{position:absolute;right:-6px;top:-10px;width:40px;height:40px}
.tick svg{width:100%;height:100%;fill:var(--mint);stroke:#fff;stroke-width:4;stroke-linecap:round;stroke-linejoin:round}
.tick path{fill:none;stroke-dasharray:40;stroke-dashoffset:0}
.success.play .ibx{animation:rise .4s ease-out both}
.success.play .row.new{animation:slideIn .55s .45s cubic-bezier(.2,.9,.3,1.2) both}
.success.play .row.old{animation:pushDown .55s .45s ease-out both}
.success.play .tick{animation:tickPop .4s .95s cubic-bezier(.3,1.6,.5,1) both}
.success.play .tick path{animation:draw .35s 1.2s ease-out both}
@keyframes slideIn{from{opacity:0;transform:translateY(-100%);background:#fff}}
@keyframes pushDown{from{transform:translateY(-44px)}}
@keyframes tickPop{from{opacity:0;transform:scale(0)}}
@keyframes draw{from{stroke-dashoffset:40}}
''')

PREVIEW_JS = '''<script>
(function(){
  var dlg = document.getElementById("modal");
  document.getElementById("formwrap").hidden = true; document.getElementById("success").hidden = false;
  var r = document.createElement("button"); r.textContent = "↻ Replay animation"; r.className = "replay";
  r.addEventListener("click", function(){ window.celebrate(); });
  document.getElementById("success").appendChild(r);
  setTimeout(function(){ dlg.showModal(); window.celebrate(); }, 400);
})();
</script>
<style>.replay{display:block;margin:14px auto 0;font:inherit;font-size:13px;color:var(--muted);background:none;border:0;cursor:pointer;text-decoration:underline}</style>'''

def apply(html, key, preview=False):
    v = V[key]
    out = html.replace('/*ANIM_CSS*/', v['css']).replace('<!--ANIM_HTML-->', v['html'])
    if preview: out = out.replace('</body>', PREVIEW_JS + '\n</body>')
    return out

if __name__ == "__main__":
    src = open('2-animated-cards.html').read()
    for i,k in enumerate(['envelope','stamp','inbox'],1):
        open(f'success-{i}-{k}.html','w').write(apply(src, k, preview=True))
    print('ok')
