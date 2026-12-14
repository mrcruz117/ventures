s=open('app.html').read()
s=s.replace('/*ENGINE*/',open('engine.js').read()).replace('/*AIRPORTS*/',open('airports.json').read())
open('index.html','w').write(s)
