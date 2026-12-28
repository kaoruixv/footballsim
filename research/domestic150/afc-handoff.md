# AFC lower-tier I3 handoff

Baseline: I3 156836f3 (I1 88cf9287). Reviewed against I1 cloud 2365b0e7 / payload 2ec711ae; all 67 July club/start/group/name/ID tuples for the five new source fields match. East research bdb17f93 (payload 226964c9); West research 406ed0c7 (payload 9aa65e94). West existing KSA/QAT/UAE activation is unchanged; the West licence list concerns continental, not domestic admission.

## Activated July fields

- CHN.3: the two source groups combine into one 24-club competition. 22 intra-zone rounds; 8 cross-zone-only rounds. Top four in each zone form the championship group; alternating ranks form two retention groups. All points carry. Opening scores absent; only future regular fixtures projected, no 2026 classification. Retention table groups are separate; combined display interleaves ranks rather than pretending a common pool.
- KOR.3 and KOR.4: full 14/13 official registered fields. No January reconstruction from February/March declarations. 2026 editions deferred without opening scores.
- JPN.4: 16 official JFL entrants, regular August-May season, separate from spring JFL Cup.
- KOR.K34Championship: explicitly selectable all-member 27-club cup, five single-leg rounds. KFA announced 5 May, 27 May, 13 June, 15 August, 19 September in [May report](https://www.kfa.or.kr/layer_popup/popup_live.php?act=news_tv_detail&div_code=news&idx=28015). July opening bracket deferred; later draw and dates projected, not sourced. No senior national-cup or continental berth. Individual squad eligibility not modelled.

## Movement/admission gates (not activated)

- China: [2026 rule summary](https://m.dongqiudi.com/stat/25/rankingTeam), [cross-group detail](https://live.chuqi.com/football/data-integral/14248355/): two direct and third-place playoff vs League One 14th; at most one reserve promotion or playoff and no shared tier with parent. Two bottom clubs per retention group down; reserve teams descend to U21 rather than CMAL. CMAL feeder finals and admission, region reassignment after exchanges, and reserve family enforcement at this new boundary need implementation. No lower-level exchange or invented entrants issued. Existing CHN.1/2 exchange retained.
- Korea: [KFA February rules](https://www.kfa.or.kr/layer_popup/popup_live.php?act=news_tv_detail&div_code=news&idx=27741), [K League June decision](https://www.kleague.com/news_view.do?category=notice&orderBy=seq&page=7&seq=95483&viewOption=album). 2026 K3 champion cannot challenge K2 because all five applications refused: Gangneung, Daejeon Korail, Mokpo, Siheung, Chuncheon. Other entrants did not apply. K4 champion can move only if budget/admission declaration by June 30; second plays K3 bottom subject to that condition; no K3 automatic relegation until 16. Future approvals are unknown; K5 championship has no automatic K4 entry. No positive domestic licences or budget declarations inferred.
- Japan: [December 2025 schedule announcement](https://www.jfl.or.jp/jfl-pc/view/s.php?a=2503) planned region champion/runner-up exchange; [December 2026 amendment](https://www.jfl.or.jp/jfl-pc/view/s.php?a=2678) instead expands to 18 without relegation for 2027/28. Do not import the late amendment at either anchor as known historical fact. J3 licensing and JFL admissions remain held; Japanese vision/JFL Cup transition, Emperor's Cup and regional championships need distinct dated fields/draws.
- West: individual Saudi T3 regional allocation and other major AFC domestic cups/playoffs need dated fields/format review. No new tier beyond China 3, Korea 4, Japan 4.

## I5 contract

Top-flight pack IDs CHN.1, KOR.1, JPN.1 are unchanged and continue using the previously reviewed domestic results. Do not add CHN.3, KOR.3, KOR.4, JPN.4 or KOR.K34Championship as independent AFC access routes. AFC club-competition licences are not domestic licences and must not open these boundaries; top-flight eligibility remains separate from domestic promotion. Future I5 plans should use settled top-flight results, not lower-tier or unapproved cup winners. The standalone I5 checkout remains untouched.

## Reproducibility

`python3 research/domestic150/build.py --check` must report 65 reviewed source fields (64 league entries: two China groups share one code). Targeted test: `node scripts/clubDomesticAfc.mjs` including separate regional phases, counts, future-only opening, deterministic replay, save validation, promotion holds, five-round cup.
