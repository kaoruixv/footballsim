# CAF crest follow-up · 2026-12-30

Pinned `26ebe877`. Six of the sixteen remaining FTF-sourced CAF candidate PNGs have exact visual design corroboration through dated Tunisian news reports prior to both 2026 opening anchors, after reviewing the federation's official bulk Ligue I/II archived pages. All original files and hashes match the official FTF source ledger at `0b1bc548`; no images from the dated reports are redistributed. See [manifest](world/manifest.json), which includes article and image URLs, and [alpha evidence](alpha-evidence.txt). Primary source provenance is official federation; secondary historical design corroboration is independent local press. Visual equivalence, not pixel equivalence, is claimed.

Expected import coverage: **6 distinct playable IDs / 8 rows**, one top-flight ID (ES Zarzis, both starts). Source image sizes 65–201 px; indexed PNGs CS Redaief and CS Korba decoded with alpha transparency. CS Korba has four near-white fully opaque pixels at the bottom tip of the original (312/316 boundary pixels clear); this small source artifact is documented rather than altered. Remaining aliases, coverage and artwork QA belong to the primary integration agent.

## Outstanding 10 of 16 CAF candidates

| Club | Decision |
|---|---|
| AS Marsa | FTF shield version not the circular version shown in dated [June 2023 fixture graphic](https://www.alchourouk.com/article/الرابطة-الثانية-موعد-تحديد-البطل-بين-مستقبل-المرسى-وقوافل-قفصة); newer transparent original needed. |
| CS Msaken | [Dated local report](https://www.eyasportnews.tn/sport-18589-هلال-مساكن-يفوز-على-مشعل-الساحلين-بثلاثية.html) shows white rather than black lettering on shield; historical FTF design variant not independently established for opening. |
| SC Ben Arous | [Current 2026–27 press graphic](https://www.alchourouk.com/article/تحضيرات-مبكرة-وطموحات-كبيرة-في-سبورتينغ-بن-عروس) shows lowercase lettering, not FTF uppercase variant; postdates starts. |
| AS Kasserine | Official PNG lacks alpha; dated exact artwork remains missing. |
| Jendouba Sport | [Press illustration](https://www.alchourouk.com/article/جندوبة-الرياضية-بلاغ-احتجاجي-على-طاقم-التحكيم) is a substantially different shield with crescent/star; reconcile edition. |
| Sfax Railways Sports | [2024-10-29 local news image](https://www.alchourouk.com/article/سكك-الحديد-الصفاقسي-التركيبة-الكاملة-للإطار-الفني-الجديد) has Arabic top banner and no separate SRS title panel, unlike FTF original. |
| Kalaa Sport | No exact dated visual located; FTF listing upload date alone is insufficient. |
| EM Mahdia | Blue-only FTF mark corroborated by [2022 press graphic](https://www.babnet.net/cadredetail-301700.asp), but [July 2025 graphic](https://www.eyasportnews.tn/sport-39803-مكارم-المهدية-:-غدا-غلق-باب-الترشحات-والسبت-القادم-الجلسة-الانتخابية.html) adds gold border and lettering variant; edition needs resolution. |
| OC Kerkennah | [Diwan Sport](https://www.diwansport.com/match) shows matching dolphin/striped design, but dynamic page not dated and no independently archived design evidence. |
| JS Omrane | Original source is an opaque JPEG; transparent official original needed. |

Bulk official FTF source PDFs reviewed: [2018-12-01/02 Ligue II referee allocations](https://www.ftf.org.tn/fr/wp-content/uploads/2018/11/LIGUE-II-9e%CC%80me-Journe%CC%81e-Aller.pdf), [2015-12-27 Ligue I referees](https://www.ftf.org.tn/fr/wp-content/uploads/2015/12/LIGUE-I-12e%CC%80me-Journe%CC%81e-Aller.pdf), [2016-05-29 Ligue I referees](https://www.ftf.org.tn/fr/wp-content/uploads/2016/05/DESIGNATION-DES-ARBITRES-LIGUE-I-13e%CC%80me-Journe%CC%81e-Retour1.pdf), [2019/20 Ligue II J1](https://www.ftf.org.tn/fr/wp-content/uploads/2020/07/LIGUE-II-1e%CC%80re-Journe%CC%81e-20192020.pdf) (pp. 1/10), [J2](https://www.ftf.org.tn/fr/wp-content/uploads/2020/07/LIGUE-II-2e%CC%80me-Journe%CC%81e-20192020.pdf) (p. 2), [J9](https://www.ftf.org.tn/fr/wp-content/uploads/2020/07/LIGUE-II-9e%CC%80me-Journe%CC%81e-20192020.pdf) (p. 3). These pages contain match identities, but only federation emblem artwork; no club crest image on the reviewed pages. Local host DNS prevented fresh downloads from official league/club sites.

## I1 local asset reviews

Reconciled actual pinned playable gap IDs against `research/db150/FootballSim-1.5.0.sqlite` crest and artwork joins. All noncommercial archive-source assets retained exclusion; the five other candidate records:

- Asante Kotoko: source [official portal](https://asantekotokoportal.com/) shows exact green/yellow porcupine shield; official [history](https://scasantekotoko.com/history) describes colors, motto and emblem; [2020 Ghana Premier League report](https://ascafro.com/wp-content/uploads/2021/01/2020-ASC-Ghana-Premier-League-Report.pdf#page=2) provides historical visual corroboration. Local I1 PNG 107×128 is fully opaque white-matted; do not import.
- Medeama: ESPN exact layout corroborated by [2020/21 squad report](https://ghanasoccernet.com/2020-21-ghana-premier-league-full-squads-medeama-sc); [official club history](https://www.medeamasc.org/club) confirms visual identity details. Local 101×128 PNG opaque white background; do not import.
- USM Alger: I1 PNG lacks gold star added [June 2023](https://www.dzfoot.com/football-en-algerie/caf-cc-lusm-alger-ajoute-letoile-africaine-a-son-logo-243128.html); continue seeking correct transparent official mark.
- Aswan: source Bescoccer profile blocked by client challenge; alternate current artwork has 'Since 1930' on lower banner, not identical to local file. No dated exact corroboration; hold.
- Kawkab Marrakech: explicit private hold in `research/artwork152/continental160/explicit-private-holds.json`; no override.

Rights uncertainty of the official FTF source candidates remains advisory, not a publication grant. No runtime edits or commit by the CAF subagent.
