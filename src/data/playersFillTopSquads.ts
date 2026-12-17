import { HistoricalPlayer, PlayerPosition } from '../types';

function p(
  id: string,
  name: string,
  nationId: string,
  position: PlayerPosition,
  eraStart: number,
  eraEnd: number,
  rating: number,
  isLegend = false
): HistoricalPlayer {
  return { id, name, nationId, position, eraStart, eraEnd, rating, isLegend };
}

// Expanding top international nations to 16-20 active 2026 capped players
export const FILL_TOP_SQUADS_PLAYERS: HistoricalPlayer[] = [
  // === ARGENTINA (14 -> 18) ===
  p('fts_arg_1', 'Walter Benítez', 'argentina', 'GK', 2024, 2030, 81),
  p('fts_arg_2', 'Gonzalo Montiel', 'argentina', 'DF', 2019, 2029, 81),
  p('fts_arg_3', 'Exequiel Palacios', 'argentina', 'MF', 2018, 2030, 84),
  p('fts_arg_4', 'Giovani Lo Celso', 'argentina', 'MF', 2017, 2029, 83),

  // === SPAIN (15 -> 19) ===
  p('fts_esp_1', 'Álex Remiro', 'spain', 'GK', 2024, 2030, 82),
  p('fts_esp_2', 'Robin Le Normand', 'spain', 'DF', 2023, 2031, 84),
  p('fts_esp_3', 'Pedro Porro', 'spain', 'DF', 2021, 2032, 84),
  p('fts_esp_4', 'Ferran Torres', 'spain', 'FW', 2020, 2032, 83),

  // === FRANCE (15 -> 19) ===
  p('fts_fra_1', 'Brice Samba', 'france', 'GK', 2023, 2030, 81),
  p('fts_fra_2', 'Dayot Upamecano', 'france', 'DF', 2020, 2031, 85),
  p('fts_fra_3', 'Malo Gusto', 'france', 'DF', 2023, 2035, 83),
  p('fts_fra_4', 'Randal Kolo Muani', 'france', 'FW', 2022, 2031, 83),

  // === BRAZIL (15 -> 19) ===
  p('fts_bra_1', 'Bento', 'brazil', 'GK', 2024, 2033, 82),
  p('fts_bra_2', 'Murillo', 'brazil', 'DF', 2024, 2035, 83),
  p('fts_bra_3', 'Vanderson', 'brazil', 'DF', 2023, 2034, 82),
  p('fts_bra_4', 'Savinho', 'brazil', 'FW', 2024, 2036, 84),

  // === GERMANY (13 -> 18) ===
  p('fts_ger_1', 'Alexander Nübel', 'germany', 'GK', 2024, 2032, 81),
  p('fts_ger_2', 'Maximilian Mittelstädt', 'germany', 'DF', 2024, 2031, 82),
  p('fts_ger_3', 'Benjamin Henrichs', 'germany', 'DF', 2016, 2030, 81),
  p('fts_ger_4', 'Robert Andrich', 'germany', 'MF', 2023, 2029, 82),
  p('fts_ger_5', 'Serge Gnabry', 'germany', 'FW', 2016, 2028, 84),

  // === ENGLAND (15 -> 19) ===
  p('fts_eng_1', 'Aaron Ramsdale', 'england', 'GK', 2021, 2032, 81),
  p('fts_eng_2', 'Levi Colwill', 'england', 'DF', 2023, 2036, 83),
  p('fts_eng_3', 'Conor Gallagher', 'england', 'MF', 2021, 2032, 83),
  p('fts_eng_4', 'Jarrod Bowen', 'england', 'FW', 2022, 2030, 83),

  // === PORTUGAL (13 -> 18) ===
  p('fts_por_1', 'José Sá', 'portugal', 'GK', 2023, 2029, 81),
  p('fts_por_2', 'António Silva', 'portugal', 'DF', 2022, 2036, 83),
  p('fts_por_3', 'João Cancelo', 'portugal', 'DF', 2016, 2028, 85),
  p('fts_por_4', 'João Palhinha', 'portugal', 'MF', 2021, 2029, 84),
  p('fts_por_5', 'Francisco Conceição', 'portugal', 'FW', 2024, 2036, 83),

  // === NETHERLANDS (13 -> 18) ===
  p('fts_ned_1', 'Mark Flekken', 'netherlands', 'GK', 2022, 2029, 81),
  p('fts_ned_2', 'Jurriën Timber', 'netherlands', 'DF', 2021, 2034, 84),
  p('fts_ned_3', 'Matthijs de Ligt', 'netherlands', 'DF', 2017, 2032, 84),
  p('fts_ned_4', 'Teun Koopmeiners', 'netherlands', 'MF', 2020, 2031, 84),
  p('fts_ned_5', 'Brian Brobbey', 'netherlands', 'FW', 2023, 2034, 81),

  // === ITALY (13 -> 18) ===
  p('fts_ita_1', 'Alex Meret', 'italy', 'GK', 2019, 2030, 81),
  p('fts_ita_2', 'Andrea Cambiaso', 'italy', 'DF', 2024, 2033, 83),
  p('fts_ita_3', 'Destiny Udogie', 'italy', 'DF', 2023, 2035, 83),
  p('fts_ita_4', 'Samuele Ricci', 'italy', 'MF', 2022, 2034, 82),
  p('fts_ita_5', 'Giacomo Raspadori', 'italy', 'FW', 2021, 2032, 81),

  // === BELGIUM (12 -> 17) ===
  p('fts_bel_1', 'Koen Casteels', 'belgium', 'GK', 2020, 2028, 82),
  p('fts_bel_2', 'Wout Faes', 'belgium', 'DF', 2022, 2031, 80),
  p('fts_bel_3', 'Orel Mangala', 'belgium', 'MF', 2022, 2031, 80),
  p('fts_bel_4', 'Charles De Ketelaere', 'belgium', 'FW', 2020, 2034, 83),
  p('fts_bel_5', 'Johan Bakayoko', 'belgium', 'FW', 2023, 2036, 82),

  // === URUGUAY (11 -> 16) ===
  p('fts_uru_1', 'Santiago Mele', 'uruguay', 'GK', 2023, 2032, 78),
  p('fts_uru_2', 'Nahitan Nández', 'uruguay', 'DF', 2017, 2029, 80),
  p('fts_uru_3', 'Guillermo Varela', 'uruguay', 'DF', 2017, 2028, 78),
  p('fts_uru_4', 'Giorgian de Arrascaeta', 'uruguay', 'MF', 2014, 2028, 82),
  p('fts_uru_5', 'Brian Rodríguez', 'uruguay', 'FW', 2019, 2032, 79),

  // === COLOMBIA (11 -> 16) ===
  p('fts_col_1', 'Álvaro Montero', 'colombia', 'GK', 2019, 2029, 77),
  p('fts_col_2', 'Yerry Mina', 'colombia', 'DF', 2016, 2028, 79),
  p('fts_col_3', 'Jhon Lucumí', 'colombia', 'DF', 2019, 2031, 81),
  p('fts_col_4', 'Kevin Castaño', 'colombia', 'MF', 2023, 2033, 78),
  p('fts_col_5', 'Rafael Santos Borré', 'colombia', 'FW', 2019, 2029, 79),

  // === CROATIA (11 -> 16) ===
  p('fts_cro_1', 'Ivica Ivušić', 'croatia', 'GK', 2021, 2029, 77),
  p('fts_cro_2', 'Borna Sosa', 'croatia', 'DF', 2021, 2031, 79),
  p('fts_cro_3', 'Marin Pongračić', 'croatia', 'DF', 2020, 2030, 79),
  p('fts_cro_4', 'Mario Pašalić', 'croatia', 'MF', 2014, 2029, 81),
  p('fts_cro_5', 'Lovro Majer', 'croatia', 'MF', 2017, 2031, 81),

  // === DENMARK (11 -> 16) ===
  p('fts_den_1', 'Mads Hermansen', 'denmark', 'GK', 2024, 2034, 80),
  p('fts_den_2', 'Victor Nelsson', 'denmark', 'DF', 2020, 2031, 79),
  p('fts_den_3', 'Alexander Bah', 'denmark', 'DF', 2020, 2030, 79),
  p('fts_den_4', 'Christian Nørgaard', 'denmark', 'MF', 2020, 2028, 80),
  p('fts_den_5', 'Gustav Isaksen', 'denmark', 'FW', 2024, 2035, 80),

  // === JAPAN (12 -> 17) ===
  p('fts_jpn_1', 'Keisuke Osako', 'japan', 'GK', 2019, 2032, 77),
  p('fts_jpn_2', 'Yukinari Sugawara', 'japan', 'DF', 2020, 2033, 80),
  p('fts_jpn_3', 'Koki Machida', 'japan', 'DF', 2023, 2031, 79),
  p('fts_jpn_4', 'Ao Tanaka', 'japan', 'MF', 2021, 2031, 80),
  p('fts_jpn_5', 'Keito Nakamura', 'japan', 'FW', 2023, 2033, 80),

  // === USA (12 -> 17) ===
  p('fts_usa_1', 'Matt Freese', 'usa', 'GK', 2024, 2033, 76),
  p('fts_usa_2', 'Joe Scally', 'usa', 'DF', 2022, 2035, 78),
  p('fts_usa_3', 'Cameron Carter-Vickers', 'usa', 'DF', 2017, 2030, 79),
  p('fts_usa_4', 'Johnny Cardoso', 'usa', 'MF', 2020, 2034, 80),
  p('fts_usa_5', 'Malik Tillman', 'usa', 'MF', 2022, 2035, 80),

  // === SENEGAL (11 -> 16) ===
  p('fts_sen_1', 'Mory Diaw', 'senegal', 'GK', 2023, 2029, 76),
  p('fts_sen_2', 'Abdou Diallo', 'senegal', 'DF', 2021, 2029, 78),
  p('fts_sen_3', 'Ismail Jakobs', 'senegal', 'DF', 2022, 2032, 78),
  p('fts_sen_4', 'Pathé Ciss', 'senegal', 'MF', 2022, 2029, 78),
  p('fts_sen_5', 'Habib Diallo', 'senegal', 'FW', 2018, 2029, 78),

  // === SERBIA (11 -> 16) ===
  p('fts_srb_1', 'Vanja Milinković-Savić', 'serbia', 'GK', 2021, 2030, 81),
  p('fts_srb_2', 'Miloš Veljković', 'serbia', 'DF', 2017, 2028, 78),
  p('fts_srb_3', 'Ivan Ilić', 'serbia', 'MF', 2021, 2034, 79),
  p('fts_srb_4', 'Nemanja Maksimović', 'serbia', 'MF', 2016, 2028, 79),
  p('fts_srb_5', 'Filip Kostić', 'serbia', 'MF', 2015, 2027, 79),

  // === SCOTLAND (11 -> 16) ===
  p('fts_sco_1', 'Craig Gordon', 'scotland', 'GK', 2004, 2026, 75),
  p('fts_sco_2', 'Grant Hanley', 'scotland', 'DF', 2011, 2027, 75),
  p('fts_sco_3', 'Anthony Ralston', 'scotland', 'DF', 2021, 2030, 75),
  p('fts_sco_4', 'Ryan Christie', 'scotland', 'MF', 2017, 2029, 79),
  p('fts_sco_5', 'Lyndon Dykes', 'scotland', 'FW', 2020, 2028, 75),

  // === GREECE (11 -> 16) ===
  p('fts_gre_1', 'Konstantinos Tzolakis', 'greece', 'GK', 2024, 2036, 79),
  p('fts_gre_2', 'Lazaros Rota', 'greece', 'DF', 2020, 2030, 77),
  p('fts_gre_3', 'Dimitris Giannoulis', 'greece', 'DF', 2018, 2029, 77),
  p('fts_gre_4', 'Dimitris Kourbelis', 'greece', 'MF', 2017, 2028, 76),
  p('fts_gre_5', 'Tasos Douvikas', 'greece', 'FW', 2021, 2032, 78),

  // === AUSTRALIA (11 -> 16) ===
  p('fts_aus_1', 'Paul Izzo', 'australia', 'GK', 2024, 2030, 73),
  p('fts_aus_2', 'Aziz Behich', 'australia', 'DF', 2012, 2027, 74),
  p('fts_aus_3', 'Lewis Miller', 'australia', 'DF', 2023, 2033, 74),
  p('fts_aus_4', 'Aiden O\'Neill', 'australia', 'MF', 2023, 2031, 75),
  p('fts_aus_5', 'Martin Boyle', 'australia', 'FW', 2018, 2028, 75),
];
