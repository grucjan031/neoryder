#!/bin/bash
# Generuje splasharty Codexem, po jednym (równoległe zlecenia mieszają pliki). Gotowe pomija, więc można wznawiać.
#   bash tools/splash/generate.sh [filtr]      wynik: artifacts/icons/splash/splash-NN-*.png
# Wzory stylu: artifacts/icons/splash/ref/{styl,obsada,wrogowie,bossowie,kurier}.jpg
cd "$(dirname "$0")/../.." || exit 1
OUT=artifacts/icons/splash; BRIDGE="$HOME/.claude/skills/zespol/scripts/bridge.py"; fail=0
python -B tools/splash/prompts.py > $OUT/prompts.json
for id in $(python -c "import json;print(' '.join(json.load(open('$OUT/prompts.json',encoding='utf8'))))" | tr -d '\r'); do
  [[ -n "$1" && ! "$id" =~ $1 ]] && continue
  f=$OUT/$id.png; [ -s "$f" ] && continue; grep -qx "$id" $OUT/odrzucone.txt 2>/dev/null && continue
  refs=$(python -c "import json,sys;print(' '.join('--ref $OUT/ref/%s.jpg'%r for r in json.load(open('$OUT/prompts.json',encoding='utf8'))[sys.argv[1]]['refs']))" "$id" | tr -d '\r')
  r=$(python -c "import json,sys;sys.stdout.reconfigure(encoding='utf8');print(json.load(open('$OUT/prompts.json',encoding='utf8'))[sys.argv[1]]['prompt'])" "$id" | python "$BRIDGE" image --out "$(pwd -W)/$f" $refs)
  if [ -s "$f" ]; then fail=0; echo "ok $id $(date +%H:%M)"
  elif echo "$r" | grep -qiE "safety|blocked"; then echo "ODRZUCONY $id"; echo "$id" >> $OUT/odrzucone.txt
  else fail=$((fail+1)); echo "BŁĄD $id $(echo "$r" | head -c 400)"; [ $fail -ge 2 ] && exit 1; fi
done; echo gotowe
