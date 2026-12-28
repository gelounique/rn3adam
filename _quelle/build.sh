#!/bin/bash
# baut site/ (index.html, assets/adam.js)
set -e; cd "$(dirname "$0")"; V=${1:-1}
(npx esbuild src/main.js --bundle --minify --format=iife --target=es2020 --outfile=../assets/adam.js 2>&1 | tail -3)
python3 - "$V" <<'P'
import sys,json
s=open('index.src.html').read(); u='https://rn3adam.uniquebaby.de/'
offer=lambda n,d:{"@type":"Offer","itemOffered":{"@type":"Service","name":n,"description":d}}
ld={"@context":"https://schema.org","@graph":[{"@type":"WebPage","@id":u+"#page","url":u,"name":"rn3adam – Mix & Mastering online buchen","inLanguage":"de-DE","isPartOf":{"@type":"WebSite","name":"UNIQUEBABY","url":"https://uniquebaby.de/"},"mainEntity":{"@id":u+"#service"}},
{"@type":"Person","@id":u+"#adam","name":"Adam","alternateName":"rn3adam","jobTitle":"Mix- und Mastering-Engineer","url":u,"memberOf":{"@type":"Organization","name":"UNIQUEBABY","url":"https://uniquebaby.de/"}},
{"@type":"Service","@id":u+"#service","name":"Mix & Mastering von rn3adam","serviceType":"Mixing und Mastering","provider":{"@id":u+"#adam"},"url":u+"#session","hasOfferCatalog":{"@type":"OfferCatalog","name":"Leistungen","itemListElement":[offer("Vocal-Mix","Vocals auf einen fertigen Beat mischen"),offer("Song-Mix","Mix aus allen Einzelspuren"),offer("Stem-Mastering","Mastering aus Gruppen wie Drums, Bass und Vocals"),offer("Mastering","Mastering eines fertigen Stereo-Mixes")]}}]}
open('../index.html','w').write(s.replace('@@V',sys.argv[1]).replace('@@LD',json.dumps(ld,ensure_ascii=False)))
P
ls -la ../assets/adam.js ../index.html
