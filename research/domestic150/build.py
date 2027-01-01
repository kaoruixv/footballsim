"""Promote only explicitly reviewed, dated, uncontested complete fields.
All other source rows remain research, never synthetic opening participants.
"""
import argparse
import sys
sys.dont_write_bytecode = True
import hashlib
import json
import sqlite3
from reviews_extra import EXTRA
from reviews_regional import REGIONAL
from reviews_east_tur import EAST_TUR
from reviews_east_ukr import UKRAINE
import reviews_major  # registers additional reviewed fields
import mls
import north_america
import reviews_afc
import reviews_caf  # additional independently reviewed CAF fields

import reviews_afc_more
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
DB = ROOT / 'research/db150/FootballSim-1.5.0.sqlite'
OUT = ROOT / 'src/engine/club/domesticExpansion.json'
CHINA_ADMISSION = 'https://www.cfl-china.cn/zh/content/announcements/bRVz.html'
CHINA_EXCHANGE = 'https://resource.ttplus.cn/publish/app/data/2026/02/04/578670/share1.html'
SAUDI_TOP_OPEN = 'https://www.saff.com.sa/en/championship.php?id=333&round=0&week=1'
SAUDI_LOWER_OPEN = 'https://www.saff.com.sa/en/championship.php?id=334&round=0&week=1'
SAUDI_LOWER_FINAL = 'https://www.saff.com.sa/en/championship.php?id=334&round=33&week=0'
SAUDI_T3_DRAW = 'https://saff.com.sa/news.php?id=4192'
SAUDI_RULES = 'https://resources.saudi-pro-league.pulselive.com/saudi-pro-league/document/2025/12/16/f84fe428-0de8-4c67-960f-92d4becec022/25-26-SPL-Handbook-MASTER-EN-FV.-16122025-EN-.pdf'
SAUDI_TOP_JAN = ['Al Ahli Saudi FC', 'Al Ettifaq FC', 'Al Fateh', 'Al Fayha', 'Al Hazem', 'Al Hilal SFC', 'Al Ittihad Club', 'Al Khaleej', 'Al Kholood', 'Al Najma', 'Al Nassr FC', 'Al Okhdood', 'Al Qadsiah FC', 'Al Riyadh', 'Al Shabab FC', 'Al Taawoun FC', 'Damac FC', 'NEOM SC']
SAUDI_LOWER_JAN = ['Abha', 'Al-Adala', 'Al-Anwar', 'Al-Arabi', 'Al-Batin', 'Al-Bukiryah', 'Al-Draih', 'Al-Faysali', 'Al-Jabalain', 'Al-Jndal', 'Al-Jubail', "Al-Ra'ed", "Al-Ta'ee", 'Al-Ula', 'Al-Urooba', 'Al-Wahda', 'Al-Zlfe', 'Jeddah']
SAUDI_UP = ['Abha','Al-Draih','Al-Faysali']
SAUDI_DOWN = ['Al Najma','Al Okhdood','Damac FC']
SAUDI_LOWER_DOWN = ['Al-Arabi','Al-Batin','Al-Jubail']
SAUDI_LOWER_UP = ['Al Jeel Saudi Club','Al Saqer Saudi Club','Hajer Saudi Club']
SAUDI_TOP_JUL = sorted(set(SAUDI_TOP_JAN)-set(SAUDI_DOWN)|set(SAUDI_UP))
SAUDI_LOWER_JUL = sorted(set(SAUDI_LOWER_JAN)-set(SAUDI_UP)-set(SAUDI_LOWER_DOWN)|set(SAUDI_DOWN)|set(SAUDI_LOWER_UP))

def saudi(tier, names, date, sources):
    rule = {'calendar':'winter','size':18,'legs':2,'opens':'08-28' if tier==1 else '09-11','provisional':True}
    if tier==2:
        rule['promotion']={'to':'KSA.1','automatic':2,'playoff':4,'semiLegs':1,'homeFinal':True}
    return {'code':f'KSA.{tier}','title':'Saudi Pro League' if tier==1 else 'Saudi First Division League','associationName':'Saudi Arabia','expected':18,'rule':rule,'knownBy':date,'sources':sources,'reviewedNames':names,
        'note':'Registered league field; opening results unavailable, calendar and tiebreakers projected. Two direct promotions and one playoff winner. Tier 3 regional exchange held pending competition implementation and licence review.'}

BRA_FIELD = 'https://ge.globo.com/pi/futebol/noticia/2025/12/29/brasileirao-veja-os-156-clubes-das-series-a-b-c-e-d-em-2026.ghtml'
BRA_A = 'https://www.cbf.com.br/futebol-brasileiro/noticias/detalhes/competicoes-campeonato-brasileiro-serie-b/cbf-divulga-tabela-detalhada-das-primeiras-rodadas-do-brasileirao-2026'
BRA_B = 'https://www.cbf.com.br/futebol-brasileiro/noticias/undefined/portuguesa-x-parnahyba/cbf-divulga-documentos-tecnicos-do-brasileirao-da-serie-b-de-2026'
BRA_B_RULE = 'https://stcbfsiteprdimgbrs.blob.core.windows.net/img-site/cdn/REC_Brasileiro_Serie_B_2026_85d55b9f72.pdf'
BRA_TOP = ['Athletico Paranaense','Palmeiras','Chapecoense (SC)','Bahia','Internacional','Vitória','Vasco da Gama','Fluminense','Santos FC','São Paulo','Grêmio','Red Bull Bragantino','Corinthians','Mirassol','Flamengo','Cruzeiro','Atlético Mineiro','Remo (PA)','Botafogo','Coritiba (PR)']
BRA_SECOND = ['Náutico (PE)','Fortaleza','São Bernardo (SP)','Atlético Goianiense (GO)','Goiás (GO)','Operário Ferroviário (PR)','Criciúma (SC)','Vila Nova (GO)','América Mineiro (MG)','Avaí (SC)','Sport Recife','Athletic (MG)','Novorizontino (SP)','Ponte Preta (SP)','Juventude','Ceará','Cuiabá (MT)','Londrina (PR)','CRB (AL)','Botafogo-SP (SP)']

def brazil(tier):
    rule = {'calendar':'summer','size':20,'legs':2,'opens':'01-28' if tier==1 else '03-21','closes':'11-29' if tier==1 else '11-14','provisional':True,'order':['won','gd','gf','discipline'],'twoClubOrder':['won','gd','gf','headGd']}
    if tier==2:
        rule['promotion']={'to':'BRA.1','automatic':2,'playoff':4,'parallelPlayoff':True,'semiLegs':2,'higherSeed':'aggregate'}
    return {'code':f'BRA.{tier}','title':f'Campeonato Brasileiro Série {"A" if tier==1 else "B"}','associationName':'Brazil','expected':20,'rule':rule,'knownBy':'2025-12-29','sources':[BRA_FIELD,BRA_A] if tier==1 else [BRA_FIELD,BRA_B,BRA_B_RULE],'reviewedNames':BRA_TOP if tier==1 else BRA_SECOND,
        'note':'2026 entrants documented before January. Opening scores and detailed schedule unavailable; fixture dates and disciplinary tiebreakers provisional. The February 2026 Série B rule is projected from January (two direct and two separate two-leg playoff winners). Série C exchanges held pending format/feeder implementation.'}

REVIEW = {
    **EXTRA,
    **REGIONAL,
    **EAST_TUR,
    **UKRAINE,
    **{(start, source, '2026', ''):brazil(tier) for start in ('2026-01-01','2026-07-01') for tier, source in [(1,'bra_seriea'),(2,'conmebol_bra2')]},
    ('2026-01-01','ksa_pro','2025/26',''):saudi(1,SAUDI_TOP_JAN,'2025-08-30',[SAUDI_TOP_OPEN,SAUDI_RULES]),
    ('2026-01-01','ksa_t2','2025/26',''):saudi(2,SAUDI_LOWER_JAN,'2025-09-13',[SAUDI_LOWER_OPEN,SAUDI_RULES]),
    ('2026-07-01','ksa_pro','2026/27',''):saudi(1,SAUDI_TOP_JUL,'2026-05-23',[SAUDI_TOP_OPEN,SAUDI_LOWER_FINAL,SAUDI_RULES,'https://saff.com.sa/en/teams.php?id=1&season=26','https://en.wikipedia.org/wiki/2026%E2%80%9327_Saudi_Pro_League']),
    ('2026-07-01','ksa_t2','2026/27',''):saudi(2,SAUDI_LOWER_JUL,'2026-05-23',[SAUDI_LOWER_OPEN,SAUDI_LOWER_FINAL,SAUDI_T3_DRAW,'https://en.wikipedia.org/wiki/2026%E2%80%9327_Saudi_Pro_League']),
    ('2026-07-01', 'chn_csl', '2026', ''): {
        'code': 'CHN.1', 'title': 'Chinese Super League', 'associationName': 'China PR', 'expected': 16,
        'rule': {'calendar': 'summer', 'size': 16, 'legs': 2, 'opens': '03-06', 'provisional': True},
        'knownBy': '2026-03-06', 'sources': [CHINA_ADMISSION, 'https://www.cfl-china.cn/zh/content/news/fVRn.html', CHINA_EXCHANGE],
        'reviewedNames': ['Beijing Guoan', 'Chengdu Rongcheng FC', 'Chongqing Tonglianglong', 'Dalian Yingbo', 'Henan FC', 'Liaoning Tieren', 'Qingdao Hainiu', 'Qingdao West Coast', 'Shandong Taishan', 'Shanghai Port FC', 'Shanghai Shenhua FC', 'Shenzhen Peng City', 'Tianjin Jinmen Tiger', 'Wuhan Three Towns', 'Yunnan Yukun', 'Zhejiang FC'],
        'note': '2026 registered field confirmed before July. Missing opening scores; subsequent calendar/tiebreakers provisional. Two direct exchanges with League One.'
    },
    ('2026-07-01', 'chn_one', '2026', ''): {
        'code': 'CHN.2', 'title': 'China League One', 'associationName': 'China PR', 'expected': 16,
        'rule': {'calendar': 'summer', 'size': 16, 'legs': 2, 'opens': '03-14', 'closes': '11-07', 'provisional': True, 'promotion': {'to': 'CHN.1', 'automatic': 2}},
        'knownBy': '2026-02-28', 'sources': [CHINA_ADMISSION, 'https://news.southcn.com/node_041c82d55b/3de3d3b93e.shtml', 'https://qidian.sxtvs.com/timing/share/content/10716800', CHINA_EXCHANGE],
        'reviewedNames': ['Changchun Yatai', "Dalian K'un City", 'Foshan Nanshi', 'Guangdong GZ-Power', 'Guangxi Hengchen', 'Jiangxi Dingnan United', 'Meizhou Hakka', 'Nanjing City', 'Nantong Zhiyun', 'Shaanxi Union', 'Shanghai Jiading Huilong', 'Shenzhen Juniors', 'Shijiazhuang Gongfu', 'Suzhou Dongwu', 'Wuxi Wugo', 'Yanbian Longding'],
        'aliases': {'Shanghai Jiading Huilong': 'Ningbo FC'},
        'note': '2026 registered field confirmed before July. Ningbo retains the Shanghai Jiading identity. Tier 3 exchanges held until grouped playoff, reserve and feeder rules are implemented; no invented relegation.'
    },
    ('2026-07-01', 'png_psl', '2026', ''): {
        'code': 'PNG.1', 'title': 'Papua New Guinea Premier Soccer League',
        'associationName': 'Papua New Guinea', 'expected': 12,
        'rule': {'calendar': 'summer', 'size': 12, 'legs': 2, 'provisional': True},
        'sources': ['https://rsssf.org/tablesp/png2026.html'],
        'note': '22-match league; opening scores and direct feeder pathway unavailable. Retain field without inferring promotions; calendar slots and tiebreakers provisional.'
    }
}

def dump(path, data, check):
    value = json.dumps(data, ensure_ascii=False, indent=2, sort_keys=True) + '\n'
    if check:
        assert path.read_text() == value, f'Non-reproducible {path}'
    else:
        path.write_text(value)


def main(check):
    db = sqlite3.connect(f'{DB.as_uri()}?mode=ro', uri=True)
    db.row_factory = sqlite3.Row
    rows = db.execute('''SELECT start, host, tier, role, competition, edition, subgroup,
        count(*) AS total, sum(baseline) AS baseline, sum(dated) AS dated
        FROM uncontested GROUP BY 1,2,3,4,5,6,7 ORDER BY 1,2,3,4,5,6,7''').fetchall()
    active = {start: {} for start in ('2026-01-01', '2026-07-01')}
    report = []
    for row in rows:
        item = dict(row)
        key = tuple(row[k] for k in ('start','competition','edition','subgroup'))
        review = REVIEW.get(key)
        if review:
            additions = review.get('membershipAdditions', [])
            supplemental = review.get('supplementalClubs', [])
            exclusions=review.get('membershipExclusions', [])
            handoff=review.get('handoffClubs', [])
            assert row['total'] + len(additions) + len(supplemental) + len(handoff) - len(exclusions) == review['expected'] and row['role'] == review.get('sourceRole',review.get('role','league')), (key,dict(row),review['expected'],review.get('role'),len(handoff),len(exclusions))
            assert row['tier'] == review['code'].split('.')[1]
            # Explicit pre-anchor document review can upgrade a retrospective field,
            # only if every identity matches the complete independently reviewed list.
            view = 'uncontested' if review.get('reviewedNames') else 'dated_membership'
            clubs = [dict(c) for c in db.execute(f'''SELECT club.id, name, association FROM {view} m
                JOIN club ON club.id=m.club_id WHERE m.start=? AND competition=? AND edition=? AND subgroup=? ORDER BY club.id''', key)]
            assert set(exclusions)<= {c['id'] for c in clubs}
            clubs=[c for c in clubs if c['id'] not in exclusions]
            for id in additions:
                club = db.execute('SELECT id,name,association FROM club WHERE id=?',(id,)).fetchone()
                assert club is not None and club['association'] == row['host'] and id not in {c['id'] for c in clubs}
                clubs.append(dict(club))
            for club in handoff:
                assert club['association']==row['host'] and club['sourceCommit'] and not db.execute('SELECT 1 FROM club WHERE id=?',(club['id'],)).fetchone()
                clubs.append({k:club[k] for k in ('id','name','association')})
            for club in supplemental:
                assert club['association']==row['host'] and club['source'] and club['reason']
                assert hashlib.sha256(('footballsim-global-v1:'+club['seed']).encode()).hexdigest()[:20]==club['id']
                assert not db.execute('SELECT 1 FROM club WHERE id=? OR (association=? AND name=?)',(club['id'],club['association'],club['name'])).fetchone()
                clubs.append({k:club[k] for k in ('id','name','association')})
            clubs.sort(key=lambda c:c['id'])
            if review.get('reviewedNames'):
                assert review['knownBy'] <= row['start']
                assert sorted(c['name'] for c in clubs) == sorted(review['reviewedNames'])
                for club in clubs:
                    club['name'] = review.get('aliases', {}).get(club['name'],club['name'])
            else:
                assert row['dated'] == row['total']
            for club in clubs:
                target=review.get('membershipRedirects',{}).get(club['id'])
                if target:
                    canonical=db.execute('SELECT id,name,association FROM club WHERE id=?',(target,)).fetchone()
                    assert canonical and canonical['association']==club['association']
                    club.update(dict(canonical))
            clubs.sort(key=lambda c:c['id'])
            assert len(clubs) == len({c['id'] for c in clubs}) == review['expected']
            assert all(c['association'] == row['host'] or (review['code']=='SUI.4.3' and c['association']=='LIE' and c['name']=='FC USV Eschen/Mauren') or (review['code']=='MAS.1' and c['association']=='BRU' and c['name']=='DPMM') for c in clubs)
            active[row['start']][review['code']] = {**{k:v for k,v in review.items() if k not in ('reviewedNames','aliases','seasonOverride','sourceRole')}, 'sourceCompetition': row['competition'], 'season': review.get('seasonOverride',row['edition'][:4]+'-'+row['edition'][-2:] if '/' in row['edition'] else row['edition']), 'tier': int(row['tier']), 'clubs': clubs}
            if review['code']=='MEX.1' and row['start']=='2026-01-01':
                byname={c['name']:c['id'] for c in clubs}
                table=[]
                for line in (HERE/'mexico-opening.tsv').read_text().splitlines():
                    if line.startswith('#'): continue
                    name,*stats=line.split('\t')
                    w,d,l,gf,ga,pts=map(int,stats)
                    assert w+d+l==17 and pts==3*w+d
                    table.append(dict(club=byname[name],rank=len(table)+1,played=17,won=w,drawn=d,lost=l,gf=gf,ga=ga,gd=gf-ga,points=pts))
                assert len(table)==len({r['club'] for r in table})==18
                assert sum(r['gf'] for r in table)==sum(r['ga'] for r in table)
                assert sum(r['won'] for r in table)==sum(r['lost'] for r in table)
                active[row['start']][review['code']]['openingTable']=table
                active[row['start']][review['code']]['openingChampion']=byname['Deportivo Toluca FC']
            if review['code']=='FIJ.1':
                byname={c['name']:c['id'] for c in clubs}
                results=[]
                for line in (HERE/'fiji-results.tsv').read_text().splitlines():
                    if line.startswith('#'): continue
                    rd,date,home,away,hg,ag=line.split('\t')
                    assert date<row['start'] and home!=away
                    results.append(dict(id=hashlib.sha256(f"FIJ.1/{date}/{home}/{away}".encode()).hexdigest()[:20],date=date,home=byname[home],away=byname[away],hg=int(hg),ag=int(ag),counts=True,round=int(rd)))
                assert len(results)==55 and len({(g['home'],g['away']) for g in results})==55
                assert all(sum(c['id'] in (g['home'],g['away']) for g in results)==11 for c in clubs)
                active[row['start']][review['code']]['results']=results
            if review['code']=='CAN.1' and row['start']=='2026-07-01':
                byname={c['name']:c['id'] for c in clubs}
                results=[]
                for line in (HERE/'cpl-results.tsv').read_text().splitlines():
                    if line.startswith('#'): continue
                    date,home,away,hg,ag=line.split('\t')
                    assert date<row['start'] and home!=away
                    results.append(dict(id=hashlib.sha256(f"CAN.1/{date}/{home}/{away}".encode()).hexdigest()[:20],date=date,home=byname[home],away=byname[away],hg=int(hg),ag=int(ag),counts=True))
                assert len(results)==40 and len({g['id'] for g in results})==40
                assert all(sum((q['home'],q['away'])==(g['home'],g['away']) for q in results)<=2 for g in results)
                active[row['start']][review['code']]['results']=results
            item['decision'] = 'runtime-reviewed-partial'
        elif row['competition']=='mls' and row['host']=='USA' and row['edition']=='2026':
            assert row['total']==15 and row['subgroup'] in ('East','West')
            active[row['start']]['USA.1']=mls.field(db,row['start'])
            item['decision']='runtime-reviewed-combined'
        elif row['host']=='USA' and row['competition'] in north_america.SPECS and row['edition']=='2026':
            f=north_america.field(db,row['start'],row['competition'])
            active[row['start']][f['code']]=f
            item['decision']='runtime-reviewed-combined'
        elif row['baseline'] == row['total']:
            item['decision'] = 'existing-baseline'
        elif row['dated'] < row['total']:
            item['decision'] = 'hold-dated-membership'
        else:
            item['decision'] = 'hold-format-eligibility-review'
        report.append(item)
    assert sum(len(v) for v in active.values()) == len(REVIEW)+8
    # Both independently reviewed geographic groups constitute one competition.
    china = active['2026-07-01']
    north, south = (china.pop('CHN.3.' + group) for group in ('1', '2'))
    assert north['sourceCompetition'] == south['sourceCompetition'] == 'chn_two'
    assert not ({c['id'] for c in north['clubs']} & {c['id'] for c in south['clubs']})
    china['CHN.3'] = {**north, 'code': 'CHN.3', 'expected': 24,
        'clubs': north['clubs'] + south['clubs'],
        'rule': {**north['rule'], 'size': 24,
                 'regionalGroups': [[c['id'] for c in group['clubs']] for group in (north, south)]}}
    dump(OUT, active, check)
    dump(HERE / 'activation-report.json', report, check)
    print('Fields:', len(report), 'decisions:', {d: sum(r['decision']==d for r in report) for d in sorted({r['decision'] for r in report})})

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true')
    main(parser.parse_args().check)
