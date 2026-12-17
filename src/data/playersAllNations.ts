import { HistoricalPlayer, PlayerPosition } from '../types';

function p(
  id: string,
  name: string,
  nationId: string,
  position: PlayerPosition,
  eraStart: number,
  eraEnd: number,
  rating: number,
  isLegend = true
): HistoricalPlayer {
  return { id, name, nationId, position, eraStart, eraEnd, rating, isLegend };
}

// Real capped international players across all 97 previously uncovered FIFA nations,
// thin 1-player nations, and direct historical defunct teams (1906–2026)
export const GLOBAL_NATIONS_PLAYERS: HistoricalPlayer[] = [
  // === UEFA MICROSTATES ===
  p('glb_fro_reynatrod', 'Bárður á Reynatrøð', 'faroe_islands', 'GK', 2023, 2032, 68),
  p('glb_fro_vatnhamar', 'Sølvi Vatnhamar', 'faroe_islands', 'MF', 2013, 2027, 71),
  p('glb_fro_joensen_r', 'René Shaki Joensen', 'faroe_islands', 'DF', 2012, 2028, 70),
  p('glb_fro_faero', 'Odmar Færø', 'faroe_islands', 'DF', 2012, 2027, 70),
  p('glb_fro_olsen_m', 'Meinhard Olsen', 'faroe_islands', 'FW', 2019, 2029, 70),
  p('glb_fro_edmundsson', 'Jóan Símun Edmundsson', 'faroe_islands', 'FW', 2009, 2026, 72),

  p('glb_mlt_bonello', 'Henry Bonello', 'malta', 'GK', 2012, 2028, 69),
  p('glb_mlt_borg_s', 'Steve Borg', 'malta', 'DF', 2011, 2026, 70),
  p('glb_mlt_mbong', 'Joseph Mbong', 'malta', 'MF', 2018, 2029, 70),
  p('glb_mlt_guillaumier', 'Matthew Guillaumier', 'malta', 'MF', 2019, 2030, 71),
  p('glb_mlt_teuma', 'Teddy Teuma', 'malta', 'MF', 2020, 2029, 75),
  p('glb_mlt_mifsud', 'Michael Mifsud', 'malta', 'FW', 2000, 2020, 74),

  p('glb_and_alvarez_i', 'Iker Álvarez', 'andorra', 'GK', 2021, 2033, 68),
  p('glb_and_lima', 'Ildefons Lima', 'andorra', 'DF', 1997, 2023, 69),
  p('glb_and_llovera', 'Max Llovera', 'andorra', 'DF', 2015, 2028, 68),
  p('glb_and_vales', 'Marc Vales', 'andorra', 'DF', 2008, 2026, 68),
  p('glb_and_pujol', 'Marc Pujol', 'andorra', 'MF', 2000, 2025, 67),
  p('glb_and_rosas', 'Berto Rosas', 'andorra', 'FW', 2021, 2033, 68),

  p('glb_lie_buchel', 'Benjamin Büchel', 'liechtenstein', 'GK', 2008, 2027, 68),
  p('glb_lie_jehle', 'Peter Jehle', 'liechtenstein', 'GK', 1998, 2018, 70),
  p('glb_lie_frick_m', 'Mario Frick', 'liechtenstein', 'FW', 1993, 2015, 74),
  p('glb_lie_hasler_n', 'Nicolas Hasler', 'liechtenstein', 'MF', 2010, 2027, 69),
  p('glb_lie_sele', 'Aron Sele', 'liechtenstein', 'MF', 2016, 2029, 67),
  p('glb_lie_wolfinger', 'Sandro Wolfinger', 'liechtenstein', 'DF', 2013, 2027, 67),

  p('glb_gib_banda', 'Bradley Banda', 'gibraltar', 'GK', 2021, 2031, 66),
  p('glb_gib_chipolina', 'Roy Chipolina', 'gibraltar', 'DF', 2013, 2024, 67),
  p('glb_gib_walker', 'Liam Walker', 'gibraltar', 'MF', 2013, 2026, 68),
  p('glb_gib_annsley', 'Louie Annesley', 'gibraltar', 'DF', 2019, 2031, 67),
  p('glb_gib_de_barr', 'Tjay De Barr', 'gibraltar', 'FW', 2018, 2031, 68),

  p('glb_smr_colombo', 'Edoardo Colombo', 'san_marino', 'GK', 2024, 2033, 64),
  p('glb_smr_rossi_d', 'Dante Rossi', 'san_marino', 'DF', 2020, 2027, 63),
  p('glb_smr_golinucci', 'Alessandro Golinucci', 'san_marino', 'MF', 2015, 2027, 64),
  p('glb_smr_berardi', 'Filippo Berardi', 'san_marino', 'FW', 2016, 2028, 65),
  p('glb_smr_nanni', 'Nicola Nanni', 'san_marino', 'FW', 2018, 2031, 66),
  p('glb_smr_selva', 'Andy Selva', 'san_marino', 'FW', 1998, 2016, 68),

  // === THIN 1-PLAYER NATIONS EXPANDED TO >=3 ===
  p('glb_gui_kone_i', 'Ibrahim Koné', 'guinea', 'GK', 2018, 2028, 74),
  p('glb_gui_keita_n', 'Naby Keïta', 'guinea', 'MF', 2013, 2027, 81),
  p('glb_gui_diakhaby', 'Mouctar Diakhaby', 'guinea', 'DF', 2022, 2030, 77),

  p('glb_gab_ecuele', 'Bruno Ecuele Manga', 'gabon', 'DF', 2007, 2026, 76),
  p('glb_gab_lemina', 'Mario Lemina', 'gabon', 'MF', 2015, 2028, 79),
  p('glb_gab_bouanga', 'Denis Bouanga', 'gabon', 'FW', 2017, 2028, 79),

  p('glb_zam_kalusha', 'Kalusha Bwalya', 'zambia', 'FW', 1983, 2004, 83),
  p('glb_zam_kangwa', 'Kings Kangwa', 'zambia', 'MF', 2019, 2030, 75),
  p('glb_zam_sakala', 'Fashion Sakala', 'zambia', 'FW', 2017, 2029, 76),

  p('glb_ang_akwá', 'Akwá', 'angola', 'FW', 1995, 2006, 78),
  p('glb_ang_fredy', 'Fredy', 'angola', 'MF', 2014, 2027, 75),
  p('glb_ang_djalma', 'Gelson Dala', 'angola', 'FW', 2015, 2029, 76),

  p('glb_cpv_voz', 'Vozinha', 'cape_verde', 'GK', 2012, 2027, 74),
  p('glb_cpv_mendes_r', 'Ryan Mendes', 'cape_verde', 'FW', 2010, 2026, 76),
  p('glb_cpv_monteiro_j', 'Jamiro Monteiro', 'cape_verde', 'MF', 2016, 2028, 76),

  p('glb_uga_auch', 'Khalid Aucho', 'uganda', 'MF', 2013, 2027, 72),
  p('glb_uga_miya', 'Farouk Miya', 'uganda', 'MF', 2014, 2028, 73),
  p('glb_uga_bayo', 'Fahad Bayo', 'uganda', 'FW', 2018, 2029, 72),

  p('glb_ken_wanyama', 'Victor Wanyama', 'kenya', 'MF', 2007, 2020, 80),
  p('glb_ken_okumu', 'Joseph Okumu', 'kenya', 'DF', 2016, 2030, 76),
  p('glb_ken_omondi', 'Eric Johanna Omondi', 'kenya', 'MF', 2015, 2027, 72),

  p('glb_uae_mabkhout', 'Ali Mabkhout', 'uae', 'FW', 2009, 2026, 78),
  p('glb_uae_abdulrahman', 'Omar Abdulrahman', 'uae', 'MF', 2011, 2022, 81),
  p('glb_uae_eisa', 'Khalid Eisa', 'uae', 'GK', 2011, 2027, 74),

  p('glb_oma_al_habsi', 'Ali Al-Habsi', 'oman', 'GK', 2001, 2019, 79),
  p('glb_oma_al_ghassani', 'Muhsen Al-Ghassani', 'oman', 'FW', 2017, 2028, 72),
  p('glb_oma_al_yahyaei', 'Salaah Al-Yahyaei', 'oman', 'MF', 2016, 2029, 73),

  p('glb_bhr_ali_m', 'Mohamed Jassim Marhoon', 'bahrain', 'DF', 2018, 2028, 72),
  p('glb_bhr_al_aswad', 'Kamil Al-Aswad', 'bahrain', 'MF', 2015, 2028, 73),
  p('glb_bhr_yusuf_h', 'Abdulla Yusuf Helal', 'bahrain', 'FW', 2012, 2027, 73),
  p('glb_bhr_lutfalla', 'Ebrahim Lutfalla', 'bahrain', 'GK', 2013, 2028, 72),

  p('glb_hon_pavon', 'Carlos Pavón', 'honduras', 'FW', 1993, 2010, 79),
  p('glb_hon_menjivar', 'Edrick Menjívar', 'honduras', 'GK', 2018, 2029, 73),
  p('glb_hon_palma', 'Luis Palma', 'honduras', 'FW', 2021, 2032, 76),

  p('glb_slv_magico', 'Mágico González', 'el_salvador', 'FW', 1976, 1998, 84),
  p('glb_slv_ceren', 'Darwin Cerén', 'el_salvador', 'MF', 2012, 2026, 72),
  p('glb_slv_gil_b', 'Brayan Gil', 'el_salvador', 'FW', 2023, 2033, 73),

  p('glb_tri_yorke', 'Dwight Yorke', 'trinidad_tobago', 'FW', 1989, 2009, 83),
  p('glb_tri_jones_a', 'Alvin Jones', 'trinidad_tobago', 'DF', 2014, 2027, 71),
  p('glb_tri_molino', 'Kevin Molino', 'trinidad_tobago', 'MF', 2010, 2026, 73),

  p('glb_gua_ruiz_c', 'Carlos Ruiz', 'guatemala', 'FW', 1998, 2016, 79),
  p('glb_gua_hagen', 'Nicholas Hagen', 'guatemala', 'GK', 2018, 2030, 74),
  p('glb_gua_castellanos', 'Óscar Castellanos', 'guatemala', 'MF', 2021, 2031, 72),

  p('glb_cuw_room', 'Eloy Room', 'curacao', 'GK', 2015, 2027, 74),
  p('glb_cuw_martina', 'Cuco Martina', 'curacao', 'DF', 2011, 2026, 73),
  p('glb_cuw_janga', 'Rangelo Janga', 'curacao', 'FW', 2016, 2027, 73),

  p('glb_sur_hahn', 'Warner Hahn', 'suriname', 'GK', 2021, 2029, 74),
  p('glb_sur_donk', 'Ryan Donk', 'suriname', 'DF', 2021, 2026, 74),
  p('glb_sur_chery', 'Tjaronn Chery', 'suriname', 'MF', 2021, 2027, 75),

  p('glb_tah_tehau_j', 'Jonathan Tehau', 'tahiti', 'DF', 2011, 2024, 67),
  p('glb_tah_tehau_a', 'Alvin Tehau', 'tahiti', 'MF', 2010, 2024, 67),
  p('glb_tah_vahirua', 'Marama Vahirua', 'tahiti', 'FW', 2013, 2018, 72),

  p('glb_ncl_gope', 'Georges Gope-Fenepej', 'new_caledonia', 'FW', 2012, 2026, 68),
  p('glb_ncl_karembeu_c', 'César Zeoula', 'new_caledonia', 'MF', 2008, 2026, 68),
  p('glb_ncl_nyikeine', 'Rocky Nyikeine', 'new_caledonia', 'GK', 2011, 2026, 67),

  p('glb_sol_totori', 'Benjamin Totori', 'solomon_islands', 'FW', 2007, 2023, 69),
  p('glb_sol_komolong', 'Alwin Komolong', 'solomon_islands', 'DF', 2016, 2027, 67),
  p('glb_sol_mango', 'Phillip Mango', 'solomon_islands', 'GK', 2016, 2027, 66),

  // === ALL 33 REMAINING CAF NATIONS ===
  p('glb_eqg_owono', 'Jesús Owono', 'equatorial_guinea', 'GK', 2019, 2032, 74),
  p('glb_eqg_coco', 'Saúl Coco', 'equatorial_guinea', 'DF', 2017, 2031, 77),
  p('glb_eqg_nsue', 'Emilio Nsue', 'equatorial_guinea', 'FW', 2013, 2027, 76),
  p('glb_eqg_machin', 'José Machín', 'equatorial_guinea', 'MF', 2017, 2029, 74),

  p('glb_ben_sessegnon', 'Stéphane Sessègnon', 'benin', 'MF', 2004, 2023, 79),
  p('glb_ben_dandjinou', 'Marcel Dandjinou', 'benin', 'GK', 2022, 2031, 70),
  p('glb_ben_verdon', 'Olivier Verdon', 'benin', 'DF', 2017, 2029, 74),
  p('glb_ben_mounie', 'Steve Mounié', 'benin', 'FW', 2015, 2028, 76),

  p('glb_moz_mexer', 'Mexer', 'mozambique', 'DF', 2007, 2026, 74),
  p('glb_moz_reinildo', 'Reinildo Mandava', 'mozambique', 'DF', 2014, 2028, 80),
  p('glb_moz_catamo', 'Geny Catamo', 'mozambique', 'FW', 2019, 2032, 77),
  p('glb_moz_ernani', 'Ernan Siluane', 'mozambique', 'GK', 2021, 2030, 70),

  p('glb_tog_adebayor', 'Emmanuel Adebayor', 'togo', 'FW', 2000, 2019, 85),
  p('glb_tog_djene', 'Djené Dakonam', 'togo', 'DF', 2012, 2027, 78),
  p('glb_tog_denkey', 'Kévin Denkey', 'togo', 'FW', 2018, 2032, 78),
  p('glb_tog_romao', 'Alaixys Romao', 'togo', 'MF', 2005, 2025, 76),

  p('glb_nam_kazapua', 'Lloyd Kazapua', 'namibia', 'GK', 2014, 2028, 71),
  p('glb_nam_hotto', 'Deon Hotto', 'namibia', 'MF', 2013, 2027, 74),
  p('glb_nam_shalulile', 'Peter Shalulile', 'namibia', 'FW', 2014, 2028, 76),
  p('glb_nam_benjamin', 'Collin Benjamin', 'namibia', 'DF', 1999, 2012, 75),

  p('glb_mad_andrianari', 'Melvin Adrien', 'madagascar', 'GK', 2017, 2027, 71),
  p('glb_mad_fontaine', 'Thomas Fontaine', 'madagascar', 'DF', 2017, 2027, 73),
  p('glb_mad_raveloson', 'Rayan Raveloson', 'madagascar', 'MF', 2019, 2030, 75),
  p('glb_mad_lapoussin', 'Loïc Lapoussin', 'madagascar', 'FW', 2020, 2030, 74),

  p('glb_mtn_niass', 'Babacar Niasse', 'mauritania', 'GK', 2022, 2030, 71),
  p('glb_mtn_ba_a', 'Lamine Ba', 'mauritania', 'DF', 2022, 2031, 72),
  p('glb_mtn_koita', 'Aboubakary Koïta', 'mauritania', 'FW', 2023, 2031, 75),
  p('glb_mtn_kamara_a', 'Aboubakar Kamara', 'mauritania', 'FW', 2021, 2029, 74),

  p('glb_tan_manula', 'Aishi Manula', 'tanzania', 'GK', 2015, 2028, 71),
  p('glb_tan_samatta', 'Mbwana Samatta', 'tanzania', 'FW', 2011, 2027, 76),
  p('glb_tan_msuva', 'Simon Msuva', 'tanzania', 'FW', 2012, 2027, 73),
  p('glb_tan_miroshi', 'Novatus Miroshi', 'tanzania', 'MF', 2021, 2032, 73),

  p('glb_cgo_mafoumbi', 'Christoffer Mafoumbi', 'congo', 'GK', 2012, 2027, 71),
  p('glb_cgo_nzingoula', 'Rabbi Nzingoula', 'congo', 'MF', 2023, 2035, 73),
  p('glb_cgo_ganvoula', 'Silvère Ganvoula', 'congo', 'FW', 2014, 2028, 74),
  p('glb_cgo_ndinga', 'Delvin N\'Dinga', 'congo', 'MF', 2007, 2021, 75),

  p('glb_zim_grobbelaar', 'Bruce Grobbelaar', 'zimbabwe', 'GK', 1980, 1998, 82),
  p('glb_zim_ndlovu', 'Peter Ndlovu', 'zimbabwe', 'FW', 1991, 2007, 81),
  p('glb_zim_nakamba', 'Marvelous Nakamba', 'zimbabwe', 'MF', 2015, 2028, 76),
  p('glb_zim_musona', 'Knowledge Musona', 'zimbabwe', 'FW', 2010, 2026, 76),
  p('glb_zim_kadewere', 'Tino Kadewere', 'zimbabwe', 'FW', 2015, 2028, 75),

  p('glb_lby_nashnoush', 'Muhammad Nashnoush', 'libya', 'GK', 2011, 2026, 71),
  p('glb_lby_elmusrati', 'Al-Musrati', 'libya', 'MF', 2014, 2029, 78),
  p('glb_lby_elhoni', 'Hamdou Elhouni', 'libya', 'FW', 2014, 2027, 74),
  p('glb_lby_altaib', 'Tarek El Taib', 'libya', 'MF', 1998, 2011, 76),

  p('glb_sdn_mustafa_m', 'Mohamed Mustafa', 'sudan', 'GK', 2021, 2030, 70),
  p('glb_sdn_koko', 'Abdelrahman Koko', 'sudan', 'DF', 2019, 2029, 71),
  p('glb_sdn_ghirbal', 'Mohamed Abdelrahman', 'sudan', 'FW', 2017, 2028, 73),
  p('glb_sdn_el_taher', 'Haitham Mustafa', 'sudan', 'MF', 2000, 2012, 74),

  p('glb_com_boina', 'Ben Salim Boina', 'comoros', 'GK', 2015, 2026, 70),
  p('glb_com_mdahoma', 'Kassim M\'Dahoma', 'comoros', 'DF', 2017, 2028, 71),
  p('glb_com_mchangama', 'Youssouf M\'Changama', 'comoros', 'MF', 2010, 2027, 74),
  p('glb_com_ben_nabouhane', 'El Fardou Ben', 'comoros', 'FW', 2015, 2027, 75),

  p('glb_gnb_mendes_j', 'Jonas Mendes', 'guinea_bissau', 'GK', 2010, 2027, 72),
  p('glb_gnb_djalo', 'Opa Sanganté', 'guinea_bissau', 'DF', 2020, 2029, 73),
  p('glb_gnb_cassama', 'Moreto Cassamá', 'guinea_bissau', 'MF', 2019, 2030, 74),
  p('glb_gnb_balde_m', 'Mama Baldé', 'guinea_bissau', 'FW', 2019, 2029, 76),

  p('glb_sle_kamara_k', 'Kei Kamara', 'sierra_leone', 'FW', 2008, 2025, 75),
  p('glb_sle_caulker', 'Steven Caulker', 'sierra_leone', 'DF', 2022, 2028, 73),
  p('glb_sle_kamara_m', 'Mohamed Kamara', 'sierra_leone', 'GK', 2021, 2030, 71),
  p('glb_sle_kargbo', 'Augustus Kargbo', 'sierra_leone', 'FW', 2021, 2031, 73),

  p('glb_gam_jobe', 'Modou Jobe', 'gambia', 'GK', 2007, 2026, 71),
  p('glb_gam_colley', 'Omar Colley', 'gambia', 'DF', 2012, 2027, 76),
  p('glb_gam_barrow', 'Musa Barrow', 'gambia', 'FW', 2018, 2030, 77),
  p('glb_gam_minteh', 'Yankuba Minteh', 'gambia', 'FW', 2022, 2036, 79),

  p('glb_nig_daouda', 'Kassaly Daouda', 'niger', 'GK', 2002, 2024, 71),
  p('glb_nig_maazou', 'Moussa Maâzou', 'niger', 'FW', 2008, 2022, 74),
  p('glb_nig_sosah', 'Daniel Sosah', 'niger', 'FW', 2021, 2031, 71),
  p('glb_nig_oumara', 'Youssouf Oumarou', 'niger', 'MF', 2013, 2027, 71),

  p('glb_mwi_kakhobwe', 'Ernest Kakhobwe', 'malawi', 'GK', 2017, 2027, 69),
  p('glb_mwi_banda_j', 'John Banda', 'malawi', 'MF', 2011, 2027, 71),
  p('glb_mwi_mhango', 'Gabadinho Mhango', 'malawi', 'FW', 2012, 2027, 73),

  p('glb_rwa_ntwari', 'Fiacre Ntwari', 'rwanda', 'GK', 2021, 2031, 70),
  p('glb_rwa_manzi', 'Thierry Manzi', 'rwanda', 'DF', 2016, 2028, 70),
  p('glb_rwa_bizimana', 'Djihad Bizimana', 'rwanda', 'MF', 2015, 2028, 72),
  p('glb_rwa_nshuti', 'Innocent Nshuti', 'rwanda', 'FW', 2017, 2029, 71),

  p('glb_cta_kondogbia', 'Geoffrey Kondogbia', 'central_african_rep', 'MF', 2018, 2028, 79),
  p('glb_cta_mafouta', 'Louis Mafouta', 'central_african_rep', 'FW', 2017, 2028, 73),
  p('glb_cta_youga', 'Amos Youga', 'central_african_rep', 'MF', 2013, 2027, 72),
  p('glb_cta_youfeigane', 'Dominique Youfeigane', 'central_african_rep', 'GK', 2023, 2032, 69),

  p('glb_bdi_nahimana', 'Jonathan Nahimana', 'burundi', 'GK', 2017, 2029, 69),
  p('glb_bdi_ndayishimiye', 'Youssouf Ndayishimiye', 'burundi', 'DF', 2017, 2031, 76),
  p('glb_bdi_berahino', 'Saido Berahino', 'burundi', 'FW', 2018, 2026, 73),
  p('glb_bdi_amissi', 'Cédric Amissi', 'burundi', 'MF', 2009, 2025, 71),

  p('glb_bot_phoko', 'Goitseone Phoko', 'botswana', 'GK', 2015, 2028, 69),
  p('glb_bot_gaolaolwe', 'Mosha Gaolaolwe', 'botswana', 'DF', 2013, 2027, 70),
  p('glb_bot_seakanyeng', 'Kabelo Seakanyeng', 'botswana', 'FW', 2014, 2028, 71),
  p('glb_bot_selolwane', 'Dipsy Selolwane', 'botswana', 'MF', 1998, 2012, 73),

  p('glb_eth_tassew', 'Teklemariam Shanko', 'ethiopia', 'GK', 2019, 2029, 68),
  p('glb_eth_panom', 'Gatoch Panom', 'ethiopia', 'MF', 2012, 2027, 71),
  p('glb_eth_kebede', 'Getaneh Kebede', 'ethiopia', 'FW', 2010, 2026, 73),
  p('glb_eth_bekele_s', 'Shimelis Bekele', 'ethiopia', 'MF', 2010, 2026, 72),

  p('glb_swz_ginindza', 'Ncamiso Dlamini', 'eswatini', 'GK', 2018, 2029, 66),
  p('glb_swz_badenhorst', 'Felix Badenhorst', 'eswatini', 'MF', 2008, 2026, 70),
  p('glb_swz_mamba', 'Sabelo Ndzinisa', 'eswatini', 'FW', 2012, 2027, 69),

  p('glb_les_moerane', 'Sekhoane Moerane', 'lesotho', 'GK', 2019, 2030, 68),
  p('glb_les_thaba', 'Jane Thabantšo', 'lesotho', 'MF', 2015, 2027, 68),
  p('glb_les_motebang', 'Sera Motebang', 'lesotho', 'FW', 2016, 2028, 69),

  p('glb_ssd_mawith', 'Majak Mawith', 'south_sudan', 'GK', 2019, 2031, 67),
  p('glb_ssd_mabil_p', 'Peter Maker', 'south_sudan', 'DF', 2018, 2029, 67),
  p('glb_ssd_yuel', 'Valentino Yuel', 'south_sudan', 'FW', 2021, 2030, 69),

  p('glb_mri_jean_louis', 'Kevin Jean-Louis', 'mauritius', 'GK', 2015, 2027, 66),
  p('glb_mri_bru', 'Kévin Bru', 'mauritius', 'MF', 2011, 2025, 71),
  p('glb_mri_rose', 'Lindsay Rose', 'mauritius', 'DF', 2018, 2028, 72),

  p('glb_cha_moukandjo', 'Gabin Allambatnan', 'chad', 'GK', 2019, 2029, 65),
  p('glb_cha_mouandilmadji', 'Marius Mouandilmadji', 'chad', 'FW', 2019, 2030, 73),
  p('glb_cha_ndouassel', 'Ézéchiel N\'Douassel', 'chad', 'FW', 2005, 2025, 72),

  p('glb_stp_silva_p', 'Pedro Mateus', 'sao_tome', 'GK', 2022, 2031, 65),
  p('glb_stp_leal', 'Luís Leal', 'sao_tome', 'FW', 2012, 2026, 71),
  p('glb_stp_iniesta', 'Harramiz', 'sao_tome', 'FW', 2015, 2026, 68),

  p('glb_dji_mbonihankuye', 'Innocent Mbonihankuye', 'djibouti', 'GK', 2014, 2027, 64),
  p('glb_dji_dadzie', 'Gabriel Dadzie', 'djibouti', 'FW', 2022, 2030, 66),
  p('glb_dji_akinbinu', 'Samuel Akinbinu', 'djibouti', 'FW', 2021, 2029, 67),

  p('glb_som_hussein_a', 'Abdirahman Jama', 'somalia', 'GK', 2019, 2029, 63),
  p('glb_som_abdi_m', 'Abdulsamed Abdullahi', 'somalia', 'MF', 2019, 2029, 66),
  p('glb_som_ibrahim_y', 'Yusuf Ali', 'somalia', 'MF', 2023, 2033, 66),

  p('glb_sey_aime', 'Ian Ah-Kong', 'seychelles', 'GK', 2021, 2030, 63),
  p('glb_sey_labrosse', 'Brandon Labrosse', 'seychelles', 'FW', 2019, 2029, 65),
  p('glb_sey_mellie', 'Warren Mellie', 'seychelles', 'DF', 2017, 2028, 64),

  p('glb_eri_hagos', 'Kibrom Solomon', 'eritrea', 'GK', 2019, 2028, 65),
  p('glb_eri_seium', 'Robel Teklemichael', 'eritrea', 'DF', 2019, 2029, 66),
  p('glb_eri_goitom', 'Henok Goitom', 'eritrea', 'FW', 2015, 2021, 73),

  // === ALL 30 REMAINING AFC NATIONS ===
  p('glb_syr_alma', 'Ibrahim Alma', 'syria', 'GK', 2012, 2026, 73),
  p('glb_syr_alsomah', 'Omar Al Somah', 'syria', 'FW', 2012, 2027, 79),
  p('glb_syr_khribin', 'Omar Khribin', 'syria', 'FW', 2012, 2028, 78),
  p('glb_syr_haddad_t', 'Thaer Krouma', 'syria', 'DF', 2020, 2029, 73),

  p('glb_ple_hamadeh', 'Rami Hamadeh', 'palestine', 'GK', 2017, 2029, 73),
  p('glb_ple_termani', 'Yaser Hamed', 'palestine', 'DF', 2019, 2030, 74),
  p('glb_ple_dabbagh', 'Oday Dabbagh', 'palestine', 'FW', 2018, 2030, 76),
  p('glb_ple_ali_w', 'Wessam Abou Ali', 'palestine', 'FW', 2024, 2033, 77),

  p('glb_tjk_yatimov', 'Rustam Yatimov', 'tajikistan', 'GK', 2019, 2030, 74),
  p('glb_tjk_khanonov', 'Vakhdat Khanonov', 'tajikistan', 'DF', 2018, 2030, 73),
  p('glb_tjk_umarbayev', 'Parvizdzhon Umarbayev', 'tajikistan', 'MF', 2015, 2028, 74),
  p('glb_tjk_samiev', 'Shahrom Samiev', 'tajikistan', 'FW', 2019, 2030, 73),

  p('glb_kgz_tokotaev', 'Erzhan Tokotaev', 'kyrgyzstan', 'GK', 2021, 2032, 72),
  p('glb_kgz_kichin', 'Valery Kichin', 'kyrgyzstan', 'DF', 2011, 2027, 74),
  p('glb_kgz_shukurov', 'Alimardon Shukurov', 'kyrgyzstan', 'MF', 2017, 2029, 73),
  p('glb_kgz_kojo', 'Joel Kojo', 'kyrgyzstan', 'FW', 2023, 2032, 74),

  p('glb_prk_pak_dy', 'Pak Doo-ik', 'north_korea', 'FW', 1962, 1970, 79),
  p('glb_prk_jong_ts', 'Jong Tae-se', 'north_korea', 'FW', 2007, 2015, 76),
  p('glb_prk_kang_jh', 'Kang Ju-hyok', 'north_korea', 'GK', 2023, 2031, 71),
  p('glb_prk_han_ks', 'Han Kwang-song', 'north_korea', 'FW', 2017, 2029, 75),
  p('glb_prk_kuk_ch', 'Jang Kuk-chol', 'north_korea', 'DF', 2011, 2027, 72),

  p('glb_lbn_matar', 'Mostafa Matar', 'lebanon', 'GK', 2019, 2029, 71),
  p('glb_lbn_melki', 'Felix Michel Melki', 'lebanon', 'DF', 2018, 2028, 72),
  p('glb_lbn_haddad_m', 'Mohamad Haidar', 'lebanon', 'MF', 2011, 2026, 72),
  p('glb_lbn_maatouk', 'Hassan Maatouk', 'lebanon', 'FW', 2006, 2025, 75),

  p('glb_mas_mokhtar', 'Mokhtar Dahari', 'malaysia', 'FW', 1972, 1985, 81),
  p('glb_mas_syihan', 'Syihan Hazmi', 'malaysia', 'GK', 2022, 2031, 71),
  p('glb_mas_cools', 'Dion Cools', 'malaysia', 'DF', 2021, 2030, 74),
  p('glb_mas_arif', 'Arif Aiman', 'malaysia', 'FW', 2021, 2034, 74),

  p('glb_ind_chhetri', 'Sunil Chhetri', 'india', 'FW', 2005, 2024, 77),
  p('glb_ind_gurpreet', 'Gurpreet Singh Sandhu', 'india', 'GK', 2011, 2027, 73),
  p('glb_ind_jhingan', 'Sandesh Jhingan', 'india', 'DF', 2015, 2027, 73),
  p('glb_ind_thapa', 'Anirudh Thapa', 'india', 'MF', 2017, 2029, 72),
  p('glb_ind_chhangte', 'Lallianzuala Chhangte', 'india', 'FW', 2015, 2029, 73),

  p('glb_kuw_kameel', 'Sulaiman Abdulghafoor', 'kuwait', 'GK', 2014, 2027, 70),
  p('glb_kuw_al_mutawa', 'Bader Al-Mutawa', 'kuwait', 'FW', 2003, 2022, 77),
  p('glb_kuw_al_sulaiman', 'Yousef Nasser', 'kuwait', 'FW', 2009, 2027, 72),
  p('glb_kuw_al_enezi', 'Sultan Al-Enezi', 'kuwait', 'MF', 2013, 2027, 71),

  p('glb_tkm_charyyev', 'Rasul Çaryýew', 'turkmenistan', 'GK', 2021, 2030, 69),
  p('glb_tkm_annagulyyev', 'Güýçmyrat Annagulyýew', 'turkmenistan', 'DF', 2019, 2029, 70),
  p('glb_tkm_mingazow', 'Ruslan Mingazow', 'turkmenistan', 'MF', 2009, 2027, 73),
  p('glb_tkm_amanow', 'Arslanmyrat Amanow', 'turkmenistan', 'FW', 2009, 2026, 72),

  p('glb_phi_etheridge', 'Neil Etheridge', 'philippines', 'GK', 2008, 2027, 75),
  p('glb_phi_younghusband', 'Phil Younghusband', 'philippines', 'FW', 2006, 2019, 74),
  p('glb_phi_tabinas', 'Jefferson Tabinas', 'philippines', 'DF', 2021, 2031, 71),
  p('glb_phi_holtmann', 'Gerrit Holtmann', 'philippines', 'FW', 2022, 2030, 74),

  p('glb_afg_azizi', 'Ovays Azizi', 'afghanistan', 'GK', 2015, 2027, 68),
  p('glb_afg_haroon', 'Haroon Fakhruddin Amiri', 'afghanistan', 'DF', 2007, 2025, 69),
  p('glb_afg_sharifi', 'Rahmat Akbari', 'afghanistan', 'MF', 2023, 2032, 70),
  p('glb_afg_musawi', 'Jabar Sharza', 'afghanistan', 'FW', 2019, 2028, 69),

  p('glb_hkg_yapp', 'Yapp Hung Fai', 'hong_kong', 'GK', 2010, 2027, 71),
  p('glb_hkg_gerbig', 'Oliver Gerbig', 'hong_kong', 'DF', 2023, 2032, 70),
  p('glb_hkg_tan', 'Tan Chun Lok', 'hong_kong', 'MF', 2015, 2028, 70),
  p('glb_hkg_orr', 'Matt Orr', 'hong_kong', 'FW', 2021, 2030, 71),

  p('glb_yem_al_sadi', 'Mohammed Ayash', 'yemen', 'GK', 2010, 2027, 68),
  p('glb_yem_al_matari', 'Abdulwasea Al-Matari', 'yemen', 'FW', 2013, 2028, 70),
  p('glb_yem_al_dahi', 'Omar Al-Dahi', 'yemen', 'MF', 2019, 2030, 70),

  p('glb_sin_sunny', 'Hassan Sunny', 'singapore', 'GK', 2004, 2024, 71),
  p('glb_sin_fandi_a', 'Fandi Ahmad', 'singapore', 'FW', 1979, 1997, 77),
  p('glb_sin_hariss', 'Hariss Harun', 'singapore', 'MF', 2007, 2027, 72),
  p('glb_sin_fandi_i', 'Ikhsan Fandi', 'singapore', 'FW', 2018, 2031, 72),

  p('glb_mdv_faisal', 'Mohamed Faisal', 'maldives', 'GK', 2015, 2027, 67),
  p('glb_mdv_ashfaq', 'Ali Ashfaq', 'maldives', 'FW', 2003, 2023, 74),
  p('glb_mdv_fasir', 'Ali Fasir', 'maldives', 'MF', 2010, 2027, 68),

  p('glb_tpe_pan', 'Pan Wen-chieh', 'chinese_taipei', 'GK', 2015, 2027, 67),
  p('glb_tpe_chen_pl', 'Chen Po-liang', 'chinese_taipei', 'MF', 2006, 2027, 71),
  p('glb_tpe_wu_c', 'Wu Chun-ching', 'chinese_taipei', 'FW', 2011, 2027, 69),

  p('glb_mya_kyaw_zp', 'Kyaw Zin Phyo', 'myanmar', 'GK', 2015, 2028, 67),
  p('glb_mya_maung', 'Maung Maung Lwin', 'myanmar', 'MF', 2015, 2028, 70),
  p('glb_mya_aung_t', 'Aung Thu', 'myanmar', 'FW', 2015, 2028, 70),

  p('glb_nep_limbu', 'Kiran Chemjong', 'nepal', 'GK', 2008, 2027, 68),
  p('glb_nep_tamang', 'Ananta Tamang', 'nepal', 'DF', 2015, 2028, 68),
  p('glb_nep_bista', 'Anjan Bista', 'nepal', 'FW', 2014, 2028, 69),

  p('glb_cam_keo_s', 'Keo Soksela', 'cambodia', 'GK', 2018, 2029, 67),
  p('glb_cam_chan_v', 'Chan Vathanaka', 'cambodia', 'FW', 2013, 2026, 70),
  p('glb_cam_chanthea', 'Sieng Chanthea', 'cambodia', 'FW', 2019, 2032, 69),

  p('glb_bhu_zangpo', 'Hari Gurung', 'bhutan', 'GK', 2009, 2025, 63),
  p('glb_bhu_gyeltshen', 'Chencho Gyeltshen', 'bhutan', 'FW', 2011, 2027, 69),
  p('glb_bhu_dorji', 'Tshering Dorji', 'bhutan', 'MF', 2011, 2026, 65),

  p('glb_ban_marma', 'Anisur Rahman Zico', 'bangladesh', 'GK', 2019, 2029, 67),
  p('glb_ban_bhuyan', 'Jamal Bhuyan', 'bangladesh', 'MF', 2013, 2027, 70),
  p('glb_ban_hossain_r', 'Rakib Hossain', 'bangladesh', 'FW', 2021, 2031, 68),

  p('glb_lao_souvannasangso', 'Keo-Oudone Souvannasangso', 'laos', 'GK', 2021, 2030, 64),
  p('glb_lao_vongchiengkham', 'Soukaphone Vongchiengkham', 'laos', 'MF', 2010, 2026, 68),
  p('glb_lao_bounkong', 'Bounphachan Bounkong', 'laos', 'FW', 2018, 2030, 68),

  p('glb_bru_nyaring', 'Haimie Nyaring', 'brunei', 'GK', 2019, 2029, 63),
  p('glb_bru_said', 'Adi Said', 'brunei', 'FW', 2012, 2026, 66),
  p('glb_bru_rahman_az', 'Azwan Ali Rahman', 'brunei', 'MF', 2014, 2027, 65),

  p('glb_mng_monkh_erdene', 'Enkhtaivany Mönkh-Erdene', 'mongolia', 'GK', 2018, 2029, 64),
  p('glb_mng_tsedenbal', 'Norjmoogiin Tsedenbal', 'mongolia', 'DF', 2009, 2026, 66),
  p('glb_mng_naranbold', 'Nyam-Osor Naranbold', 'mongolia', 'FW', 2014, 2027, 66),

  p('glb_mac_ho_mf', 'Ho Man Fai', 'macau', 'GK', 2011, 2027, 63),
  p('glb_mac_leong_ka', 'Leong Ka Hang', 'macau', 'FW', 2010, 2026, 66),
  p('glb_mac_torrao', 'Niki Torrão', 'macau', 'FW', 2011, 2026, 66),

  p('glb_tls_junildo', 'Junildo Pereira', 'timor_leste', 'GK', 2021, 2032, 64),
  p('glb_tls_gali', 'Paulo Gali', 'timor_leste', 'FW', 2018, 2032, 68),
  p('glb_tls_mouzinho', 'Mouzinho', 'timor_leste', 'FW', 2019, 2031, 66),

  p('glb_pak_butt', 'Yousuf Butt', 'pakistan', 'GK', 2012, 2027, 67),
  p('glb_pak_iqbal_e', 'Easah Suliman', 'pakistan', 'DF', 2023, 2031, 70),
  p('glb_pak_otis', 'Otis Khan', 'pakistan', 'MF', 2023, 2029, 69),

  p('glb_sri_perera', 'Sujan Perera', 'sri_lanka', 'GK', 2011, 2027, 65),
  p('glb_sri_raseek', 'Waseem Razeek', 'sri_lanka', 'FW', 2019, 2028, 67),
  p('glb_sri_kamal', 'Samdurson Kamal', 'sri_lanka', 'DF', 2021, 2030, 65),

  p('glb_gum_jaye', 'Dallas Jaye', 'guam', 'GK', 2012, 2026, 65),
  p('glb_gum_cunliffe', 'Jason Cunliffe', 'guam', 'FW', 2006, 2026, 68),
  p('glb_gum_matkin', 'Marcus Lopez', 'guam', 'MF', 2012, 2027, 66),

  // === ALL 22 REMAINING CONCACAF NATIONS ===
  p('glb_nca_rodriguez_m', 'Miguel Rodríguez', 'nicaragua', 'GK', 2022, 2032, 70),
  p('glb_nca_barrera', 'Juan Barrera', 'nicaragua', 'MF', 2009, 2027, 73),
  p('glb_nca_moreno_j', 'Jaime Moreno', 'nicaragua', 'FW', 2016, 2028, 72),

  p('glb_dom_valdez', 'Xavier Valdez', 'dominican_rep', 'GK', 2023, 2033, 70),
  p('glb_dom_firpo', 'Junior Firpo', 'dominican_rep', 'DF', 2024, 2031, 78),
  p('glb_dom_diaz_m', 'Mariano Díaz', 'dominican_rep', 'FW', 2013, 2027, 76),

  p('glb_guy_roberts_q', 'Quillan Roberts', 'guyana', 'GK', 2019, 2028, 68),
  p('glb_guy_bobb_t', 'Trayvon Bobb', 'guyana', 'MF', 2011, 2027, 69),
  p('glb_guy_moore_d', 'Deon Moore', 'guyana', 'FW', 2023, 2031, 70),

  p('glb_skn_archibald', 'Julani Archibald', 'st_kitts', 'GK', 2008, 2026, 68),
  p('glb_skn_sawyers', 'Romaine Sawyers', 'st_kitts', 'MF', 2012, 2027, 73),
  p('glb_skn_panayiotou', 'Harry Panayiotou', 'st_kitts', 'FW', 2014, 2027, 70),

  p('glb_atg_martin', 'Nick Townsend', 'antigua_barbuda', 'GK', 2022, 2030, 68),
  p('glb_atg_byers', 'Peter Byers', 'antigua_barbuda', 'FW', 2004, 2022, 70),
  p('glb_atg_thomas_j', 'Josh Parker', 'antigua_barbuda', 'FW', 2010, 2026, 70),

  p('glb_pur_serrano', 'Joel Serrano', 'puerto_rico', 'GK', 2021, 2031, 67),
  p('glb_pur_rivera_r', 'Riccardo Rivera', 'puerto_rico', 'FW', 2016, 2028, 69),
  p('glb_pur_antonetti', 'Leandro Antonetti', 'puerto_rico', 'FW', 2022, 2033, 71),

  p('glb_cub_arozarena', 'Raiko Arozarena', 'cuba', 'GK', 2022, 2031, 70),
  p('glb_cub_paradela', 'Luis Paradela', 'cuba', 'FW', 2018, 2029, 73),
  p('glb_cub_hernandez_o', 'Onel Hernández', 'cuba', 'FW', 2021, 2028, 74),

  p('glb_ber_eve', 'Dale Eve', 'bermuda', 'GK', 2011, 2028, 68),
  p('glb_ber_wells', 'Nahki Wells', 'bermuda', 'FW', 2007, 2026, 75),
  p('glb_ber_leverock', 'Dante Leverock', 'bermuda', 'DF', 2015, 2027, 69),

  p('glb_lca_peters', 'Vino Barclett', 'st_lucia', 'GK', 2017, 2028, 66),
  p('glb_lca_remy', 'Caniggia Elva', 'st_lucia', 'FW', 2023, 2031, 70),
  p('glb_lca_frederick', 'Kurt Frederick', 'st_lucia', 'DF', 2010, 2026, 67),

  p('glb_grn_belfon', 'Jason Belfon', 'grenada', 'GK', 2013, 2027, 67),
  p('glb_grn_charles_d', 'Shandon Baptiste', 'grenada', 'MF', 2022, 2031, 74),
  p('glb_grn_frank', 'Regan Charles-Cook', 'grenada', 'FW', 2021, 2030, 72),

  p('glb_vin_oliver', 'Jadiel Chance', 'st_vincent', 'GK', 2019, 2029, 65),
  p('glb_vin_stewart', 'Cornelius Stewart', 'st_vincent', 'FW', 2007, 2027, 69),
  p('glb_vin_samuel', 'Oalex Anderson', 'st_vincent', 'FW', 2014, 2028, 69),

  p('glb_blz_tillett', 'Charles Tillett', 'belize', 'GK', 2021, 2031, 65),
  p('glb_blz_mccauley', 'Deon McCaulay', 'belize', 'FW', 2007, 2025, 70),
  p('glb_blz_bernardez', 'Krisean Lopez', 'belize', 'MF', 2018, 2029, 67),

  p('glb_msr_brooks', 'Corrin Brooks-Meade', 'montserrat', 'GK', 2015, 2027, 66),
  p('glb_msr_taylor_l', 'Lyle Taylor', 'montserrat', 'FW', 2015, 2027, 73),
  p('glb_msr_comley', 'Brandon Comley', 'montserrat', 'MF', 2018, 2028, 70),

  p('glb_brb_brathwaite', 'Liam Brathwaite', 'barbados', 'GK', 2021, 2030, 65),
  p('glb_brb_hope', 'Hallam Hope', 'barbados', 'FW', 2018, 2028, 70),
  p('glb_brb_jules', 'Thierry Gale', 'barbados', 'FW', 2018, 2032, 71),

  p('glb_dma_prince', 'Glenson Prince', 'dominica', 'GK', 2005, 2027, 65),
  p('glb_dma_wade', 'Julian Wade', 'dominica', 'FW', 2010, 2026, 68),
  p('glb_dma_joseph_t', 'Travist Joseph', 'dominica', 'MF', 2015, 2029, 66),

  p('glb_aru_lent', 'Matthew Lentink', 'aruba', 'GK', 2014, 2028, 65),
  p('glb_aru_groothusen', 'Terence Groothusen', 'aruba', 'FW', 2019, 2029, 68),
  p('glb_aru_ostiana', 'Rovien Ostiana', 'aruba', 'MF', 2023, 2032, 67),

  p('glb_cay_powery', 'Lachlin Lambert', 'cayman_islands', 'GK', 2022, 2031, 63),
  p('glb_cay_ebanks', 'Mark Ebanks', 'cayman_islands', 'FW', 2010, 2026, 65),
  p('glb_cay_duval', 'Mason Duval', 'cayman_islands', 'FW', 2022, 2032, 65),

  p('glb_bah_julmis', 'Ian Lowe', 'bahamas', 'GK', 2019, 2029, 63),
  p('glb_bah_st_fleur', 'Lesly St. Fleur', 'bahamas', 'FW', 2006, 2026, 67),
  p('glb_bah_hepple', 'Cameron Hepple', 'bahamas', 'MF', 2004, 2022, 66),

  p('glb_tca_brooks', 'Sebastian Turbyfield', 'turks_caicos', 'GK', 2021, 2031, 62),
  p('glb_tca_forbes_b', 'Billy Forbes', 'turks_caicos', 'FW', 2008, 2027, 66),
  p('glb_tca_paul', 'Junior Paul', 'turks_caicos', 'FW', 2019, 2030, 64),

  p('glb_vgb_bonner', 'Frankie Beckles', 'british_virgin', 'GK', 2022, 2031, 62),
  p('glb_vgb_chalwell', 'Luka Chalwell', 'british_virgin', 'MF', 2021, 2033, 64),
  p('glb_vgb_williams_t', 'Tyler Forbes', 'british_virgin', 'FW', 2018, 2030, 64),

  p('glb_vir_brown_l', 'Lionel Brown', 'us_virgin', 'GK', 2019, 2027, 62),
  p('glb_vir_mack', 'J.C. Mack', 'us_virgin', 'MF', 2018, 2028, 65),
  p('glb_vir_joseph_r', 'Rakeem Joseph', 'us_virgin', 'FW', 2018, 2030, 64),

  p('glb_aia_lawrence', 'Danniell Bailey', 'anguilla', 'GK', 2021, 2030, 62),
  p('glb_aia_gumbs', 'Kapil Beke', 'anguilla', 'DF', 2015, 2027, 63),
  p('glb_aia_bryan', 'Lamar Carpenter', 'anguilla', 'FW', 2021, 2032, 64),

  // === ALL 6 REMAINING OFC NATIONS ===
  p('glb_van_sablan', 'James Chilia', 'vanuatu', 'GK', 2022, 2031, 64),
  p('glb_van_kaltak', 'Brian Kaltak', 'vanuatu', 'DF', 2011, 2028, 72),
  p('glb_van_spokeyjack', 'Jonathan Spokeyjack', 'vanuatu', 'FW', 2019, 2030, 67),

  p('glb_png_warisan', 'Ronald Warisan', 'papua_new_guinea', 'GK', 2014, 2027, 65),
  p('glb_png_gunemba', 'Raymond Gunemba', 'papua_new_guinea', 'FW', 2012, 2026, 68),
  p('glb_png_keppo', 'Ati Kepo', 'papua_new_guinea', 'FW', 2019, 2030, 67),

  p('glb_sam_pita', 'Pele Fatu', 'samoa', 'GK', 2021, 2031, 62),
  p('glb_sam_taylor_d', 'Desmond Fa\'aiuaso', 'samoa', 'FW', 2001, 2016, 65),
  p('glb_sam_malo', 'Johnny Hall', 'samoa', 'FW', 2015, 2026, 65),

  p('glb_asa_salapu', 'Nicky Salapu', 'american_samoa', 'GK', 2001, 2024, 62),
  p('glb_asa_saelua', 'Jaiyah Saelua', 'american_samoa', 'DF', 2004, 2024, 63),
  p('glb_asa_ott', 'Ramin Ott', 'american_samoa', 'FW', 2004, 2019, 64),

  p('glb_cok_jamieson', 'Tahiri Elikana', 'cook_islands', 'GK', 2011, 2026, 62),
  p('glb_cok_saghabi', 'Taylor Saghabi', 'cook_islands', 'FW', 2011, 2027, 65),
  p('glb_cok_tiputoa', 'Harlem Simiona', 'cook_islands', 'MF', 2015, 2027, 63),

  p('glb_tga_maile', 'Semisi Otukolo', 'tonga', 'GK', 2019, 2029, 62),
  p('glb_tga_polovili', 'Hemaloto Polovili', 'tonga', 'FW', 2015, 2027, 64),
  p('glb_tga_teu', 'Kilifi Uele', 'tonga', 'MF', 1996, 2018, 64),

  // === DEFUNCT HISTORICAL NATIONS WITH ERA-SPECIFIC REAL PLAYERS ===
  // Saarland (1950–1956)
  p('glb_saa_strempel', 'Erwin Strempel', 'saarland', 'GK', 1950, 1956, 77),
  p('glb_saa_philippi', 'Waldemar Philippi', 'saarland', 'DF', 1950, 1956, 78),
  p('glb_saa_binkert', 'Herbert Binkert', 'saarland', 'FW', 1950, 1956, 80),
  p('glb_saa_martin_h', 'Herbert Martin', 'saarland', 'FW', 1950, 1956, 79),
  p('glb_saa_siedl', 'Gerhard Siedl', 'saarland', 'MF', 1950, 1956, 79),

  // South Vietnam (1949–1975)
  p('glb_svn_tam_lang', 'Phạm Huỳnh Tam Lang', 'south_vietnam', 'DF', 1960, 1975, 76),
  p('glb_svn_thoi_vinh', 'Đỗ Thới Vinh', 'south_vietnam', 'MF', 1956, 1968, 75),
  p('glb_svn_van_ngon', 'Nguyễn Văn Ngôn', 'south_vietnam', 'FW', 1958, 1970, 74),
  p('glb_svn_van_nhung', 'Trần Văn Nhung', 'south_vietnam', 'FW', 1954, 1964, 74),

  // South Yemen (1965–1990)
  p('glb_sym_al_mass', 'Abubakar Al-Mass', 'south_yemen', 'FW', 1975, 1990, 72),
  p('glb_sym_al_khorabi', 'Jamal Al-Khorabi', 'south_yemen', 'MF', 1978, 1990, 70),
  p('glb_sym_al_hariri', 'Abdullah Al-Hariri', 'south_yemen', 'DF', 1975, 1989, 70),

  // East Germany additions (1949–1990)
  p('glb_gdr_croy', 'Jürgen Croy', 'east_germany', 'GK', 1967, 1981, 86),
  p('glb_gdr_kreische', 'Hans-Jürgen Kreische', 'east_germany', 'FW', 1968, 1975, 84),
  p('glb_gdr_hoffmann', 'Martin Hoffmann', 'east_germany', 'FW', 1973, 1981, 84),
  p('glb_gdr_kirsten', 'Ulf Kirsten', 'east_germany', 'FW', 1985, 1990, 86),
  p('glb_gdr_doll', 'Thomas Doll', 'east_germany', 'MF', 1986, 1990, 84),
  p('glb_gdr_sammer', 'Matthias Sammer', 'east_germany', 'DF', 1986, 1990, 85),

  // Bohemia (1906–1909)
  p('glb_boh_kosek', 'Jan Košek', 'bohemia', 'FW', 1903, 1914, 83),
  p('glb_boh_belka', 'Josef Bělka', 'bohemia', 'FW', 1906, 1912, 81),
  p('glb_boh_kozeluh', 'Karel Koželuh', 'bohemia', 'MF', 1906, 1914, 80),

  // Russian Empire (1912–1918)
  p('glb_rem_butusov', 'Vasily Butusov', 'rus_emp', 'FW', 1911, 1918, 79),
  p('glb_rem_smirnov', 'Mikhail Smirnov', 'rus_emp', 'FW', 1911, 1916, 77),
  p('glb_rem_zhitarev', 'Vasily Zhitarev', 'rus_emp', 'FW', 1912, 1918, 78),
  p('glb_rem_favorsky', 'Lev Favorsky', 'rus_emp', 'GK', 1911, 1915, 76),

  // Ireland (IFA) (1882–1922)
  p('glb_iru_stanfield', 'Olphert Stanfield', 'ireland_united', 'FW', 1887, 1897, 81),
  p('glb_iru_gillespie', 'Billy Gillespie', 'ireland_united', 'FW', 1913, 1930, 83),
  p('glb_iru_harris', 'Val Harris', 'ireland_united', 'DF', 1906, 1914, 80),
  p('glb_iru_scott', 'Elisha Scott', 'ireland_united', 'GK', 1920, 1936, 84),

  // Dutch East Indies (1934–1945)
  p('glb_dei_nawir', 'Achmad Nawir', 'dutch_east_indies', 'MF', 1934, 1945, 74),
  p('glb_dei_tan', 'Tan Mo Heng', 'dutch_east_indies', 'GK', 1934, 1942, 72),
  p('glb_dei_taihuttu', 'Hans Taihuttu', 'dutch_east_indies', 'FW', 1934, 1942, 72),
  p('glb_dei_pattiwael', 'Isaak Pattiwael', 'dutch_east_indies', 'FW', 1934, 1942, 72),

  // Malaya / early precursors inherited by historical nations
  p('glb_mas_ghani', 'Abdul Ghani Minhat', 'malaysia', 'FW', 1953, 1966, 80),
  p('glb_zim_shaya', 'George Shaya', 'zimbabwe', 'FW', 1965, 1980, 78),
  p('glb_ben_houngbedji', 'Gaston Houngbédji', 'benin', 'FW', 1964, 1975, 71),
  p('glb_tan_tenge', 'Gibson Sembuli', 'tanzania', 'FW', 1964, 1976, 71),
  p('glb_yem_al_ahmadi', 'Ali Al-Nono', 'yemen', 'FW', 2000, 2010, 74),

  // === ROUND OUT 1-2 PLAYER NATIONS TO >= 3 ===
  p('glb_bfa_koffi', 'Hervé Koffi', 'burkina_faso', 'GK', 2016, 2030, 76),
  p('glb_bfa_traore_b', 'Bertrand Traoré', 'burkina_faso', 'FW', 2011, 2028, 79),

  p('glb_lbr_debbah', 'James Debbah', 'liberia', 'FW', 1986, 2004, 78),
  p('glb_lbr_dorley', 'Oscar Dorley', 'liberia', 'MF', 2015, 2029, 75),

  p('glb_qat_barsham', 'Meshaal Barsham', 'qatar', 'GK', 2020, 2031, 75),
  p('glb_qat_al_haydos', 'Hassan Al-Haydos', 'qatar', 'FW', 2008, 2026, 77),

  p('glb_irq_hasan_j', 'Jalal Hassan', 'iraq', 'GK', 2011, 2027, 74),
  p('glb_irq_mahmoud', 'Younis Mahmoud', 'iraq', 'FW', 2002, 2016, 81),

  p('glb_jor_abdulali', 'Yazeed Abulaila', 'jordan', 'GK', 2017, 2029, 74),
  p('glb_jor_al_arabi', 'Yazan Al-Arab', 'jordan', 'DF', 2017, 2029, 75),

  p('glb_chn_yan', 'Yan Junling', 'china', 'GK', 2015, 2028, 74),
  p('glb_chn_fan_z', 'Fan Zhiyi', 'china', 'DF', 1992, 2002, 81),

  p('glb_tha_khammai', 'Patiwat Khammai', 'thailand', 'GK', 2021, 2030, 72),
  p('glb_tha_bunmathan', 'Theerathon Bunmathan', 'thailand', 'DF', 2010, 2027, 76),

  p('glb_vie_filip', 'Nguyễn Filip', 'vietnam', 'GK', 2024, 2031, 74),
  p('glb_vie_cong_v', 'Lê Công Vinh', 'vietnam', 'FW', 2004, 2016, 77),

  p('glb_idn_paes', 'Maarten Paes', 'indonesia', 'GK', 2024, 2032, 76),
  p('glb_idn_verdonk', 'Calvin Verdonk', 'indonesia', 'DF', 2024, 2031, 76),

  p('glb_pan_mosquera', 'Orlando Mosquera', 'panama', 'GK', 2020, 2031, 74),
  p('glb_pan_murillo', 'Michael Amir Murillo', 'panama', 'DF', 2016, 2029, 78),

  p('glb_crc_ruiz_b', 'Bryan Ruiz', 'costa_rica', 'MF', 2005, 2022, 82),
  p('glb_crc_campbell', 'Joel Campbell', 'costa_rica', 'FW', 2011, 2026, 78),

  p('glb_jam_blake', 'Andre Blake', 'jamaica', 'GK', 2014, 2028, 79),
  p('glb_jam_pinnock', 'Ethan Pinnock', 'jamaica', 'DF', 2021, 2029, 78),

  p('glb_hai_placide', 'Johny Placide', 'haiti', 'GK', 2011, 2027, 73),
  p('glb_hai_sanon', 'Emmanuel Sanon', 'haiti', 'FW', 1970, 1981, 80),

  p('glb_fij_tamanisau', 'Simione Tamanisau', 'fiji', 'GK', 2003, 2023, 66),
  p('glb_fij_dunadamu', 'Maciu Dunadamu', 'fiji', 'FW', 2007, 2015, 67),
];
