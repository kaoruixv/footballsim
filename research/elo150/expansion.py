"""Exact I3 field joins for the 416c0dbc opening gaps. Strength only."""
from datetime import date
from functools import lru_cache
import json
from subprocess import check_output

revision = '416c0dbcad3940c63c7b45a9c937b7b799b0c01c'
starts = ('2026-01-01','2026-07-01')

@lru_cache(None)
def payload(name, commit=revision):
    return json.loads(check_output(['git','show',commit+':src/engine/club/'+name+'.json']))

def openings():
    """Use the source league once, even if a cup or championship also lists the club."""
    fields = payload('domesticExpansion')
    nz = payload('newZealand')['fields']
    baseline = payload('eloGlobalV9')
    locks = payload('eloRatingsV8')
    gaps = {}
    for col,start in enumerate(starts):
        for code,field in (fields[start] | nz[start]).items():
            if code=='NZL.1':
                continue
            for club in field['clubs']:
                i = club['id']
                if i in locks or baseline.get(i,[None,None])[col] is not None:
                    continue
                if code=='NZL.Cup' and i!=payload('newZealand')['newCupIdentity']['club_id']:
                    continue
                assert (start,i) not in gaps and field['sources']
                gaps[start,i] = (code,field,club)
    assert [sum(s==start for s,i in gaps) for start in starts]==[423,71]
    return gaps

def prior_fields(history):
    result = {}
    for key,(code,field,club) in openings().items():
        start,_ = key
        host = code[:3]
        tier = field['tier']

        if host=='USA' or (host=='NZL' and (start==starts[0] or code=='NZL.Cup')):
            # Prospective US and retrospective NZ fields cannot prove January
            # entry. Use only independently reviewed participation or announcements.
            item = history.get(club['name'],history[code])
            assert item['pool'].startswith(host+'.') and item['detail']
            assert club['name'] in item['clubs'] and item['sources']
            assert all(u.startswith('https://') for u in item['sources'])
            known = item['known']
            tier = item['depth']
            ref = item['pool']
        elif host=='NZL':
            # The OFC handoff confirms the five July feeder rosters by the cutoff.
            assert code.startswith('NZL.3.') and 'July opening membership' in field['note']
            known = '2026-06-30'
            ref = code
        else:
            known = field['knownBy']
            ref = code
        assert date.fromisoformat(known)<date.fromisoformat(start)
        assert isinstance(tier,int) and 1<=tier<=5
        result[key] = (host,tier,ref,known)
    return result
