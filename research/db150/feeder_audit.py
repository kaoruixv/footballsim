"""Read-only feeder review. Include missing dates without copying teams across starts."""
import csv
import json
import sqlite3
from pathlib import Path

HERE = Path(__file__).resolve().parent


def audit(db):
    notes = json.loads((HERE/'feeder-notes.json').read_text())
    exceptions = {(n['competition'],n['start'],n['subgroup']):n for n in notes}
    assert len(notes)==len(exceptions)
    groups = db.execute("""
        WITH feeder AS (
          SELECT start,host,coalesce(tier,'') tier,competition,subgroup,
                 count(DISTINCT club_id) records,
                 count(DISTINCT CASE WHEN dated THEN club_id END) dated
          FROM membership WHERE role='feeder' GROUP BY 1,2,3,4,5
        ), scope AS (SELECT DISTINCT host,tier,competition,subgroup FROM feeder),
        anchors AS (SELECT DISTINCT start FROM snapshot)
        SELECT host,tier,competition,subgroup,start,coalesce(records,0),coalesce(dated,0)
        FROM scope CROSS JOIN anchors LEFT JOIN feeder USING(host,tier,competition,subgroup,start)
        ORDER BY host,tier,competition,subgroup,start
    """)
    with (HERE/'feeder-audit.csv').open('w') as stream:
        w = csv.writer(stream,lineterminator='\n')
        w.writerow(['host','tier','competition','subgroup','start','linked','dated','undated',
                    'reported_places','unlinked_places','review','source'])
        for host,tier,competition,group,start,n,k in groups:
            note = exceptions.pop((competition,start,group),None)
            action = 'review field and eligibility' if n else 'no matching group at this start, check format'
            seats,unlinked,url = '','',''
            if note:
                assert note['expected_links']==n and note['field_size']>=n
                seats = note['field_size']
                unlinked = seats-n
                url = note['source']
                action = note['action']
            assert start in ('2026-01-01','2026-07-01') and 0<=k<=n
            w.writerow((host,tier,competition,group,start,n,k,n-k,seats,unlinked,action,url))
    assert not exceptions


if __name__=='__main__':
    db=sqlite3.connect((HERE/'FootballSim-1.5.0.sqlite').as_uri()+'?mode=ro',uri=True)
    audit(db)
