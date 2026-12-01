src=open('index.src.html').read()
html=src.replace('/*DATA*/', open('data.js').read().replace('</','<\\/')).replace('SOCIAL_INSTAGRAM','https://www.instagram.com/dinmaaniugbo/')
assert 'SOCIAL_' not in html
open('index.html','w').write(html); print('built', len(html))
