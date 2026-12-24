import json,re,os
root='D:/AgenticProProjects/neoryder-run29/'
here=root+'artifacts/mentor/texts/'
def save(name,d):
    json.dump(d,open(root+name,'w',encoding='utf8',newline='\n'),ensure_ascii=False,indent=2)
def lines(f): return [l for l in open(here+f,encoding='utf8').read().split('\n') if l.strip()]
def pair(l):
    a=l.split('|'); assert len(a)==2,l; return a
# --- respect
T=['obcy','swoj','uznanie','podziw','filar','legenda']; T3=['swoj','podziw','legenda']
pl={'tiers':[],'npcs':[],'greets':[],'conversations':[]}; en={'tiers':[],'npcs':[],'greets':[],'conversations':[]}
mode=None;n=None
for l in lines('respect.txt'):
    if l[0]=='@':
        w=l[1:].split(); mode=w[0]
        if mode in('npc','npc3'):
            n=w[1]; keys=T if mode=='npc' else T3; pl['npcs'].append({'id':n,'lines':{}}); en['npcs'].append({'id':n,'lines':{}}); k=0
        continue
    if mode=='tiers':
        i,lv,t,te,c,ce=l.split('|'); pl['tiers'].append({'id':i,'minLevel':int(lv),'title':t,'caption':c}); en['tiers'].append({'id':i,'title':te,'caption':ce})
    elif mode in('npc','npc3'):
        a,b=pair(l); pl['npcs'][-1]['lines'][keys[k]]=a; en['npcs'][-1]['lines'][keys[k]]=b; k+=1
    elif mode=='greets':
        t,i,a,b=l.split('|'); id_=f'{i}_{t}'; pl['greets'].append({'id':id_,'npc':i,'tier':t,'text':a}); en['greets'].append({'id':id_,'text':b})
    elif mode=='talks':
        if '|' not in l:
            t,i=l.split(); pl['conversations'].append({'id':i,'tier':t,'npcs':[],'lines':[]}); en['conversations'].append({'id':i,'lines':[]})
        else:
            i,a,b=l.split('|'); c=pl['conversations'][-1]
            if i not in c['npcs']: c['npcs'].append(i)
            c['lines'].append({'npc':i,'text':a}); en['conversations'][-1]['lines'].append({'text':b})
for x in pl['npcs']: assert len(x['lines']) in (3,6),x['id']
save('src/data/hub/respect.pl.json',pl); save('src/data/i18n/en/hub/respect.pl.json',en)
# --- mentor
pl={'npc':'seweryn','stages':[],'spells':{},'upgrade':[],'poor':[],'low':[]}; en={'stages':[],'spells':{},'upgrade':[],'poor':[],'low':[]}
for l in lines('mentor.txt'):
    if l[0]=='@':
        w=l[1:].split(); mode=w[0]; arg=w[1] if len(w)>1 else None; continue
    if mode=='stages':
        i,lv,a,b=l.split('|'); pl['stages'].append({'id':i,'minLevel':int(lv),'title':a,'memories':[],'idle':[]}); en['stages'].append({'id':i,'title':b,'memories':[],'idle':[]})
    elif mode in('memories','idle'):
        a,b=pair(l)
        for d,v in((pl,a),(en,b)): next(s for s in d['stages'] if s['id']==arg)[mode].append(v)
    elif mode in('buy','master'):
        i,a,b=l.split('|')
        for d,v in((pl,a),(en,b)): d['spells'].setdefault(i,{})[mode]=v
    else:
        a,b=pair(l); pl[mode].append(a); en[mode].append(b)
assert len(pl['spells'])==17 and all(len(v)==2 for v in pl['spells'].values())
save('src/data/hub/mentor.pl.json',pl); save('src/data/i18n/en/hub/mentor.pl.json',en)
print('ok')
