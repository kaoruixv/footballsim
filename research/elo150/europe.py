"""Prior league panels. No team admission or automatic cross-edition ID substitution."""
import csv
from collections import defaultdict
from registers import scores, EARLY, LATE

def prior_tables(path):
    panels = defaultdict(list)
    with path.open() as f:
        for row in csv.DictReader(f):
            panels[row['start'],row['pool']].append(row)
    form = {}
    for (start,pool),rows in panels.items():
        host,depth,_ = pool.split('.')
        url, = {r['url'] for r in rows}
        assert url.startswith('https://') and all(int(r['line'])>0 for r in rows)
        calendar = '/calendario?' in url and host=='ESP' and '2025-2026' in url
        assert len({r['line'] for r in rows})==len(rows) or calendar
        assert start in ('2026-01-01','2026-07-01')
        early = start=='2026-01-01'
        autumn = pool=='CZE.4.B' and url.endswith('/a_program_usti_08112025.pdf#page=4')
        if early:
            assert autumn or calendar or '2024' in url or host=='FRA' or (host in ('RUS','NOR') and '2025' in url) or (host=='HUN' and url.endswith('/13.html'))
        table = [(r['id'] or None, int(r['wins']), int(r['draws']), int(r['losses'])) for r in rows]
        expected = (4 if host=='BIH' and depth=='1' else 3 if host=='CRO' and depth=='2' else 2)*(len(table)-1)
        for _,w,d,l in table:
            if autumn:
                assert early and len(table)==16 and w+d+l==13
            elif calendar:
                assert early and 6<=w+d+l<=19
            elif host=='HUN' and early:
                assert 6<=w+d+l<=13
            else:
                assert expected-2<=w+d+l<=expected
        for i,(games,z,_) in scores(table):
            assert (start,i) not in form
            form[start,i] = (pool,games,z,EARLY if early else LATE)
    return form
