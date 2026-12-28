"""Reviewed US professional fields; no sporting exchange between systems."""
SPECS={
 'usl_c':('USA.2','USL Championship',2,{'East':13,'West':12},'uslc','03-07','10-24',
  ['https://www.uslchampionship.com/news_article/show/1351433','https://www.uslchampionship.com/news_article/show/1351833']),
 'usl_1':('USA.3','USL League One',3,{'':17},'usl1','03-07','10-24',
  ['https://www.uslleagueone.com/layout_container/show_layout_tab?layout_container_id=126640429&page_node_id=4614679&tab_element_id=354383','https://www.uslleagueone.com/news_article/show/1369079']),
 'mlsnp':('USA.3.nextpro','MLS NEXT Pro',3,{'FR':7,'NE':8,'PC':7,'SE':8},'nextpro','02-27','09-20',
  ['https://www.mlsnextpro.com/news/mls-next-pro-s-fifth-season-kicks-off-february-27','https://www.mlsnextpro.com/news/mls-next-pro-introduces-play-in-round-for-2026-playoffs-x7835','https://www.mlsnextpro.com/news/mls-next-pro-announces-2023-schedule-and-new-playoffs-format'])
}
def field(db,start,source):
    code,title,tier,sizes,format,opens,closes,links=SPECS[source]
    clubs=[dict(c) for c in db.execute("""SELECT c.id,c.name,c.association,m.subgroup FROM uncontested m JOIN club c ON c.id=m.club_id
      WHERE m.start=? AND m.host='USA' AND m.competition=? AND m.edition='2026' ORDER BY c.id""",(start,source))]
    groups={g:[c['id'] for c in clubs if c['subgroup']==g] for g in sizes}
    assert {g:len(v) for g,v in groups.items()}==sizes
    assert len(clubs)==sum(sizes.values())==len({c['id'] for c in clubs})
    assert all(c['association']=='USA' or source=='mlsnp' and c['association']=='CAN' for c in clubs)
    for c in clubs: del c['subgroup']
    return dict(code=code,title=title,associationName='United States',season='2026',tier=tier,sourceCompetition=source,clubs=clubs,conferences=groups,
      rule=dict(calendar='summer',size=len(clubs),championship=format,opens=opens,closes=closes,order=['gd','gf','won'],provisional=True,**({'shootoutBonus':True} if source=='mlsnp' else {})),
      sources=links,note='Closed independent system. Verified I1 2026 registered field; January USL League One field reflects later Tormenta withdrawal and NEXT Pro changes are prospective. Individual matchdays and future membership projected; no verified opening scores for July, so ranking and awards deferred for that edition.')
