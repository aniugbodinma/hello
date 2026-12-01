# Main page = option 2 + chosen shape style (+ chosen success animation when picked).
import style_variants as ST, success_variants as SV, sys
STYLE = 'bold'; ANIM = 'envelope'
h = open('2-animated-cards.html').read()
if ANIM: h = SV.apply(h, ANIM)
else: h = h.replace('<div class="anim" aria-hidden="true"><!--ANIM_HTML--></div>','').replace('/*ANIM_CSS*/','')
h = ST.apply(h, STYLE)
h = h.replace('<meta name="description"','<meta property="og:title" content="Stop getting rejected and start getting hired">\n<meta property="og:description" content="Join the waitlist and get 40 free Claude prompts to help you find jobs, make your CV unrejectable and prepare for interviews.">\n<meta name="description"',1)
assert 'SOCIAL_' not in h and 'PROMPTS_URL' not in h
open('../index.html','w').write(h); print('main built', STYLE, ANIM)
