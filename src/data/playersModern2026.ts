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

// Expanded 2022–2026 international squads for major & mid-tier nations
export const MODERN_2026_PLAYERS: HistoricalPlayer[] = [
  // === ENGLAND === (already: Harry Kane, Jude Bellingham, Bukayo Saka, Phil Foden, John Stones, Jordan Pickford)
  p('m26_eng_rice', 'Declan Rice', 'england', 'MF', 2019, 2031, 89),
  p('m26_eng_palmer', 'Cole Palmer', 'england', 'MF', 2023, 2035, 88),
  p('m26_eng_arnold', 'Trent Alexander-Arnold', 'england', 'DF', 2018, 2031, 87),
  p('m26_eng_guehi', 'Marc Guéhi', 'england', 'DF', 2022, 2033, 85),
  p('m26_eng_watkins', 'Ollie Watkins', 'england', 'FW', 2021, 2030, 84),
  p('m26_eng_gordon', 'Anthony Gordon', 'england', 'FW', 2024, 2034, 84),
  p('m26_eng_konsa', 'Ezri Konsa', 'england', 'DF', 2024, 2032, 83),
  p('m26_eng_henderson', 'Dean Henderson', 'england', 'GK', 2020, 2031, 81),
  p('m26_eng_mainoo', 'Kobbie Mainoo', 'england', 'MF', 2024, 2037, 83),

  // === FRANCE === (already: Kanté, Mbappé, Saliba, Tchouaméni, Maignan)
  p('m26_fra_dembele', 'Ousmane Dembélé', 'france', 'FW', 2016, 2030, 88),
  p('m26_fra_camavinga', 'Eduardo Camavinga', 'france', 'MF', 2020, 2035, 86),
  p('m26_fra_kounde', 'Jules Koundé', 'france', 'DF', 2021, 2032, 86),
  p('m26_fra_hernandez', 'Theo Hernández', 'france', 'DF', 2021, 2031, 86),
  p('m26_fra_konate', 'Ibrahima Konaté', 'france', 'DF', 2022, 2032, 86),
  p('m26_fra_thuram_m', 'Marcus Thuram', 'france', 'FW', 2020, 2030, 84),
  p('m26_fra_olise', 'Michael Olise', 'france', 'FW', 2024, 2035, 86),
  p('m26_fra_rabiot', 'Adrien Rabiot', 'france', 'MF', 2016, 2029, 84),
  p('m26_fra_barcola', 'Bradley Barcola', 'france', 'FW', 2024, 2035, 85),
  p('m26_fra_chevalier', 'Lucas Chevalier', 'france', 'GK', 2025, 2036, 83),

  // === SPAIN === (already: Rodri, Pedri, Lamine Yamal, Nico Williams, Unai Simón)
  p('m26_esp_olmo', 'Dani Olmo', 'spain', 'MF', 2019, 2031, 86),
  p('m26_esp_ruiz', 'Fabián Ruiz', 'spain', 'MF', 2019, 2030, 86),
  p('m26_esp_carvajal', 'Dani Carvajal', 'spain', 'DF', 2014, 2027, 85),
  p('m26_esp_laporte', 'Aymeric Laporte', 'spain', 'DF', 2021, 2028, 84),
  p('m26_esp_cucurella', 'Marc Cucurella', 'spain', 'DF', 2021, 2031, 85),
  p('m26_esp_cubarsi', 'Pau Cubarsí', 'spain', 'DF', 2024, 2038, 84),
  p('m26_esp_oyarzabal', 'Mikel Oyarzabal', 'spain', 'FW', 2016, 2030, 84),
  p('m26_esp_morata', 'Álvaro Morata', 'spain', 'FW', 2014, 2027, 83),
  p('m26_esp_raya', 'David Raya', 'spain', 'GK', 2022, 2031, 85),
  p('m26_esp_merino', 'Mikel Merino', 'spain', 'MF', 2020, 2030, 84),

  // === GERMANY === (already: Musiala, Wirtz, Rüdiger)
  p('m26_ger_kimmich', 'Joshua Kimmich', 'germany', 'DF', 2016, 2029, 88),
  p('m26_ger_havertz', 'Kai Havertz', 'germany', 'FW', 2018, 2032, 85),
  p('m26_ger_tah', 'Jonathan Tah', 'germany', 'DF', 2016, 2030, 85),
  p('m26_ger_schlotterbeck', 'Nico Schlotterbeck', 'germany', 'DF', 2022, 2033, 84),
  p('m26_ger_pavlovic', 'Aleksandar Pavlović', 'germany', 'MF', 2024, 2036, 83),
  p('m26_ger_stiller', 'Angelo Stiller', 'germany', 'MF', 2024, 2034, 83),
  p('m26_ger_raum', 'David Raum', 'germany', 'DF', 2021, 2031, 82),
  p('m26_ger_ter_stegen', 'Marc-André ter Stegen', 'germany', 'GK', 2012, 2028, 86),
  p('m26_ger_bauman', 'Oliver Baumann', 'germany', 'GK', 2024, 2028, 82),
  p('m26_ger_kleindienst', 'Tim Kleindienst', 'germany', 'FW', 2024, 2030, 82),

  // === PORTUGAL === (already: Ronaldo, Bruno Fernandes, Bernardo Silva, Rúben Dias, Rafael Leão)
  p('m26_por_vitinha', 'Vitinha', 'portugal', 'MF', 2022, 2033, 88),
  p('m26_por_mendes', 'Nuno Mendes', 'portugal', 'DF', 2021, 2034, 87),
  p('m26_por_costa', 'Diogo Costa', 'portugal', 'GK', 2021, 2033, 86),
  p('m26_por_neves_j', 'João Neves', 'portugal', 'MF', 2023, 2037, 86),
  p('m26_por_inacio', 'Gonçalo Inácio', 'portugal', 'DF', 2023, 2034, 84),
  p('m26_por_dalot', 'Diogo Dalot', 'portugal', 'DF', 2021, 2032, 83),
  p('m26_por_neto', 'Pedro Neto', 'portugal', 'FW', 2020, 2032, 84),
  p('m26_por_ramos', 'Gonçalo Ramos', 'portugal', 'FW', 2022, 2033, 83),

  // === NETHERLANDS === (already: Van Dijk, De Jong, Gakpo)
  p('m26_ned_simons', 'Xavi Simons', 'netherlands', 'MF', 2022, 2035, 86),
  p('m26_ned_reijnders', 'Tijjani Reijnders', 'netherlands', 'MF', 2023, 2032, 86),
  p('m26_ned_frimpong', 'Jeremie Frimpong', 'netherlands', 'DF', 2023, 2033, 85),
  p('m26_ned_dumfries', 'Denzel Dumfries', 'netherlands', 'DF', 2018, 2029, 85),
  p('m26_ned_van_de_ven', 'Micky van de Ven', 'netherlands', 'DF', 2023, 2034, 84),
  p('m26_ned_ake', 'Nathan Aké', 'netherlands', 'DF', 2017, 2029, 84),
  p('m26_ned_gravenberch', 'Ryan Gravenberch', 'netherlands', 'MF', 2021, 2034, 85),
  p('m26_ned_verbruggen', 'Bart Verbruggen', 'netherlands', 'GK', 2023, 2035, 83),
  p('m26_ned_depay', 'Memphis Depay', 'netherlands', 'FW', 2013, 2028, 83),
  p('m26_ned_malen', 'Donyell Malen', 'netherlands', 'FW', 2019, 2031, 83),

  // === ITALY === (already: Donnarumma, Barella, Bastoni)
  p('m26_ita_tonali', 'Sandro Tonali', 'italy', 'MF', 2019, 2033, 86),
  p('m26_ita_dimarco', 'Federico Dimarco', 'italy', 'DF', 2022, 2031, 86),
  p('m26_ita_calafiori', 'Riccardo Calafiori', 'italy', 'DF', 2024, 2035, 85),
  p('m26_ita_buongiorno', 'Alessandro Buongiorno', 'italy', 'DF', 2023, 2032, 84),
  p('m26_ita_di_lorenzo', 'Giovanni Di Lorenzo', 'italy', 'DF', 2019, 2028, 82),
  p('m26_ita_frattesi', 'Davide Frattesi', 'italy', 'MF', 2022, 2032, 83),
  p('m26_ita_retegui', 'Mateo Retegui', 'italy', 'FW', 2023, 2032, 84),
  p('m26_ita_kean', 'Moise Kean', 'italy', 'FW', 2018, 2032, 83),
  p('m26_ita_chiesa', 'Federico Chiesa', 'italy', 'FW', 2018, 2030, 83),
  p('m26_ita_vicario', 'Guglielmo Vicario', 'italy', 'GK', 2024, 2031, 84),

  // === ARGENTINA === (already: Messi, Emiliano Martínez, Julián Álvarez, Mac Allister)
  p('m26_arg_lautaro', 'Lautaro Martínez', 'argentina', 'FW', 2018, 2031, 89),
  p('m26_arg_enzo', 'Enzo Fernández', 'argentina', 'MF', 2022, 2033, 87),
  p('m26_arg_romero', 'Cristian Romero', 'argentina', 'DF', 2021, 2032, 87),
  p('m26_arg_lisandro', 'Lisandro Martínez', 'argentina', 'DF', 2019, 2031, 86),
  p('m26_arg_de_paul', 'Rodrigo De Paul', 'argentina', 'MF', 2018, 2028, 85),
  p('m26_arg_molina', 'Nahuel Molina', 'argentina', 'DF', 2021, 2031, 83),
  p('m26_arg_tagliafico', 'Nicolás Tagliafico', 'argentina', 'DF', 2017, 2028, 82),
  p('m26_arg_nico_g', 'Nicolás González', 'argentina', 'FW', 2019, 2031, 83),
  p('m26_arg_garnacho', 'Alejandro Garnacho', 'argentina', 'FW', 2023, 2037, 83),
  p('m26_arg_rulli', 'Gerónimo Rulli', 'argentina', 'GK', 2018, 2029, 81),

  // === BRAZIL === (already: Neymar Jr., Alisson Becker, Vinícius Jr., Rodrygo, Marquinhos)
  p('m26_bra_raphinha', 'Raphinha', 'brazil', 'FW', 2021, 2030, 89),
  p('m26_bra_gabriel', 'Gabriel Magalhães', 'brazil', 'DF', 2023, 2032, 87),
  p('m26_bra_guimaraes', 'Bruno Guimarães', 'brazil', 'MF', 2020, 2031, 86),
  p('m26_bra_paqueta', 'Lucas Paquetá', 'brazil', 'MF', 2018, 2030, 84),
  p('m26_bra_ederson', 'Ederson Moraes', 'brazil', 'GK', 2017, 2029, 86),
  p('m26_bra_danilo', 'Danilo', 'brazil', 'DF', 2011, 2026, 81),
  p('m26_bra_militao', 'Éder Militão', 'brazil', 'DF', 2018, 2031, 85),
  p('m26_bra_gerson', 'Gerson', 'brazil', 'MF', 2021, 2030, 82),
  p('m26_bra_estevao', 'Estêvão', 'brazil', 'FW', 2024, 2038, 83),
  p('m26_bra_igor_jesus', 'Igor Jesus', 'brazil', 'FW', 2024, 2033, 81),

  // === URUGUAY === (already: Federico Valverde)
  p('m26_uru_nunez', 'Darwin Núñez', 'uruguay', 'FW', 2019, 2032, 85),
  p('m26_uru_araujo', 'Ronald Araújo', 'uruguay', 'DF', 2020, 2032, 86),
  p('m26_uru_gimenez', 'José María Giménez', 'uruguay', 'DF', 2013, 2028, 84),
  p('m26_uru_ugarte', 'Manuel Ugarte', 'uruguay', 'MF', 2021, 2034, 84),
  p('m26_uru_bentancur', 'Rodrigo Bentancur', 'uruguay', 'MF', 2017, 2030, 84),
  p('m26_uru_de_la_cruz', 'Nicolás de la Cruz', 'uruguay', 'MF', 2020, 2030, 83),
  p('m26_uru_pellistri', 'Facundo Pellistri', 'uruguay', 'FW', 2022, 2034, 81),
  p('m26_uru_olivera', 'Mathías Olivera', 'uruguay', 'DF', 2022, 2031, 82),
  p('m26_uru_rochet', 'Sergio Rochet', 'uruguay', 'GK', 2022, 2029, 82),
  p('m26_uru_araujo_m', 'Maximiliano Araújo', 'uruguay', 'FW', 2023, 2033, 81),

  // === COLOMBIA === (already: James Rodríguez, Luis Díaz)
  p('m26_col_munoz', 'Daniel Muñoz', 'colombia', 'DF', 2021, 2030, 84),
  p('m26_col_sanchez', 'Davinson Sánchez', 'colombia', 'DF', 2016, 2030, 83),
  p('m26_col_lerma', 'Jefferson Lerma', 'colombia', 'MF', 2017, 2028, 82),
  p('m26_col_rios', 'Richard Ríos', 'colombia', 'MF', 2023, 2033, 83),
  p('m26_col_arias', 'Jhon Arias', 'colombia', 'FW', 2022, 2031, 83),
  p('m26_col_duran', 'Jhon Durán', 'colombia', 'FW', 2022, 2035, 83),
  p('m26_col_vargas', 'Camilo Vargas', 'colombia', 'GK', 2014, 2027, 81),
  p('m26_col_cuesta', 'Carlos Cuesta', 'colombia', 'DF', 2021, 2032, 81),
  p('m26_col_mojica', 'Johan Mojica', 'colombia', 'DF', 2015, 2028, 80),

  // === CHILE === (previously 0 active in 2026!)
  p('m26_chi_maripan', 'Guillermo Maripán', 'chile', 'DF', 2017, 2028, 79),
  p('m26_chi_suazo', 'Gabriel Suazo', 'chile', 'DF', 2017, 2030, 79),
  p('m26_chi_diaz', 'Paulo Díaz', 'chile', 'DF', 2015, 2028, 80),
  p('m26_chi_pulgar', 'Erick Pulgar', 'chile', 'MF', 2015, 2028, 79),
  p('m26_chi_osorio', 'Darío Osorio', 'chile', 'FW', 2022, 2036, 79),
  p('m26_chi_brereton', 'Ben Brereton Díaz', 'chile', 'FW', 2021, 2031, 79),
  p('m26_chi_valdes', 'Diego Valdés', 'chile', 'MF', 2015, 2028, 79),
  p('m26_chi_nunez_m', 'Marcelino Núñez', 'chile', 'MF', 2021, 2033, 78),
  p('m26_chi_cortes', 'Brayan Cortés', 'chile', 'GK', 2018, 2029, 78),
  p('m26_chi_aravena', 'Alexander Aravena', 'chile', 'FW', 2023, 2034, 77),

  // === ECUADOR === (already: Caicedo, Hincapié, Pacho, Plata)
  p('m26_ecu_estupinan', 'Pervis Estupiñán', 'ecuador', 'DF', 2019, 2031, 83),
  p('m26_ecu_valencia_e', 'Enner Valencia', 'ecuador', 'FW', 2012, 2027, 81),
  p('m26_ecu_paez', 'Kendry Páez', 'ecuador', 'MF', 2023, 2039, 81),
  p('m26_ecu_galindez', 'Hernán Galíndez', 'ecuador', 'GK', 2021, 2027, 79),
  p('m26_ecu_franco', 'Alan Franco', 'ecuador', 'MF', 2018, 2030, 79),
  p('m26_ecu_sarmiento', 'Jeremy Sarmiento', 'ecuador', 'FW', 2021, 2034, 78),

  // === PARAGUAY === (already: Almirón, Gómez, Enciso, Sanabria)
  p('m26_par_fernandez', 'Gatito Fernández', 'paraguay', 'GK', 2014, 2027, 78),
  p('m26_par_alderete', 'Omar Alderete', 'paraguay', 'DF', 2018, 2030, 80),
  p('m26_par_alonso', 'Junior Alonso', 'paraguay', 'DF', 2013, 2027, 79),
  p('m26_par_villasanti', 'Mathías Villasanti', 'paraguay', 'MF', 2019, 2030, 79),
  p('m26_par_bobadilla', 'Damián Bobadilla', 'paraguay', 'MF', 2024, 2034, 78),
  p('m26_par_sosa', 'Ramón Sosa', 'paraguay', 'FW', 2022, 2032, 80),

  // === CROATIA === (already: Modrić, Gvardiol)
  p('m26_cro_kovacic', 'Mateo Kovačić', 'croatia', 'MF', 2013, 2029, 86),
  p('m26_cro_livakovic', 'Dominik Livaković', 'croatia', 'GK', 2017, 2030, 84),
  p('m26_cro_stanisic', 'Josip Stanišić', 'croatia', 'DF', 2021, 2033, 83),
  p('m26_cro_sutalo', 'Josip Šutalo', 'croatia', 'DF', 2022, 2033, 83),
  p('m26_cro_kramaric', 'Andrej Kramarić', 'croatia', 'FW', 2014, 2028, 84),
  p('m26_cro_sucic', 'Petar Sučić', 'croatia', 'MF', 2024, 2036, 82),
  p('m26_cro_baturina', 'Martin Baturina', 'croatia', 'MF', 2023, 2036, 82),
  p('m26_cro_budimir', 'Ante Budimir', 'croatia', 'FW', 2020, 2028, 82),
  p('m26_cro_perisic', 'Ivan Perišić', 'croatia', 'FW', 2011, 2027, 82),

  // === BELGIUM === (already: De Bruyne, Courtois, Lukaku)
  p('m26_bel_doku', 'Jérémy Doku', 'belgium', 'FW', 2020, 2034, 85),
  p('m26_bel_onana_a', 'Amadou Onana', 'belgium', 'MF', 2022, 2034, 84),
  p('m26_bel_tielemans', 'Youri Tielemans', 'belgium', 'MF', 2016, 2030, 84),
  p('m26_bel_trossard', 'Leandro Trossard', 'belgium', 'FW', 2020, 2029, 84),
  p('m26_bel_openda', 'Loïs Openda', 'belgium', 'FW', 2022, 2033, 84),
  p('m26_bel_theate', 'Arthur Theate', 'belgium', 'DF', 2021, 2032, 82),
  p('m26_bel_castagne', 'Timothy Castagne', 'belgium', 'DF', 2018, 2029, 82),
  p('m26_bel_de_cuyper', 'Maxim De Cuyper', 'belgium', 'DF', 2024, 2033, 81),
  p('m26_bel_debast', 'Zeno Debast', 'belgium', 'DF', 2022, 2035, 81),

  // === SWITZERLAND === (already: Xhaka, Akanji, Kobel, Embolo)
  p('m26_sui_freuler', 'Remo Freuler', 'switzerland', 'MF', 2017, 2028, 81),
  p('m26_sui_vargas', 'Ruben Vargas', 'switzerland', 'FW', 2019, 2031, 80),
  p('m26_sui_ndoye', 'Dan Ndoye', 'switzerland', 'FW', 2022, 2033, 81),
  p('m26_sui_aNdrei', 'Michel Aebischer', 'switzerland', 'MF', 2019, 2030, 80),
  p('m26_sui_elvedi', 'Nico Elvedi', 'switzerland', 'DF', 2016, 2029, 80),
  p('m26_sui_rodriguez', 'Ricardo Rodríguez', 'switzerland', 'DF', 2011, 2027, 79),

  // === DENMARK === (already: Eriksen, Højlund, Christensen, Hjulmand)
  p('m26_den_schmeichel_k', 'Kasper Schmeichel', 'denmark', 'GK', 2013, 2027, 81),
  p('m26_den_hojbjerg', 'Pierre-Emile Højbjerg', 'denmark', 'MF', 2014, 2029, 83),
  p('m26_den_maehle', 'Joakim Mæhle', 'denmark', 'DF', 2020, 2030, 81),
  p('m26_den_andersen', 'Joachim Andersen', 'denmark', 'DF', 2019, 2030, 82),
  p('m26_den_dorgu', 'Patrick Dorgu', 'denmark', 'DF', 2024, 2036, 81),
  p('m26_den_damsgaard', 'Mikkel Damsgaard', 'denmark', 'MF', 2020, 2032, 81),
  p('m26_den_wind', 'Jonas Wind', 'denmark', 'FW', 2020, 2031, 80),

  // === AUSTRIA === (already: Alaba, Sabitzer, Laimer, Baumgartner)
  p('m26_aut_pentz', 'Patrick Pentz', 'austria', 'GK', 2022, 2031, 79),
  p('m26_aut_posch', 'Stefan Posch', 'austria', 'DF', 2019, 2030, 80),
  p('m26_aut_dansoo', 'Kevin Danso', 'austria', 'DF', 2017, 2031, 82),
  p('m26_aut_seiwald', 'Nicolas Seiwald', 'austria', 'MF', 2021, 2033, 81),
  p('m26_aut_arnautovic', 'Marko Arnautović', 'austria', 'FW', 2008, 2026, 80),
  p('m26_aut_gregoritsch', 'Michael Gregoritsch', 'austria', 'FW', 2016, 2028, 79),

  // === TURKEY === (already: Arda Güler, Kenan Yıldız, Ferdi Kadıoğlu, Orkun Kökçü)
  p('m26_tur_calhanoglu', 'Hakan Çalhanoğlu', 'turkey', 'MF', 2013, 2028, 86),
  p('m26_tur_cakir', 'Uğurcan Çakır', 'turkey', 'GK', 2019, 2030, 81),
  p('m26_tur_demiral', 'Merih Demiral', 'turkey', 'DF', 2018, 2030, 81),
  p('m26_tur_bardakci', 'Abdülkerim Bardakcı', 'turkey', 'DF', 2023, 2030, 80),
  p('m26_tur_yilmaz_b', 'Barış Alper Yılmaz', 'turkey', 'FW', 2021, 2032, 82),
  p('m26_tur_akturkoglu', 'Kerem Aktürkoğlu', 'turkey', 'FW', 2021, 2031, 81),

  // === UKRAINE === (already: Zinchenko, Dovbyk, Sudakov, Zabarnyi)
  p('m26_ukr_trubin', 'Anatoliy Trubin', 'ukraine', 'GK', 2021, 2034, 83),
  p('m26_ukr_matviyenko', 'Mykola Matviyenko', 'ukraine', 'DF', 2017, 2029, 80),
  p('m26_ukr_mykolenko', 'Vitaliy Mykolenko', 'ukraine', 'DF', 2018, 2031, 81),
  p('m26_ukr_shaparenko', 'Mykola Shaparenko', 'ukraine', 'MF', 2018, 2030, 80),
  p('m26_ukr_tsygankov', 'Viktor Tsygankov', 'ukraine', 'FW', 2016, 2030, 82),
  p('m26_ukr_mudryk', 'Mykhailo Mudryk', 'ukraine', 'FW', 2022, 2033, 81),

  // === HUNGARY === (already: Szoboszlai, Sallai, Kerkez, Willi Orbán)
  p('m26_hun_gulacsi', 'Péter Gulácsi', 'hungary', 'GK', 2014, 2027, 81),
  p('m26_hun_dibusz', 'Dénes Dibusz', 'hungary', 'GK', 2014, 2028, 79),
  p('m26_hun_szalai_a', 'Attila Szalai', 'hungary', 'DF', 2019, 2030, 78),
  p('m26_hun_schafer', 'András Schäfer', 'hungary', 'MF', 2020, 2031, 79),
  p('m26_hun_nagy_z', 'Zsolt Nagy', 'hungary', 'DF', 2019, 2028, 78),
  p('m26_hun_varga_b', 'Barnabás Varga', 'hungary', 'FW', 2023, 2029, 79),

  // === SWEDEN === (already: Isak, Gyökeres, Kulusevski, Elanga)
  p('m26_swe_johansson', 'Viktor Johansson', 'sweden', 'GK', 2023, 2032, 79),
  p('m26_swe_lindelof', 'Victor Lindelöf', 'sweden', 'DF', 2016, 2029, 81),
  p('m26_swe_hien', 'Isak Hien', 'sweden', 'DF', 2022, 2033, 81),
  p('m26_swe_bergvall', 'Lucas Bergvall', 'sweden', 'MF', 2024, 2038, 81),
  p('m26_swe_larsson_h', 'Hugo Larsson', 'sweden', 'MF', 2022, 2036, 82),
  p('m26_swe_ayari', 'Yasin Ayari', 'sweden', 'MF', 2023, 2035, 79),

  // === SERBIA === (already: Vlahović, Aleksandar Mitrović, Milenković, Pavlović)
  p('m26_srb_petrovic', 'Đorđe Petrović', 'serbia', 'GK', 2021, 2033, 82),
  p('m26_srb_raikov', 'Predrag Rajković', 'serbia', 'GK', 2013, 2029, 81),
  p('m26_srb_lukic', 'Saša Lukić', 'serbia', 'MF', 2018, 2030, 81),
  p('m26_srb_samardzic', 'Lazar Samardžić', 'serbia', 'MF', 2023, 2034, 82),
  p('m26_srb_zivkovic', 'Andrija Živković', 'serbia', 'FW', 2013, 2029, 81),
  p('m26_srb_jovic', 'Luka Jović', 'serbia', 'FW', 2018, 2029, 79),
  p('m26_srb_nedeljkovic', 'Kosta Nedeljković', 'serbia', 'DF', 2024, 2037, 78),

  // === CZECHIA === (already: Schick, Souček, Coufal, Hložek, Staněk)
  p('m26_cze_krejci', 'Ladislav Krejčí', 'czechia', 'DF', 2022, 2032, 81),
  p('m26_cze_holes', 'Tomáš Holeš', 'czechia', 'DF', 2020, 2028, 79),
  p('m26_cze_sulc', 'Pavel Šulc', 'czechia', 'MF', 2024, 2034, 80),
  p('m26_cze_provod', 'Lukáš Provod', 'czechia', 'MF', 2020, 2030, 79),
  p('m26_cze_chory', 'Tomáš Chorý', 'czechia', 'FW', 2023, 2029, 79),

  // === NORWAY === (already: Haaland, Ødegaard, Sørloth, Nusa)
  p('m26_nor_nyland', 'Ørjan Nyland', 'norway', 'GK', 2013, 2028, 79),
  p('m26_nor_ryerson', 'Julian Ryerson', 'norway', 'DF', 2020, 2031, 82),
  p('m26_nor_ostigard', 'Leo Skiri Østigård', 'norway', 'DF', 2022, 2032, 79),
  p('m26_nor_ajers', 'Kristoffer Ajer', 'norway', 'DF', 2018, 2031, 80),
  p('m26_nor_berge', 'Sander Berge', 'norway', 'MF', 2017, 2031, 82),
  p('m26_nor_bobb', 'Oscar Bobb', 'norway', 'FW', 2023, 2036, 82),

  // === POLAND === (already: Lewandowski, Zieliński, Kiwior)
  p('m26_pol_skorupski', 'Łukasz Skorupski', 'poland', 'GK', 2012, 2028, 81),
  p('m26_pol_bednarek', 'Jan Bednarek', 'poland', 'DF', 2017, 2029, 80),
  p('m26_pol_cash', 'Matty Cash', 'poland', 'DF', 2021, 2030, 80),
  p('m26_pol_zalewski', 'Nicola Zalewski', 'poland', 'MF', 2021, 2034, 80),
  p('m26_pol_szymanski', 'Sebastian Szymański', 'poland', 'MF', 2019, 2032, 81),
  p('m26_pol_piatek', 'Krzysztof Piątek', 'poland', 'FW', 2018, 2029, 79),
  p('m26_pol_swiderski', 'Karol Świderski', 'poland', 'FW', 2021, 2030, 79),

  // === RUSSIA === (already: Golovin, Safonov, Miranchuk)
  p('m26_rus_diveyev', 'Igor Diveyev', 'russia', 'DF', 2020, 2032, 80),
  p('m26_rus_osipenko', 'Maksim Osipenko', 'russia', 'DF', 2021, 2029, 78),
  p('m26_rus_batrakov', 'Aleksei Batrakov', 'russia', 'MF', 2024, 2037, 81),
  p('m26_rus_tyukavin', 'Konstantin Tyukavin', 'russia', 'FW', 2021, 2034, 81),
  p('m26_rus_glushenkov', 'Maksim Glushenkov', 'russia', 'FW', 2022, 2032, 80),

  // === SCOTLAND === (already: Andy Robertson, Scott McTominay)
  p('m26_sco_gunn', 'Angus Gunn', 'scotland', 'GK', 2023, 2031, 78),
  p('m26_sco_hickey', 'Aaron Hickey', 'scotland', 'DF', 2022, 2034, 80),
  p('m26_sco_tierney', 'Kieran Tierney', 'scotland', 'DF', 2016, 2030, 81),
  p('m26_sco_souttar_j', 'John Souttar', 'scotland', 'DF', 2018, 2029, 78),
  p('m26_sco_mcginn', 'John McGinn', 'scotland', 'MF', 2016, 2029, 82),
  p('m26_sco_gilmour', 'Billy Gilmour', 'scotland', 'MF', 2021, 2033, 81),
  p('m26_sco_ferguson_l', 'Lewis Ferguson', 'scotland', 'MF', 2021, 2032, 81),
  p('m26_sco_adams', 'Che Adams', 'scotland', 'FW', 2021, 2030, 79),
  p('m26_sco_doak', 'Ben Doak', 'scotland', 'FW', 2024, 2038, 79),

  // === GREECE === (already: Vlachodimos, Tsimikas, Mavropanos, Pavlidis, Tzolis, Bakasetas)
  p('m26_gre_koulierakis', 'Konstantinos Koulierakis', 'greece', 'DF', 2022, 2036, 82),
  p('m26_gre_vagiannidis', 'Georgios Vagiannidis', 'greece', 'DF', 2024, 2035, 79),
  p('m26_gre_siopis', 'Manolis Siopis', 'greece', 'MF', 2019, 2028, 78),
  p('m26_gre_ioannidis', 'Fotis Ioannidis', 'greece', 'FW', 2022, 2033, 81),
  p('m26_gre_karetsas', 'Konstantinos Karetsas', 'greece', 'MF', 2025, 2040, 80),

  // === ROMANIA === (already: Drăgușin, Stanciu, Man, Răzvan Marin, Florin Niță)
  p('m26_rou_ratiu', 'Andrei Rațiu', 'romania', 'DF', 2021, 2031, 80),
  p('m26_rou_burca', 'Andrei Burcă', 'romania', 'DF', 2020, 2029, 78),
  p('m26_rou_marius_marin', 'Marius Marin', 'romania', 'MF', 2021, 2030, 78),
  p('m26_rou_dragus', 'Denis Drăguș', 'romania', 'FW', 2018, 2031, 79),
  p('m26_rou_birligea', 'Daniel Bîrligea', 'romania', 'FW', 2023, 2033, 78),

  // === JAPAN === (already: Kubo, Mitoma, Endo, Tomiyasu)
  p('m26_jpn_suzuki_z', 'Zion Suzuki', 'japan', 'GK', 2022, 2036, 82),
  p('m26_jpn_itakura', 'Ko Itakura', 'japan', 'DF', 2019, 2030, 82),
  p('m26_jpn_ito_h', 'Hiroki Ito', 'japan', 'DF', 2022, 2032, 82),
  p('m26_jpn_morita', 'Hidemasa Morita', 'japan', 'MF', 2018, 2029, 82),
  p('m26_jpn_doan', 'Ritsu Doan', 'japan', 'FW', 2018, 2031, 82),
  p('m26_jpn_minamino', 'Takumi Minamino', 'japan', 'MF', 2015, 2028, 82),
  p('m26_jpn_ueda', 'Ayase Ueda', 'japan', 'FW', 2019, 2031, 81),
  p('m26_jpn_maeda', 'Daizen Maeda', 'japan', 'FW', 2019, 2030, 81),

  // === SOUTH KOREA === (already: Son, Kim Min-jae, Lee Kang-in, Hwang Hee-chan)
  p('m26_kor_jo_h', 'Jo Hyeon-woo', 'south_korea', 'GK', 2017, 2028, 79),
  p('m26_kor_seol', 'Seol Young-woo', 'south_korea', 'DF', 2023, 2032, 79),
  p('m26_kor_hwang_ib', 'Hwang In-beom', 'south_korea', 'MF', 2018, 2029, 82),
  p('m26_kor_lee_js', 'Lee Jae-sung', 'south_korea', 'MF', 2015, 2027, 81),
  p('m26_kor_cho_gs', 'Cho Gue-sung', 'south_korea', 'FW', 2021, 2030, 79),
  p('m26_kor_oh_hg', 'Oh Hyeon-gyu', 'south_korea', 'FW', 2022, 2033, 79),

  // === IRAN === (already: Mehdi Taremi, Sardar Azmoun)
  p('m26_irn_beiranvand', 'Alireza Beiranvand', 'iran', 'GK', 2015, 2027, 79),
  p('m26_irn_khalilzadeh', 'Shojae Khalilzadeh', 'iran', 'DF', 2009, 2026, 77),
  p('m26_irn_mohammadi', 'Milad Mohammadi', 'iran', 'DF', 2015, 2027, 78),
  p('m26_irn_ezatolahi', 'Saeid Ezatolahi', 'iran', 'MF', 2015, 2029, 79),
  p('m26_irn_ghoddos', 'Saman Ghoddos', 'iran', 'MF', 2017, 2027, 78),
  p('m26_irn_jahanbakhsh', 'Alireza Jahanbakhsh', 'iran', 'FW', 2013, 2027, 79),
  p('m26_irn_ghayedi', 'Mehdi Ghayedi', 'iran', 'FW', 2020, 2031, 79),

  // === AUSTRALIA === (already: Irvine, Souttar, Ryan, Irankunda)
  p('m26_aus_gauci', 'Joe Gauci', 'australia', 'GK', 2023, 2033, 76),
  p('m26_aus_circati', 'Alessandro Circati', 'australia', 'DF', 2023, 2035, 79),
  p('m26_aus_rowles', 'Kye Rowles', 'australia', 'DF', 2022, 2031, 77),
  p('m26_aus_baccus', 'Keanu Baccus', 'australia', 'MF', 2022, 2030, 77),
  p('m26_aus_mcgree', 'Riley McGree', 'australia', 'MF', 2021, 2031, 78),
  p('m26_aus_duke', 'Mitchell Duke', 'australia', 'FW', 2013, 2026, 76),
  p('m26_aus_goodwin', 'Craig Goodwin', 'australia', 'FW', 2013, 2027, 78),

  // === USA === (already: Pulisic, McKennie, Reyna, Balogun)
  p('m26_usa_turner', 'Matt Turner', 'usa', 'GK', 2021, 2029, 79),
  p('m26_usa_robinson_a', 'Antonee Robinson', 'usa', 'DF', 2018, 2031, 84),
  p('m26_usa_dest', 'Sergiño Dest', 'usa', 'DF', 2019, 2032, 82),
  p('m26_usa_richards', 'Chris Richards', 'usa', 'DF', 2020, 2032, 81),
  p('m26_usa_adams', 'Tyler Adams', 'usa', 'MF', 2017, 2031, 82),
  p('m26_usa_musah', 'Yunus Musah', 'usa', 'MF', 2020, 2034, 81),
  p('m26_usa_weah', 'Timothy Weah', 'usa', 'FW', 2018, 2032, 81),
  p('m26_usa_pepi', 'Ricardo Pepi', 'usa', 'FW', 2021, 2035, 81),

  // === MEXICO === (already: Santiago Giménez, Edson Álvarez, Hirving Lozano)
  p('m26_mex_malagon', 'Luis Malagón', 'mexico', 'GK', 2023, 2031, 80),
  p('m26_mex_vasquez', 'Johan Vásquez', 'mexico', 'DF', 2019, 2031, 81),
  p('m26_mex_montes', 'César Montes', 'mexico', 'DF', 2017, 2030, 80),
  p('m26_mex_chavez', 'Luis Chávez', 'mexico', 'MF', 2022, 2029, 80),
  p('m26_mex_pineda', 'Orbelín Pineda', 'mexico', 'MF', 2016, 2029, 80),
  p('m26_mex_jimenez_r', 'Raúl Jiménez', 'mexico', 'FW', 2013, 2027, 81),
  p('m26_mex_vega', 'Alexis Vega', 'mexico', 'FW', 2019, 2029, 79),

  // === CANADA === (already: Alphonso Davies, Jonathan David, Tajon Buchanan)
  p('m26_can_crepeau', 'Maxime Crépeau', 'canada', 'GK', 2016, 2028, 78),
  p('m26_can_johnston', 'Alistair Johnston', 'canada', 'DF', 2021, 2031, 81),
  p('m26_can_bombito', 'Moïse Bombito', 'canada', 'DF', 2023, 2034, 80),
  p('m26_can_eustaquio', 'Stephen Eustáquio', 'canada', 'MF', 2019, 2030, 81),
  p('m26_can_kone', 'Ismaël Koné', 'canada', 'MF', 2022, 2034, 80),
  p('m26_can_larin', 'Cyle Larin', 'canada', 'FW', 2014, 2028, 79),
  p('m26_can_shaffelburg', 'Jacob Shaffelburg', 'canada', 'FW', 2020, 2031, 78),

  // === MOROCCO === (already: Hakimi, Bounou, Brahim Díaz)
  p('m26_mar_mazraoui', 'Noussair Mazraoui', 'morocco', 'DF', 2018, 2030, 84),
  p('m26_mar_aguerd', 'Nayef Aguerd', 'morocco', 'DF', 2016, 2030, 83),
  p('m26_mar_amrabat', 'Sofyan Amrabat', 'morocco', 'MF', 2017, 2029, 83),
  p('m26_mar_ounahi', 'Azzedine Ounahi', 'morocco', 'MF', 2022, 2033, 81),
  p('m26_mar_ziyech', 'Hakim Ziyech', 'morocco', 'FW', 2015, 2027, 83),
  p('m26_mar_en_nesyri', 'Youssef En-Nesyri', 'morocco', 'FW', 2016, 2030, 83),
  p('m26_mar_abde', 'Abde Ezzalzouli', 'morocco', 'FW', 2022, 2034, 81),

  // === SENEGAL === (already: Mané, Koulibaly, Nicolas Jackson, Pape Matar Sarr)
  p('m26_sen_mendy_e', 'Édouard Mendy', 'senegal', 'GK', 2018, 2028, 82),
  p('m26_sen_niakhate', 'Moussa Niakhaté', 'senegal', 'DF', 2023, 2031, 81),
  p('m26_sen_diouf_m', 'El Hadji Malick Diouf', 'senegal', 'DF', 2024, 2037, 80),
  p('m26_sen_gueye_i', 'Idrissa Gueye', 'senegal', 'MF', 2011, 2026, 81),
  p('m26_sen_camara_l', 'Lamine Camara', 'senegal', 'MF', 2022, 2036, 81),
  p('m26_sen_sarr_i', 'Ismaïla Sarr', 'senegal', 'FW', 2016, 2030, 82),
  p('m26_sen_ndiaye_i', 'Iliman Ndiaye', 'senegal', 'FW', 2022, 2032, 82),

  // === NIGERIA === (already: Osimhen, Lookman, Ndidi)
  p('m26_nga_nwabali', 'Stanley Nwabali', 'nigeria', 'GK', 2024, 2031, 78),
  p('m26_nga_bassey', 'Calvin Bassey', 'nigeria', 'DF', 2022, 2033, 82),
  p('m26_nga_aina', 'Ola Aina', 'nigeria', 'DF', 2017, 2030, 82),
  p('m26_nga_ekong', 'William Troost-Ekong', 'nigeria', 'DF', 2015, 2027, 80),
  p('m26_nga_iwobi', 'Alex Iwobi', 'nigeria', 'MF', 2015, 2029, 82),
  p('m26_nga_simon', 'Moses Simon', 'nigeria', 'FW', 2015, 2028, 81),
  p('m26_nga_boniface', 'Victor Boniface', 'nigeria', 'FW', 2023, 2033, 83),

  // === EGYPT === (already: Mohamed Salah, Omar Marmoush)
  p('m26_egy_el_shenawy', 'Mohamed El Shenawy', 'egypt', 'GK', 2018, 2027, 80),
  p('m26_egy_abdelmonem', 'Mohamed Abdelmonem', 'egypt', 'DF', 2021, 2031, 80),
  p('m26_egy_hamdy', 'Mohamed Hamdy', 'egypt', 'DF', 2021, 2029, 77),
  p('m26_egy_attia', 'Marwan Attia', 'egypt', 'MF', 2023, 2031, 79),
  p('m26_egy_ashour', 'Emam Ashour', 'egypt', 'MF', 2022, 2031, 80),
  p('m26_egy_trezeguet', 'Trézéguet', 'egypt', 'FW', 2014, 2028, 80),
  p('m26_egy_mohamed_m', 'Mostafa Mohamed', 'egypt', 'FW', 2019, 2031, 80),

  // === IVORY COAST === (already: Kessié, Adingra, Haller, Evan Ndicka)
  p('m26_civ_fofana_y', 'Yahia Fofana', 'ivory_coast', 'GK', 2023, 2033, 79),
  p('m26_civ_kossounou', 'Odilon Kossounou', 'ivory_coast', 'DF', 2020, 2033, 82),
  p('m26_civ_singo', 'Wilfried Singo', 'ivory_coast', 'DF', 2021, 2033, 81),
  p('m26_civ_fofana_s', 'Seko Fofana', 'ivory_coast', 'MF', 2017, 2028, 82),
  p('m26_civ_sangare', 'Ibrahim Sangaré', 'ivory_coast', 'MF', 2015, 2030, 81),
  p('m26_civ_diallo_a', 'Amad Diallo', 'ivory_coast', 'FW', 2021, 2035, 83),

  // === ALGERIA === (already: Mahrez, Amoura, Aït-Nouri)
  p('m26_alg_mandrea', 'Anthony Mandrea', 'algeria', 'GK', 2022, 2030, 77),
  p('m26_alg_bensebaini', 'Ramy Bensebaïni', 'algeria', 'DF', 2017, 2029, 81),
  p('m26_alg_mandi', 'Aïssa Mandi', 'algeria', 'DF', 2014, 2027, 79),
  p('m26_alg_bennacer', 'Ismaël Bennacer', 'algeria', 'MF', 2016, 2030, 83),
  p('m26_alg_aouar', 'Houssem Aouar', 'algeria', 'MF', 2023, 2031, 81),
  p('m26_alg_gouiri', 'Amine Gouiri', 'algeria', 'FW', 2023, 2033, 81),

  // === CAMEROON === (already: Onana, Mbeumo, Baleba, Anguissa)
  p('m26_cmr_tolo', 'Nouhou Tolo', 'cameroon', 'DF', 2021, 2030, 77),
  p('m26_cmr_castelletto', 'Jean-Charles Castelletto', 'cameroon', 'DF', 2017, 2028, 79),
  p('m26_cmr_wooh', 'Christopher Wooh', 'cameroon', 'DF', 2022, 2033, 79),
  p('m26_cmr_hongla', 'Martin Hongla', 'cameroon', 'MF', 2020, 2031, 78),
  p('m26_cmr_aboubakar', 'Vincent Aboubakar', 'cameroon', 'FW', 2010, 2026, 80),
  p('m26_cmr_magri', 'Frank Magri', 'cameroon', 'FW', 2023, 2031, 78),
];
