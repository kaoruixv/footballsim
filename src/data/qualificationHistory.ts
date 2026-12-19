// Historical outcomes for the outstanding cases identified in docs/qualifying-audit.md.
// These describe the recorded competition even when a player changes its outcome.
const worldCupNotes: Record<number, Record<string, string>> = {
  1958: {
    indonesia: 'Taiwan withdrew before playing. Indonesia received the first-round walkover and then eliminated China.',
    egypt: 'Cyprus withdrew before kickoff. Egypt received a first-round walkover.',
    sudan: 'Egypt withdrew in round two. Sudan advanced without playing that tie.',
    israel: 'Turkey withdrew before round one, Indonesia before round two and Sudan before the final tie. Earlier rounds stood. Israel had to play a European runner-up.',
    wales: 'Drawn from the European runners-up, Wales beat Israel 2–0 in both playoff legs to earn the finals place.',
  },
  1966: {
    north_korea: 'The African withdrawals took effect in August–October 1964 before kickoff. South Africa was suspended on 8 October. South Korea withdrew on 2 August 1965. North Korea earned the place by beating Australia twice.',
  },
  1974: { dr_congo: 'Morocco withdrew from the final fixture on 23 December 1973. Earlier results stood. Zaire received a 2–0 award and had already secured qualification.' },
  1986: {
    iraq: 'Lebanon withdrew after its fourth game in March 1985. All four results were annulled. Iraq won the reduced group.',
    bahrain: 'Iran was excluded before its first match for refusing neutral home venues. Bahrain won the resulting two-team group against South Yemen.',
  },
  1990: { algeria: 'Libya withdrew on 14 May 1989. Its played loss to Ivory Coast and awarded loss to Algeria were annulled. Algeria won the reduced group.' },
  1994: {
    togo: 'Sierra Leone withdrew before group play. Togo took its qualifying place.',
    south_africa: 'São Tomé and Príncipe withdrew before group play. South Africa took its place.',
    benin: 'Malawi withdrew before group play. Benin took its place.',
    namibia: 'Burkina Faso withdrew before group play. Namibia took its place.',
  },
  1998: { sierra_leone: 'Burundi won both preliminary legs 1–0 in June 1996, then withdrew. The scores stood and Sierra Leone took its Group 5 place.' },
  2002: { south_africa: 'Guinea was excluded on 19 March 2001. Its three group results were annulled. South Africa qualified by winning the reduced group.' },
  2006: { laos: 'Guam and Nepal both withdrew before playing their preliminary tie. Laos lost to Sri Lanka on aggregate and took the vacant group-stage berth as best loser.' },
  2010: {
    morocco: 'Ethiopia was excluded on 12 September 2008. All four of its results were annulled. Morocco advanced as group winner.',
    rwanda: 'After Ethiopia’s four results were annulled in September 2008, Rwanda advanced among the best runners-up.',
  },
  2018: { south_korea: 'Kuwait’s suspension left its first five group results standing. Myanmar, Laos and South Korea received 3–0 awards in the remaining fixtures. South Korea won the group.' },
  2022: {
    poland: 'Russia was suspended after the group stage in February 2022. Group results stood. Poland advanced directly to the path final and beat Sweden.',
    cook_islands: 'Tonga withdrew before the preliminary match. The Cook Islands took the group berth.',
    solomon_islands: 'Vanuatu withdrew before playing. The Cook Islands withdrew after their 17 March loss to Solomon Islands, which was annulled. Solomon Islands beat Tahiti for first place.',
    tahiti: 'Vanuatu withdrew before kickoff and the Cook Islands’ only result was annulled. Tahiti advanced as runner-up of the two-team group.',
  },
};

export function qualificationHistory(year: number, team: string) {
  const note = worldCupNotes[year]?.[team];
  if (!note) return;
  const edition = year < 2000 ? String(year).slice(-2) : String(year);
  return { note, source: `https://www.rsssf.org/tables/${edition}q.html` };
}
