# Three consistent shape systems applied to the whole page via one override block each.
S = {}
S['sharp'] = dict(name="Sharp & editorial", css='''
/* STYLE: sharp — 3px corners everywhere, hard offset shadow on every button hover */
.tag,.cta,.connect-btn,.menu,.menu a,.mail,.badge,.helps li,.photo,.photo img,dialog,.modal,input,form button,.bonus,.close{border-radius:3px!important}
.cta,.connect-btn,form button{border:1.5px solid var(--ink)}
.cta,.connect-btn,form button{transition:transform .15s,box-shadow .15s,background .15s}
.cta:hover,.connect-btn:hover,form button:hover{transform:translate(-2px,-2px);box-shadow:4px 4px 0 var(--hi)}
.cta.alt:hover,.connect-btn:hover{box-shadow:4px 4px 0 var(--ink)}
.connect-btn:hover{background:var(--hi)}
.close{border:1.5px solid var(--rule)}
''')
S['soft'] = dict(name="Soft & rounded", css='''
/* STYLE: soft — pill buttons and tags, 14px cards, soft shadows, no hard offsets */
.tag,.cta,.connect-btn,form button,.badge{border-radius:999px!important}
.tag{transform:none;padding:5px 12px}
.mail,.helps li,.photo,.photo img,.menu,dialog,.modal,input,.bonus{border-radius:14px!important}
.menu a{border-radius:10px}
.cta,.connect-btn,form button{transition:transform .2s,box-shadow .2s,background .2s}
.cta:hover,form button:hover{transform:translateY(-2px);box-shadow:0 10px 24px -8px rgba(20,33,61,.45)}
.cta.alt:hover{box-shadow:0 10px 24px -8px rgba(200,160,0,.55)}
.connect-btn:hover{background:var(--hi);transform:translateY(-1px);box-shadow:0 8px 18px -8px rgba(20,33,61,.35)}
.m4{box-shadow:0 0 0 4px rgba(255,225,77,.55),0 18px 36px -14px rgba(20,33,61,.4)!important}
.photo{box-shadow:0 24px 50px -24px rgba(20,33,61,.45)!important}
.menu{box-shadow:0 18px 40px -16px rgba(20,33,61,.35)!important}
''')
S['bold'] = dict(name="Bold outlined", css='''
/* STYLE: 8px corners everywhere; buttons are flat with an outline, and a hard shadow appears only on hover */
.tag,.cta,.connect-btn,.menu,.mail,.badge,.helps li,.photo,.photo img,dialog,.modal,input,form button,.bonus{border-radius:8px!important}
.menu a{border-radius:6px}
.tag{transform:none;color:var(--mint)!important;border-color:var(--mint)!important;background:rgba(31,157,107,.08)}
.cta,.connect-btn,form button{border:2px solid var(--ink);box-shadow:none;transition:transform .15s,box-shadow .15s,background .15s}
.cta:hover,.connect-btn:hover,form button:hover{transform:translate(-2px,-2px);box-shadow:4px 4px 0 var(--hi)}
.cta.alt:hover,.connect-btn:hover{box-shadow:4px 4px 0 var(--ink)}
.cta:active,.connect-btn:active,form button:active{transform:none;box-shadow:none}
.connect-btn:hover{background:var(--hi)}
.mail{border-width:1.5px}
.helps li{border:1.5px solid var(--ink)}
dialog{border:2px solid var(--ink)!important;box-shadow:8px 8px 0 var(--hi),0 30px 80px -20px rgba(20,33,61,.5)!important}
.close{border:1.5px solid var(--ink)}
''')
def apply(html, key):
    return html.replace('</style>', S[key]['css'] + '\n</style>', 1)
if __name__ == "__main__":
    import success_variants as SV
    src = SV.apply(open('2-animated-cards.html').read(), 'stamp')
    for i,k in enumerate(['sharp','soft','bold'],1):
        open(f'style-{i}-{k}.html','w').write(apply(src, k))
    print('ok')
