import re
base = open('base.html').read()
H1_STATIC = '<h1>Stop getting <span class="strike">rejected</span> and start <span class="mark">getting hired!</span></h1>'
MAILS = [
 ("Talent Team","Mon","Update on your application","Unfortunately, we've decided to move forward with other candidates…"),
 ("Recruiting","Wed","Thank you for your interest","After careful consideration, we will not be progressing…"),
 ("Hiring Manager","Fri","Your application status","We regret to inform you that the position has been filled…"),
]
OFFER = ("People Team","Today","We're pleased to offer you the role 🎉","Congratulations! We'd love for you to join the team…")
def inbox(no_cls="no", extra=""):
    out = ['<div class="inbox" id="inbox" aria-hidden="true">']
    for i,(f,d,s,b) in enumerate(MAILS,1):
        out.append(f'<div class="mail {no_cls} m{i}"><div class="from"><span>{f}</span><span>{d}</span></div><div class="subj">{s}</div><div class="body">{b}</div></div>')
    f,d,s,b = OFFER
    out.append(f'<div class="mail m4"><span class="badge">New</span><div class="from"><span>{f}</span><span>{d}</span></div><div class="subj">{s}</div><div class="body">{b}</div></div>')
    out.append(extra + '</div>')
    return "\n  ".join(out)

import base64
PHOTO='data:image/jpeg;base64,'+base64.b64encode(open('dinma.jpg','rb').read()).decode()
def build(name, h1, inbox_html, css="", js=""):
    s = base.replace('PHOTO_SRC', PHOTO).replace('PROMPTS_URL','https://dinmaaniugbo.com/40-claude-prompts').replace('SOCIAL_LINKEDIN','https://www.linkedin.com/in/aniugbo-chidinma/').replace('SOCIAL_INSTAGRAM','https://www.instagram.com/dinmaaniugbo/').replace('SOCIAL_TIKTOK','https://www.tiktok.com/@dinmaaniugbo_').replace('<!--H1-->', h1).replace('<!--INBOX-->', inbox_html).replace('/*EXTRA_CSS*/', css).replace('<!--EXTRA_JS-->', js)
    open(name,'w').write(s)

# 1. Pattern + hover
build('1-pattern-hover.html', H1_STATIC, inbox(), css="""
/* V1: dotted-paper background + hover animations */
body{background-color:var(--paper);background-image:radial-gradient(rgba(20,33,61,.13) 1.1px,transparent 1.5px);background-size:22px 22px}
.hero{position:relative}
.mail{transition:transform .45s cubic-bezier(.2,.8,.2,1),box-shadow .3s}
.inbox:hover .m1{transform:rotate(-7deg) translate(-34px,-18px)}
.inbox:hover .m2{transform:rotate(6deg) translate(40px,-6px)}
.inbox:hover .m3{transform:rotate(-4deg) translate(-18px,6px)}
.inbox:hover .m4{transform:rotate(0) translateY(16px) scale(1.04);box-shadow:8px 8px 0 var(--hi),0 26px 46px -14px rgba(20,33,61,.45)}
.cta:hover{transform:translate(-2px,-2px);box-shadow:4px 4px 0 var(--hi)}
.cta.alt:hover{box-shadow:4px 4px 0 var(--ink)}
.cta span{transition:transform .2s}.cta:hover span{transform:translateX(4px)}
.helps li{transition:transform .2s,border-color .2s,background .2s}
.helps li:hover{transform:translateX(4px);border-color:var(--ink);background:#FFFBE0}
.photo{transition:transform .4s cubic-bezier(.2,.8,.2,1),box-shadow .4s}
.photo:hover{transform:rotate(0) scale(1.02);box-shadow:14px 14px 0 var(--hi)}
.mark{background-size:100% 100%;transition:background .3s}
.story{background-color:var(--sheet);background-image:none}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
""")

# 2. Animated cards: rejected -> offer loop
build('2-animated-cards.html', '<h1 class="three"><span class="ln">Stop getting</span> <span class="ln"><span class="strike">rejected</span> and start</span> <span class="ln"><span class="mark">getting hired!</span></span></h1>', inbox(no_cls="rej"), css="""
/* V2: inbox plays the story on a loop: rejections arrive and get struck out, then the offer lands */
@media (min-width:901px){
  .hero{grid-template-columns:1.25fr .75fr;gap:48px}
  h1.three{font-size:clamp(2.6rem,5vw,4.2rem)}
  h1.three .ln{display:block;white-space:nowrap}
}
.inbox{height:340px}
@media (max-width:520px){.inbox{width:80%;height:255px;margin-inline:auto}.inbox .mail{padding:10px 12px;border-radius:7px}.inbox .mail .subj{font-size:12.5px}.inbox .mail .body{font-size:11.5px}.inbox .mail .from{font-size:10.5px;margin-bottom:3px}.inbox .badge{font-size:9.5px;padding:2px 6px;margin-bottom:5px}.inbox .m2{top:48px}.inbox .m3{top:96px}.inbox .m4{top:150px}.rej::after{font-size:9.5px;right:12px;bottom:9px}}
.inbox .mail{opacity:0;transition:opacity .3s,transform .4s cubic-bezier(.2,.9,.3,1.25),background .3s}
.inbox .m1{transform:rotate(-3deg) translate(-8px,-30px)}
.inbox .m2{transform:rotate(2deg) translate(14px,-30px)}
.inbox .m3{transform:rotate(-1.5deg) translateY(-30px)}
.inbox .m4{transform:rotate(4deg) translateY(-50px) scale(1.04)}
.hero{overflow-x:clip}
.inbox .m1.in{opacity:1;transform:rotate(-3deg) translateX(-8px)}
.inbox .m2.in{opacity:1;transform:rotate(2deg) translateX(14px)}
.inbox .m3.in{opacity:1;transform:rotate(-1.5deg)}
.inbox .m4.in{opacity:1;transform:rotate(1.5deg)}
.rej .subj{background:linear-gradient(var(--stamp),var(--stamp)) no-repeat 0 58%/0% 2px;transition:background-size .35s ease,color .3s;display:inline}
.rej.x{background:#EEF1F7}
.rej.x .subj{background-size:100% 2px;color:var(--muted)}
.rej.x .body{color:#8A93AE}
.rej::after{content:"Rejected";position:absolute;right:16px;bottom:12px;font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--stamp);border:1.5px solid var(--stamp);border-radius:4px;padding:2px 6px;opacity:0;transform:scale(1.6) rotate(-8deg);transition:opacity .25s,transform .3s cubic-bezier(.3,1.6,.5,1)}
.rej.x::after{opacity:.85;transform:scale(1) rotate(-8deg)}
.m4.in{animation:glow 1.6s .5s ease-out}
@keyframes glow{0%{box-shadow:6px 6px 0 var(--hi),0 0 0 0 rgba(255,225,77,.9)}100%{box-shadow:6px 6px 0 var(--hi),0 0 0 22px rgba(255,225,77,0)}}
.inbox.out .mail{opacity:0!important;transition:opacity .5s}
""", js="""
<script>
(function(){
  var box = document.getElementById("inbox");
  var m = [1,2,3,4].map(function(i){ return box.querySelector(".m"+i); });

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce){ m.forEach(function(el,i){ el.classList.add("in"); if(i<3) el.classList.add("x"); }); return; }
  var timers = [];
  function at(ms, fn){ timers.push(setTimeout(fn, ms)); }
  function run(){
    box.classList.remove("out"); m.forEach(function(el){ el.classList.remove("in","x"); });
    [0,1,2].forEach(function(i){
      at(300 + i*800, function(){ m[i].classList.add("in"); });
      at(750 + i*800, function(){ m[i].classList.add("x"); });
    });
    at(2800, function(){ m[3].classList.add("in"); });
    at(6600, function(){ box.classList.add("out"); });
    at(7200, run);
  }
  run();
})();
</script>
""")

# 3. Rotating headline word
build('3-rotating-headline.html',
 '<h1>Stop getting <span class="strike">rejected</span> and start getting <span class="rot" aria-live="off"><span class="w on"><span class="mark">hired!</span></span><span class="w"><span class="mark">interviews!</span></span><span class="w"><span class="mark">offers!</span></span></span></h1>',
 inbox(), css="""
/* V3: the last word of the headline cycles hired → interviews → offers */
.rot{display:inline-grid;vertical-align:bottom;overflow:hidden;padding-bottom:.08em}
.rot .w{grid-area:1/1;opacity:0;transform:translateY(.6em);transition:opacity .45s,transform .55s cubic-bezier(.2,.9,.3,1.1)}
.rot .w.on{opacity:1;transform:none}
.rot .w.leave{opacity:0;transform:translateY(-.6em)}
.cta:hover{transform:translateY(-2px)}
@media (prefers-reduced-motion:reduce){.rot .w{transition:none}}
""", js="""
<script>
(function(){
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var words = document.querySelectorAll(".rot .w"), i = 0;
  setInterval(function(){
    var cur = words[i]; i = (i+1) % words.length; var nxt = words[i];
    cur.classList.remove("on"); cur.classList.add("leave");
    nxt.classList.remove("leave"); nxt.classList.add("on");
    setTimeout(function(){ cur.classList.remove("leave"); }, 600);
  }, 2200);
})();
</script>
""")
print("built")
