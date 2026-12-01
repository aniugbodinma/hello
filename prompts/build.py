import sys
HEROES = {
'1-strip': ('''<section class="hero wrap h1v">
  <span class="tag">Free resource</span>
  <h1>40 Claude prompts to land a job paying <span class="mark">$10K–$300K</span></h1>
  <p class="lede">Find high-paying roles, fix your CV, get interviews, network smarter and negotiate stronger offers.</p>
  <ol class="steps" aria-label="How to use"><li><b>1</b><span>Pick a section</span></li><li><b>2</b><span>Copy a prompt</span></li><li><b>3</b><span>Paste into Claude and replace the <span class="ph">[brackets]</span></span></li></ol>
</section>''', '''
.h1v{padding-block:40px 28px}
.h1v h1{font-size:clamp(1.9rem,3.6vw,2.7rem);max-width:22ch;margin:14px 0 10px}
.h1v .lede{font-size:1.05rem;margin-bottom:22px}
.steps{list-style:none;padding:0;margin:0;display:flex;align-items:center;gap:8px 14px;flex-wrap:wrap;font-size:15px;color:var(--muted)}
.steps li{display:flex;align-items:center;gap:8px;cursor:default}
.steps li+li::before{content:"→";color:#B4BCD0;margin-right:6px}
.steps b{font-family:var(--display);font-weight:800;font-size:15px;color:var(--ink);background:var(--hi);width:22px;height:22px;border-radius:50%;display:grid;place-items:center;flex:none}
.steps .ph{font-size:.85em}
@media (max-width:640px){.steps{flex-direction:column;align-items:flex-start;gap:8px}.steps li+li::before{display:none}}
'''),
'2-split': ('''<section class="hero wrap h2v">
  <div>
    <span class="tag">Free resource</span>
    <h1>40 Claude prompts to land a job paying <span class="mark">$10K–$300K</span></h1>
    <p class="lede">Find high-paying roles, fix your CV, get interviews, network smarter<br class="web"> and negotiate stronger offers.</p>
  </div>
  <div class="howcard"><p class="howh">How to use</p><ol><li>Pick a section below</li><li>Click <strong>Copy prompt</strong></li><li>Paste it into your AI tool and replace the <span class="ph">[brackets]</span> with your details</li></ol></div>
</section>''', '''
.h2v{display:grid;grid-template-columns:1.4fr 1fr;gap:40px;align-items:center;padding-block:40px 32px}
.h2v h1{font-size:clamp(1.9rem,3.4vw,2.6rem);margin:14px 0 10px}
.h2v .lede{font-size:1.05rem;margin:0;max-width:none}
.h2v br.web{display:none}
@media (min-width:861px){.h2v br.web{display:inline}}
.howcard{background:var(--sheet);border:1px solid var(--rule);border-radius:8px;padding:18px 20px}
.howh{margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}
.howcard ol{margin:0;padding-left:20px;display:grid;gap:6px;font-size:15px;color:var(--ink-2)}
@media (max-width:860px){.h2v{grid-template-columns:1fr;gap:20px}}
'''),
'3-minimal': ('''<section class="hero wrap h3v">
  <span class="tag">Free resource</span>
  <h1>40 Claude prompts to land a job paying <span class="mark">$10K–$300K</span></h1>
  <p class="tip"><b>How to use:</b> pick a section, copy a prompt, then replace the <span class="ph">[brackets]</span> with your own CV, LinkedIn or job details.</p>
</section>''', '''
.h3v{padding-block:36px 24px;text-align:center}
.h3v h1{font-size:clamp(1.8rem,3.4vw,2.5rem);max-width:24ch;margin:14px auto 14px}
.tip{display:inline-block;margin:0;font-size:14.5px;color:var(--ink-2);background:var(--sheet);border:1px solid var(--rule);border-radius:8px;padding:10px 16px;max-width:100%}
.h3v + .filters .chips{justify-content:center}
'''),
}
src=open('index.src.html').read().replace('/*DATA*/', open('data.js').read().replace('</','<\\/')).replace('SOCIAL_LINKEDIN','https://www.linkedin.com/in/aniugbo-chidinma/').replace('SOCIAL_INSTAGRAM','https://www.instagram.com/dinmaaniugbo/').replace('SOCIAL_TIKTOK','https://www.tiktok.com/@dinmaaniugbo_')
assert 'SOCIAL_' not in src
which = sys.argv[1:] or list(HEROES)
for k in which:
    html, css = HEROES[k]
    open(f'hero-{k}.html','w').write(src.replace('<!--HERO-->', html).replace('/*HERO_CSS*/', css))
print('built', which)
