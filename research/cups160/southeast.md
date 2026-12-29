# Thai FA Cup and Hong Kong Senior Shield

The regional `research/asia160/cups/southeast.csv` handoff supplies stable senior IDs at the January 2026 start. Both associations lack July playable league packs. Neither cup imports earlier rounds or post-cutoff results.

## THA.Cup

The [Thai League draw, 25 December 2025](https://thaileague.co.th/v1/news-index/นำแรธรรมชาตตราชาง-รวมกบ-สมาคมฯ-จดพธ-จบสลากการแขงขนฟตบอล-ชาง-เอฟเอ-คพ-ฤดกาล-202526-รอบ-16-ทมสดทาย/) identifies eight single-leg pairings and 14 January 2026. All sixteen endpoints are distinct. Ten join THA.1 and four THA.2. The other two are January third-tier participants confirmed by the same draw and the regional `placements.csv` and `clubs.csv`.

| ID | Name | Division | January V9 estimate |
| --- | --- | --- | ---: |
| `f071a2ae0692ada88123` | Prime Bangkok | tha_t3 | 1130 |
| `869f92404ff4ba5587a6` | Uttaradit | tha_t3 | 1130 |

These two clubs are database-only cup participants, with null observed Elo and the existing V9 January estimates in `eloGlobalV9.json`. July membership is excluded from the January packet. The [Thai League last-16 rule](https://thaileague.co.th/v1/news-index/%E0%B8%9A%E0%B8%81%E0%B9%81%E0%B8%A1%E0%B8%95%E0%B8%8A%E0%B8%8A%E0%B8%B2%E0%B8%87%E0%B8%8A%E0%B8%99%E0%B8%8A%E0%B8%B2%E0%B8%87-%E0%B8%8A%E0%B8%A5%E0%B8%9A%E0%B8%A3-%E0%B8%8A%E0%B8%99-%E0%B8%99%E0%B8%84%E0%B8%A3%E0%B8%9B%E0%B8%90%E0%B8%A1-%E0%B9%81%E0%B8%A5%E0%B8%B0-%E0%B8%9E%E0%B8%97-%E0%B8%9B%E0%B8%A3%E0%B8%B0%E0%B8%88%E0%B8%A7%E0%B8%9A-%E0%B8%9E%E0%B8%9A-%E0%B8%A5%E0%B8%B3%E0%B8%9E%E0%B8%99-%E0%B8%A7%E0%B8%AD%E0%B8%A3%E0%B9%80%E0%B8%AD%E0%B8%AD%E0%B8%A3-%E0%B8%8A%E0%B8%B2%E0%B8%87-%E0%B9%80%E0%B8%AD%E0%B8%9F%E0%B9%80%E0%B8%AD-%E0%B8%84%E0%B8%9E-202324-%E0%B8%A3%E0%B8%AD%E0%B8%9A-16-%E0%B8%97%E0%B8%A1%E0%B8%AA%E0%B8%94%E0%B8%97%E0%B8%B2%E0%B8%A2/) supports two 15-minute extra periods before penalties. [Previous semifinal procedure](https://www.siamsport.co.th/football-thailand/thai-fa-cup/79646/) supports neutral semifinal grounds. Last-16 ties and dates are fixed. Later single-leg draws, dates, ground designations and renewal of the knockout format are projected.

Future editions require one dated registry packet of eight ordered home/away last-16 pairs, with sixteen distinct active senior Thai participants. Senior league eligibility follows current membership. Either of the two lower-tier identities requires explicit selection each year. Unsupported qualifiers hold the stage. An AFC nomination depends on the association's applicable cup route and licensing.

## HKG.SeniorShield

The [29 September record](https://www.hkelite.org/tc/archives/17391) fixes North District v Tai Po and Eastern v Rangers. Dates are projected within the 7–8 February window with a provisional 19 February final. All four IDs match HKG.1. Eastern and Eastern District are distinct clubs. Venue choices are projected.

[HKFA articles 5, 8 and 9](https://resource.hkfa.com/upload/rules/2025-26%E9%AB%98%E7%B4%9A%E7%B5%84%E9%8A%80%E7%89%8CSenior%20Shield%20-%20%E8%B3%BD%E4%BA%8B%E7%AB%A0%E5%89%87Competition%20Regulations%20%28%E4%B8%AD%E6%96%87%E7%89%88%2C%20ENG%29.pdf#page=8) establish Premier League membership, four returning semifinalists as separate seeds at the quarterfinal stage, and knockout games with extra time then penalties. Later provisional draws reproduce the two opening ties, four quarterfinals, cross-seed 1/3 and 2/4 semifinals, and final. The four seeds must remain eligible among ten current top-tier clubs. A non-returning seed or size change requires new association guidance. No national cup or continental access slot.

## HKG.Cup

[The 2025/26 national cup rules](https://resource.hkfa.com/upload/rules/2025-26%E8%B6%B3%E7%B8%BD%E7%9B%83FA%20Cup%20-%20%E8%B3%BD%E4%BA%8B%E7%AB%A0%E5%89%87Competition%20Regulations%20%28%E4%B8%AD%E6%96%87%E7%89%88%2C%20ENG%29.pdf#page=7) arts. 5, 8 and 9 assign all ten top-flight clubs to a single knockout. Four preceding semifinalists are protected to round two. Ninety minutes, two fifteen-minute extra periods then kicks. The ten HKPL IDs at January leave eight quarterfinalists after Southern and Kowloon City went out. [December 21 Lee Man report](https://orientaldaily.on.cc/content/體育/odn-20251221-1221_00286_012/贈九龍城3蛋-理文入8強) and [North District report](https://hk.on.cc/hk/bkn/cnt/sport/20251221/bkn-20251221170109246-1221_00882_001.html) fix two opponents. Keep Eastern, Eastern District, Tai Po and Kitchee as a four-club unordered pool until a dated pairing notice. Rangers and Eastern refer to senior teams. CSV order does not determine hosting.

The two published pairings are marked as such, with neutral advantage while home status is uncertain. Only those two pairings carry the flag. The other four survivors are drawn provisionally. The next projected edition checks the live league and the prior semifinalists. The national final and the Senior Shield have independent championship routes. [HKFA regulations](https://resource.hkfa.com/upload/rules/2025-26%E8%B6%B3%E7%B8%BD%E7%9B%83FA%20Cup%20-%20%E8%B3%BD%E4%BA%8B%E7%AB%A0%E5%89%87Competition%20Regulations%20%28%E4%B8%AD%E6%96%87%E7%89%88%2C%20ENG%29.pdf#page=7)

## THA.LeagueCup

The [December 27 results](https://www.siamsport.co.th/football-thailand/thai-league-cup/97089/) and [December 28 results](https://www.siamsport.co.th/football-thailand/thai-league-cup/97145/) yield 12 top-flight, three second-tier and one third-tier sportingly qualified club. Thap Luang United uses the dated cup ledger and January estimate of 1130. January projects the last-16 draw before the January 8 publication. Lower-tier hosts, neutral semifinals and final, and single ties with extra time and penalties are a continuation scenario. The dedicated national FA Cup field remains independent. No extra AFC slot.

## MAS.Cup

The [December 31 MFL announcement](https://www.malaysianfootballleague.com/Content/Post/Watch/5104) names eight first-pass seeds, five remaining senior league members and three A1 candidates. The handoff file malaysia.csv supplies 16 unique identities. Perak FA, UM-Damansara United and Kelantan Red Warrior use their January estimates of 1244. DPMM retains Brunei affiliation. The sim draws across the pots and projects the home order and path before the January 2 draw. A provisional two-leg R16 through semifinals with aggregate extra time and kicks follows the [MFL tiebreak change](https://www.utusan.com.my/sukan/2022/10/piala-malaysia-penalti-tentukan-pemenang-jika-pasukan-terikat/), [quarterfinal](https://www.malaysianfootballleague.com/Content/Post/Watch/5364) and [semifinal format](https://www.malaysianfootballleague.com/Content/Post/Watch/5529). The final is one neutral match. Later Malaysian notices supply format checks only. Later editions require confirmed first-pass pots and verified A1 admissions. The separate Challenge Cup transfer needs its own edition contract.
