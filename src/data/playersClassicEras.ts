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

// Classic historical legends & tournament starters (1920–2018) for deep era coverage
export const CLASSIC_ERA_PLAYERS: HistoricalPlayer[] = [
  // === URUGUAY (1924–2018) ===
  p('cls_uru_nasazzi', 'José Nasazzi', 'uruguay', 'DF', 1923, 1937, 91),
  p('cls_uru_gestido', 'Álvaro Gestido', 'uruguay', 'MF', 1927, 1940, 86),
  p('cls_uru_sea', 'Pedro Cea', 'uruguay', 'FW', 1923, 1933, 88),
  p('cls_uru_castro_h', 'Héctor Castro', 'uruguay', 'FW', 1923, 1935, 87),
  p('cls_uru_varela_o', 'Obdulio Varela', 'uruguay', 'MF', 1939, 1954, 92),
  p('cls_uru_maspoli', 'Roque Máspoli', 'uruguay', 'GK', 1945, 1955, 87),
  p('cls_uru_rocha', 'Pedro Rocha', 'uruguay', 'MF', 1961, 1974, 88),
  p('cls_uru_sosa_r', 'Rubén Sosa', 'uruguay', 'FW', 1984, 1995, 87),
  p('cls_uru_cavani', 'Edinson Cavani', 'uruguay', 'FW', 2008, 2023, 90),

  // === ARGENTINA (1920–2018) ===
  p('cls_arg_stabile', 'Guillermo Stábile', 'argentina', 'FW', 1928, 1934, 88),
  p('cls_arg_ferreira', 'Bernabé Ferreyra', 'argentina', 'FW', 1930, 1939, 88),
  p('cls_arg_monti', 'Luis Monti', 'argentina', 'MF', 1924, 1931, 88),
  p('cls_arg_pedernera', 'Adolfo Pedernera', 'argentina', 'FW', 1940, 1948, 90),
  p('cls_arg_masantonio', 'Herminio Masantonio', 'argentina', 'FW', 1935, 1942, 87),
  p('cls_arg_fillol', 'Ubaldo Fillol', 'argentina', 'GK', 1974, 1985, 90),
  p('cls_arg_ardiles', 'Osvaldo Ardiles', 'argentina', 'MF', 1975, 1982, 88),
  p('cls_arg_valdano', 'Jorge Valdano', 'argentina', 'FW', 1975, 1990, 87),
  p('cls_arg_burruchaga', 'Jorge Burruchaga', 'argentina', 'MF', 1983, 1990, 88),
  p('cls_arg_rugeri', 'Oscar Ruggeri', 'argentina', 'DF', 1983, 1994, 87),
  p('cls_arg_redondo', 'Fernando Redondo', 'argentina', 'MF', 1992, 1999, 89),
  p('cls_arg_crespo', 'Hernán Crespo', 'argentina', 'FW', 1995, 2007, 88),
  p('cls_arg_ayala', 'Roberto Ayala', 'argentina', 'DF', 1994, 2007, 88),
  p('cls_arg_mascherano', 'Javier Mascherano', 'argentina', 'MF', 2003, 2018, 89),

  // === BRAZIL (1920–2018) ===
  p('cls_bra_domingos', 'Domingos da Guia', 'brazil', 'DF', 1931, 1946, 89),
  p('cls_bra_ademir', 'Ademir de Menezes', 'brazil', 'FW', 1945, 1953, 89),
  p('cls_bra_gilmar', 'Gilmar', 'brazil', 'GK', 1953, 1969, 89),
  p('cls_bra_djalma', 'Djalma Santos', 'brazil', 'DF', 1952, 1968, 90),
  p('cls_bra_bellini', 'Hilderaldo Bellini', 'brazil', 'DF', 1957, 1966, 87),
  p('cls_bra_zagallo', 'Mário Zagallo', 'brazil', 'FW', 1958, 1964, 87),
  p('cls_bra_vava', 'Vavá', 'brazil', 'FW', 1955, 1964, 89),
  p('cls_bra_tostao', 'Tostão', 'brazil', 'FW', 1966, 1972, 91),
  p('cls_bra_jairzinho', 'Jairzinho', 'brazil', 'FW', 1964, 1982, 91),
  p('cls_bra_gerson_70', 'Gérson', 'brazil', 'MF', 1961, 1972, 90),
  p('cls_bra_falcao', 'Paulo Roberto Falcão', 'brazil', 'MF', 1976, 1986, 90),
  p('cls_bra_taffarel', 'Cláudio Taffarel', 'brazil', 'GK', 1988, 1998, 88),
  p('cls_bra_dunga', 'Dunga', 'brazil', 'MF', 1987, 1998, 88),
  p('cls_bra_bebeto', 'Bebeto', 'brazil', 'FW', 1985, 1998, 89),
  p('cls_bra_silva_t', 'Thiago Silva', 'brazil', 'DF', 2008, 2023, 89),

  // === ITALY (1920–2018) ===
  p('cls_ita_combi', 'Giampiero Combi', 'italy', 'GK', 1924, 1934, 89),
  p('cls_ita_schiavio', 'Angelo Schiavio', 'italy', 'FW', 1925, 1934, 89),
  p('cls_ita_ferrari_g', 'Giovanni Ferrari', 'italy', 'MF', 1931, 1938, 88),
  p('cls_ita_boniperti', 'Giampiero Boniperti', 'italy', 'FW', 1947, 1960, 88),
  p('cls_ita_mazzola_s', 'Sandro Mazzola', 'italy', 'MF', 1963, 1974, 89),
  p('cls_ita_bergomi', 'Giuseppe Bergomi', 'italy', 'DF', 1982, 1998, 88),
  p('cls_ita_tardelli', 'Marco Tardelli', 'italy', 'MF', 1976, 1985, 89),
  p('cls_ita_vieri', 'Christian Vieri', 'italy', 'FW', 1997, 2005, 89),
  p('cls_ita_nesta', 'Alessandro Nesta', 'italy', 'DF', 1996, 2006, 91),
  p('cls_ita_bonucci', 'Leonardo Bonucci', 'italy', 'DF', 2010, 2023, 87),

  // === GERMANY (1920–2018) ===
  p('cls_ger_conen', 'Edmund Conen', 'germany', 'FW', 1934, 1942, 87),
  p('cls_ger_lehner', 'Ernst Lehner', 'germany', 'FW', 1933, 1942, 86),
  p('cls_ger_janes', 'Paul Janes', 'germany', 'DF', 1932, 1942, 87),
  p('cls_ger_morlock', 'Max Morlock', 'germany', 'FW', 1950, 1958, 88),
  p('cls_ger_turek', 'Toni Turek', 'germany', 'GK', 1950, 1954, 87),
  p('cls_ger_overath', 'Wolfgang Overath', 'germany', 'MF', 1963, 1974, 89),
  p('cls_ger_vogts', 'Berti Vogts', 'germany', 'DF', 1967, 1978, 89),
  p('cls_ger_schuster', 'Bernd Schuster', 'germany', 'MF', 1979, 1984, 88),
  p('cls_ger_brehme', 'Andreas Brehme', 'germany', 'DF', 1984, 1994, 90),
  p('cls_ger_voller', 'Rudi Völler', 'germany', 'FW', 1982, 1994, 89),
  p('cls_ger_hummels', 'Mats Hummels', 'germany', 'DF', 2010, 2023, 88),
  p('cls_ger_ozil', 'Mesut Özil', 'germany', 'MF', 2009, 2018, 89),

  // === ENGLAND (1920–2018) ===
  p('cls_eng_bastin', 'Cliff Bastin', 'england', 'FW', 1931, 1938, 87),
  p('cls_eng_lawton', 'Tommy Lawton', 'england', 'FW', 1938, 1948, 88),
  p('cls_eng_mortensen', 'Stan Mortensen', 'england', 'FW', 1947, 1953, 87),
  p('cls_eng_haynes', 'Johnny Haynes', 'england', 'MF', 1954, 1962, 88),
  p('cls_eng_peters', 'Martin Peters', 'england', 'MF', 1966, 1974, 88),
  p('cls_eng_ball', 'Alan Ball', 'england', 'MF', 1965, 1975, 88),
  p('cls_eng_hoddle', 'Glenn Hoddle', 'england', 'MF', 1979, 1988, 88),
  p('cls_eng_robson_b', 'Bryan Robson', 'england', 'MF', 1980, 1991, 89),
  p('cls_eng_ferdinand', 'Rio Ferdinand', 'england', 'DF', 1997, 2011, 89),
  p('cls_eng_sterling', 'Raheem Sterling', 'england', 'FW', 2012, 2022, 87),

  // === FRANCE (1920–2018) ===
  p('cls_fra_thepot', 'Alex Thépot', 'france', 'GK', 1927, 1935, 84),
  p('cls_fra_mattler', 'Étienne Mattler', 'france', 'DF', 1930, 1940, 84),
  p('cls_fra_veinante', 'Émile Veinante', 'france', 'FW', 1929, 1940, 85),
  p('cls_fra_marche', 'Roger Marche', 'france', 'DF', 1947, 1959, 87),
  p('cls_fra_jonquet', 'Robert Jonquet', 'france', 'DF', 1948, 1960, 87),
  p('cls_fra_vincent', 'Jean Vincent', 'france', 'FW', 1953, 1961, 86),
  p('cls_fra_tresor', 'Marius Trésor', 'france', 'DF', 1971, 1983, 88),
  p('cls_fra_bossis', 'Maxime Bossis', 'france', 'DF', 1976, 1986, 88),
  p('cls_fra_deschamps', 'Didier Deschamps', 'france', 'MF', 1989, 2000, 89),
  p('cls_fra_benzema', 'Karim Benzema', 'france', 'FW', 2007, 2022, 91),

  // === SPAIN (1920–2018) ===
  p('cls_esp_quincoces', 'Jacinto Quincoces', 'spain', 'DF', 1928, 1936, 88),
  p('cls_esp_regueiro', 'Luis Regueiro', 'spain', 'FW', 1927, 1936, 86),
  p('cls_esp_basora', 'Estanislau Basora', 'spain', 'FW', 1949, 1957, 86),
  p('cls_esp_ramallets', 'Antoni Ramallets', 'spain', 'GK', 1950, 1961, 88),
  p('cls_esp_amancio', 'Amancio Amaro', 'spain', 'FW', 1962, 1974, 88),
  p('cls_esp_iribar', 'José Ángel Iribar', 'spain', 'GK', 1964, 1976, 88),
  p('cls_esp_zubizarreta', 'Andoni Zubizarreta', 'spain', 'GK', 1985, 1998, 87),
  p('cls_esp_michel', 'Míchel', 'spain', 'MF', 1985, 1992, 87),
  p('cls_esp_silva_d', 'David Silva', 'spain', 'MF', 2006, 2018, 90),
  p('cls_esp_pique', 'Gerard Piqué', 'spain', 'DF', 2009, 2018, 89),

  // === NETHERLANDS (1930–2018) ===
  p('cls_ned_smit', 'Kick Smit', 'netherlands', 'FW', 1934, 1946, 84),
  p('cls_ned_vanderkuijlen', 'Willy van der Kuijlen', 'netherlands', 'FW', 1966, 1977, 86),
  p('cls_ned_repen', 'Johnny Rep', 'netherlands', 'FW', 1973, 1981, 88),
  p('cls_ned_hansen_a', 'Arie Haan', 'netherlands', 'MF', 1972, 1980, 88),
  p('cls_ned_rensenbrink', 'Rob Rensenbrink', 'netherlands', 'FW', 1968, 1979, 90),
  p('cls_ned_kluivert', 'Patrick Kluivert', 'netherlands', 'FW', 1994, 2004, 88),
  p('cls_ned_stam', 'Jaap Stam', 'netherlands', 'DF', 1996, 2004, 89),
  p('cls_ned_davids', 'Edgar Davids', 'netherlands', 'MF', 1994, 2005, 88),

  // === PORTUGAL (1930–2018) ===
  p('cls_por_pinga', 'Pinga', 'portugal', 'MF', 1930, 1942, 82),
  p('cls_por_travassos', 'José Travassos', 'portugal', 'MF', 1947, 1958, 84),
  p('cls_por_torres_j', 'José Torres', 'portugal', 'FW', 1963, 1973, 86),
  p('cls_por_chalana', 'Fernando Chalana', 'portugal', 'MF', 1976, 1988, 86),
  p('cls_por_deco', 'Deco', 'portugal', 'MF', 2003, 2010, 89),
  p('cls_por_carvalho_r', 'Ricardo Carvalho', 'portugal', 'DF', 2003, 2016, 88),

  // === HUNGARY & AUSTRIA & CZECHIA (1920–1990) ===
  p('cls_hun_fogl', 'Károly Fogl', 'hungary', 'DF', 1918, 1929, 86),
  p('cls_hun_zsengeller', 'Gyula Zsengellér', 'hungary', 'FW', 1936, 1947, 89),
  p('cls_hun_grosics', 'Gyula Grosics', 'hungary', 'GK', 1947, 1962, 90),
  p('cls_hun_czibor', 'Zoltán Czibor', 'hungary', 'FW', 1949, 1956, 89),
  p('cls_hun_tichy', 'Lajos Tichy', 'hungary', 'FW', 1955, 1971, 87),
  p('cls_hun_nyilasi', 'Tibor Nyilasi', 'hungary', 'MF', 1975, 1985, 86),
  p('cls_hun_kiraly', 'Gábor Király', 'hungary', 'GK', 1998, 2016, 82),

  p('cls_aut_smistik', 'Josef Smistik', 'austria', 'MF', 1928, 1936, 87),
  p('cls_aut_hiden', 'Rudi Hiden', 'austria', 'GK', 1928, 1933, 88),
  p('cls_aut_happel', 'Ernst Happel', 'austria', 'DF', 1947, 1958, 87),
  p('cls_aut_polster', 'Toni Polster', 'austria', 'FW', 1982, 2000, 86),
  p('cls_aut_herzog', 'Andreas Herzog', 'austria', 'MF', 1988, 2003, 85),

  p('cls_cze_svoboda', 'František Svoboda', 'czechia', 'FW', 1926, 1937, 86),
  p('cls_cze_puc', 'Antonín Puč', 'czechia', 'FW', 1926, 1938, 88),
  p('cls_cze_schrojf', 'Viliam Schrojf', 'slovakia', 'GK', 1953, 1965, 88),
  p('cls_cze_viktor', 'Ivo Viktor', 'czechia', 'GK', 1966, 1977, 88),
  p('cls_cze_koller', 'Jan Koller', 'czechia', 'FW', 1999, 2009, 86),
  p('cls_cze_rosicky', 'Tomáš Rosický', 'czechia', 'MF', 2000, 2016, 87),

  // === USSR / RUSSIA / UKRAINE (1950–2018) ===
  p('cls_rus_bobrov', 'Vsevolod Bobrov', 'russia', 'FW', 1952, 1956, 87),
  p('cls_rus_netto', 'Igor Netto', 'russia', 'MF', 1952, 1965, 89),
  p('cls_rus_ivanov_v', 'Valentin Ivanov', 'russia', 'FW', 1955, 1965, 88),
  p('cls_rus_chislenko', 'Igor Chislenko', 'russia', 'FW', 1959, 1968, 87),
  p('cls_rus_shesternyov', 'Albert Shesternyov', 'russia', 'DF', 1961, 1971, 89),
  p('cls_rus_akinfeev', 'Igor Akinfeev', 'russia', 'GK', 2004, 2018, 85),
  p('cls_ukr_protasov', 'Oleh Protasov', 'ukraine', 'FW', 1984, 1994, 87),
  p('cls_ukr_zavarov', 'Oleksandr Zavarov', 'ukraine', 'MF', 1985, 1990, 87),
  p('cls_ukr_rebrov', 'Serhiy Rebrov', 'ukraine', 'FW', 1992, 2006, 85),

  // === BELGIUM, SWEDEN, DENMARK, POLAND, YUGOSLAVIA/CROATIA/SERBIA ===
  p('cls_bel_voorhoof', 'Bernard Voorhoof', 'belgium', 'FW', 1928, 1940, 85),
  p('cls_bel_coppens', 'Rik Coppens', 'belgium', 'FW', 1949, 1959, 86),
  p('cls_bel_van_himst', 'Paul Van Himst', 'belgium', 'FW', 1960, 1974, 89),
  p('cls_bel_gerets', 'Eric Gerets', 'belgium', 'DF', 1975, 1991, 88),
  p('cls_bel_kompany', 'Vincent Kompany', 'belgium', 'DF', 2004, 2019, 89),

  p('cls_swe_rydberg', 'Sven Rydell', 'sweden', 'FW', 1923, 1932, 86),
  p('cls_swe_keller', 'Tore Keller', 'sweden', 'FW', 1924, 1938, 85),
  p('cls_swe_hamrin', 'Kurt Hamrin', 'sweden', 'FW', 1953, 1965, 89),
  p('cls_swe_ravelli', 'Thomas Ravelli', 'sweden', 'GK', 1981, 1997, 86),
  p('cls_swe_ljungberg', 'Freddie Ljungberg', 'sweden', 'MF', 1998, 2008, 87),

  p('cls_den_jorgensen_p', 'Poul Pedersen', 'denmark', 'FW', 1953, 1964, 83),
  p('cls_den_elkjaer', 'Preben Elkjær', 'denmark', 'FW', 1977, 1988, 90),
  p('cls_den_lerby', 'Søren Lerby', 'denmark', 'MF', 1978, 1989, 87),
  p('cls_den_olsen_m', 'Morten Olsen', 'denmark', 'DF', 1970, 1989, 88),
  p('cls_den_tomasson', 'Jon Dahl Tomasson', 'denmark', 'FW', 1997, 2010, 86),

  p('cls_pol_wilimowski', 'Ernst Wilimowski', 'poland', 'FW', 1934, 1939, 89),
  p('cls_pol_cieślik', 'Gerard Cieślik', 'poland', 'FW', 1947, 1958, 85),
  p('cls_pol_szarmach', 'Andrzej Szarmach', 'poland', 'FW', 1973, 1982, 87),
  p('cls_pol_zmuda', 'Władysław Żmuda', 'poland', 'DF', 1973, 1986, 87),
  p('cls_pol_blaszczykowski', 'Jakub Błaszczykowski', 'poland', 'MF', 2006, 2023, 84),

  p('cls_yug_marjanovic', 'Blagoje Marjanović', 'serbia', 'FW', 1926, 1938, 86),
  p('cls_yug_tirnanic', 'Aleksandar Tirnanić', 'serbia', 'MF', 1929, 1940, 85),
  p('cls_yug_beara', 'Vladimir Beara', 'croatia', 'GK', 1950, 1959, 90),
  p('cls_yug_sekularac', 'Dragoslav Šekularac', 'serbia', 'MF', 1956, 1966, 89),
  p('cls_yug_susic_s', 'Ivica Osim', 'bosnia', 'MF', 1964, 1969, 86),
  p('cls_cro_boban_p', 'Aljoša Asanović', 'croatia', 'MF', 1990, 2000, 86),
  p('cls_cro_prosinecki', 'Robert Prosinečki', 'croatia', 'MF', 1989, 2002, 89),
  p('cls_cro_rakitic', 'Ivan Rakitić', 'croatia', 'MF', 2007, 2019, 89),
  p('cls_cro_mandzukic', 'Mario Mandžukić', 'croatia', 'FW', 2007, 2018, 88),

  // === ROMANIA, SWITZERLAND, SCOTLAND, MEXICO, USA, AFRICA & ASIA CLASSICS ===
  p('cls_rou_baratky', 'Iuliu Baratky', 'romania', 'FW', 1933, 1940, 84),
  p('cls_rou_dobay', 'Ștefan Dobay', 'romania', 'FW', 1930, 1939, 84),
  p('cls_rou_dumitrache', 'Florea Dumitrache', 'romania', 'FW', 1968, 1974, 85),
  p('cls_rou_belodedici', 'Miodrag Belodedici', 'romania', 'DF', 1984, 2000, 86),
  p('cls_rou_popescu_g', 'Gheorghe Popescu', 'romania', 'DF', 1988, 2003, 87),
  p('cls_rou_mutu', 'Adrian Mutu', 'romania', 'FW', 2000, 2013, 85),

  p('cls_sui_abegglen', 'André Abegglen', 'switzerland', 'FW', 1927, 1943, 85),
  p('cls_sui_fatton', 'Jacques Fatton', 'switzerland', 'FW', 1946, 1955, 84),
  p('cls_sui_lichtsteiner', 'Stephan Lichtsteiner', 'switzerland', 'DF', 2006, 2019, 84),
  p('cls_sui_shaqiri', 'Xherdan Shaqiri', 'switzerland', 'FW', 2010, 2024, 85),

  p('cls_sco_james_a', 'Alex James', 'scotland', 'FW', 1925, 1932, 88),
  p('cls_sco_baxter', 'Jim Baxter', 'scotland', 'MF', 1960, 1967, 88),
  p('cls_sco_mackay', 'Dave Mackay', 'scotland', 'DF', 1957, 1965, 88),
  p('cls_sco_jordan', 'Joe Jordan', 'scotland', 'FW', 1973, 1982, 86),
  p('cls_sco_strachan', 'Gordon Strachan', 'scotland', 'MF', 1980, 1992, 86),

  p('cls_mex_casarin', 'Horacio Casarín', 'mexico', 'FW', 1937, 1950, 84),
  p('cls_mex_campos', 'Jorge Campos', 'mexico', 'GK', 1991, 2003, 85),
  p('cls_mex_borgetti', 'Jared Borgetti', 'mexico', 'FW', 1997, 2008, 84),
  p('cls_mex_guardado', 'Andrés Guardado', 'mexico', 'MF', 2005, 2022, 84),

  p('cls_usa_patenaude', 'Bert Patenaude', 'usa', 'FW', 1930, 1930, 82),
  p('cls_usa_gaetjens', 'Joe Gaetjens', 'usa', 'FW', 1950, 1950, 80),
  p('cls_usa_mcbride', 'Brian McBride', 'usa', 'FW', 1993, 2006, 83),
  p('cls_usa_reyna_c', 'Claudio Reyna', 'usa', 'MF', 1994, 2006, 84),
  p('cls_usa_howard', 'Tim Howard', 'usa', 'GK', 2002, 2017, 85),

  p('cls_col_higuita', 'René Higuita', 'colombia', 'GK', 1987, 1999, 85),
  p('cls_col_asprilla', 'Faustino Asprilla', 'colombia', 'FW', 1993, 2001, 86),

  p('cls_par_erico', 'Arsenio Erico', 'paraguay', 'FW', 1933, 1947, 89),
  p('cls_par_roque', 'Roque Santa Cruz', 'paraguay', 'FW', 1999, 2016, 84),

  p('cls_cmr_nkono', 'Thomas N\'Kono', 'cameroon', 'GK', 1975, 1994, 86),
  p('cls_cmr_oman_biyik', 'François Omam-Biyik', 'cameroon', 'FW', 1985, 1998, 84),
  p('cls_nga_yekini', 'Rashidi Yekini', 'nigeria', 'FW', 1984, 1998, 86),
  p('cls_egy_hassan_h', 'Hossam Hassan', 'egypt', 'FW', 1985, 2006, 85),
  p('cls_mar_naybet', 'Noureddine Naybet', 'morocco', 'DF', 1990, 2006, 85),
  p('cls_mar_badou', 'Badou Ezzaki', 'morocco', 'GK', 1979, 1992, 85),
  p('cls_alg_belloumi', 'Lakhdar Belloumi', 'algeria', 'MF', 1978, 1989, 86),

  p('cls_kor_hong', 'Hong Myung-bo', 'south_korea', 'DF', 1990, 2002, 85),
  p('cls_irn_azizi', 'Khodadad Azizi', 'iran', 'FW', 1992, 2004, 82),
  p('cls_irn_karimi', 'Ali Karimi', 'iran', 'MF', 1998, 2012, 84),
  p('cls_ksa_majed', 'Majed Abdullah', 'saudi_arabia', 'FW', 1977, 1994, 85),
  p('cls_ksa_al_deayea', 'Mohamed Al-Deayea', 'saudi_arabia', 'GK', 1993, 2006, 84),
];
