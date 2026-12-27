"""Independent historical test only. No joins to contemporary clubs.
https://rsssf.org/tablesf/fifa-wccYYYY.html (2010–16)
Marcelo Leme de Arruda (2010–13), Karel Stokkermans (2014 and 2016),
Ian King and Karel Stokkermans (2015). December day, first club, second
club and regulation outcome. All extra-time games count as draws.
"""
from datetime import date
from backtest import evaluate

groups = {
    'UEFA':'inter barcelona chelsea bayern madrid',
    'OFC':'hekari auckland',
    'CONCACAF':'pachuca monterrey cruz america',
    'CONMEBOL':'internacional santos corinthians mineiro lorenzo river nacional',
    'CAF':'mazembe esperance ahly raja tetouan setif sundowns',
    'AFC':'wahda seongnam kashiwa sadd hiroshima ulsan guangzhou sydney kashima jeonbuk'
}
events = {
    2010: ('wahda',"""
8 wahda hekari W
10 mazembe pachuca W
11 wahda seongnam L
14 internacional mazembe L
15 inter seongnam W
15 pachuca wahda D
18 internacional seongnam W
18 mazembe inter L"""),
    2011: ('kashiwa',"""
8 kashiwa auckland W
11 kashiwa monterrey D
11 esperance sadd L
14 kashiwa santos L
14 monterrey esperance W
15 sadd barcelona L
18 kashiwa sadd D
18 barcelona santos W"""),
    2012: ('hiroshima',"""
6 hiroshima auckland W
9 ulsan monterrey L
9 hiroshima ahly L
12 ahly corinthians L
12 hiroshima ulsan W
13 monterrey chelsea L
16 ahly monterrey L
16 corinthians chelsea W"""),
    2013: ('raja',"""
11 raja auckland W
14 guangzhou ahly W
14 raja monterrey D
17 guangzhou bayern L
18 raja mineiro W
18 ahly monterrey L
21 guangzhou mineiro L
21 bayern raja W"""),
    2014: ('tetouan',"""
10 tetouan auckland D
13 setif auckland L
13 cruz sydney D
16 madrid cruz W
17 lorenzo auckland D
17 setif sydney D
20 cruz auckland D
20 madrid lorenzo W"""),
    2015: ('hiroshima',"""
10 hiroshima auckland W
13 america guangzhou L
13 hiroshima mazembe W
16 hiroshima river L
16 america mazembe W
17 barcelona guangzhou W
20 hiroshima guangzhou W
20 river barcelona L"""),
    2016: ('kashima',"""
8 kashima auckland W
11 jeonbuk america L
11 kashima sundowns W
14 kashima nacional W
14 jeonbuk sundowns W
15 america madrid L
18 nacional america D
18 kashima madrid D""")
}

def independent():
    region = {club:group for group,names in groups.items() for club in names.split()}
    rows = []
    for year,(host,games) in events.items():
        for line in games.strip().splitlines():
            day,a,b,result = line.split()
            rows.append((date(year,12,int(day)),a,b,'LDW'.index(result)/2,45*((a==host)-(b==host))))
    assert len({(d,a,b) for d,a,b,*_ in rows})==len(rows)==56
    return evaluate(rows,region,dict(clubs=[],champions=[],qualifications=[]))
