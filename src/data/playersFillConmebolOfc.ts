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

// Real capped international players for all 10 CONMEBOL (>=11) and 11 OFC (>=7-11) nations in 2026
export const FILL_CONMEBOL_OFC_PLAYERS: HistoricalPlayer[] = [
  // === ECUADOR (existing: Caicedo, Hincapié, Pacho, Plata, Estupiñán, E. Valencia, Páez, Galíndez, Alan Franco, Sarmiento) ===
  p('fco_ecu_1', 'Moisés Ramírez', 'ecuador', 'GK', 2021, 2033, 78),
  p('fco_ecu_2', 'Félix Torres', 'ecuador', 'DF', 2019, 2030, 80),
  p('fco_ecu_3', 'Ángelo Preciado', 'ecuador', 'DF', 2018, 2031, 79),
  p('fco_ecu_4', 'Carlos Gruezo', 'ecuador', 'MF', 2014, 2028, 78),

  // === PARAGUAY (existing: Almirón, Gómez, Enciso, Sanabria, Gatito, Alderete, Junior Alonso, Villasanti, Bobadilla, Sosa) ===
  p('fco_par_1', 'Carlos Coronel', 'paraguay', 'GK', 2023, 2031, 78),
  p('fco_par_2', 'Juan Cáceres', 'paraguay', 'DF', 2023, 2033, 77),
  p('fco_par_3', 'Andrés Cubas', 'paraguay', 'MF', 2019, 2030, 79),
  p('fco_par_4', 'Diego Gómez', 'paraguay', 'MF', 2022, 2035, 81),

  // === CHILE (existing: Maripán, Suazo, P. Díaz, Pulgar, Osorio, Brereton, Valdés, M. Núñez, Cortés, Aravena) ===
  p('fco_chi_1', 'Lawrence Vigouroux', 'chile', 'GK', 2024, 2031, 77),
  p('fco_chi_2', 'Rodrigo Echeverría', 'chile', 'MF', 2020, 2030, 78),
  p('fco_chi_3', 'Felipe Loyola', 'chile', 'DF', 2023, 2033, 78),
  p('fco_chi_4', 'Eduardo Vargas', 'chile', 'FW', 2009, 2026, 78),

  // === VENEZUELA (existing: Rondón, Soteldo, Y. Herrera, Aramburu) ===
  p('fco_ven_1', 'Rafael Romo', 'venezuela', 'GK', 2009, 2028, 78),
  p('fco_ven_2', 'Joel Graterol', 'venezuela', 'GK', 2021, 2031, 75),
  p('fco_ven_3', 'Nahuel Ferraresi', 'venezuela', 'DF', 2021, 2032, 77),
  p('fco_ven_4', 'Yordan Osorio', 'venezuela', 'DF', 2017, 2029, 77),
  p('fco_ven_5', 'Alexander González', 'venezuela', 'DF', 2011, 2027, 74),
  p('fco_ven_6', 'Miguel Navarro', 'venezuela', 'DF', 2022, 2032, 75),
  p('fco_ven_7', 'José Andrés Martínez', 'venezuela', 'MF', 2021, 2030, 78),
  p('fco_ven_8', 'Cristian Cásseres Jr.', 'venezuela', 'MF', 2020, 2033, 77),
  p('fco_ven_9', 'Jefferson Savarino', 'venezuela', 'MF', 2017, 2030, 79),
  p('fco_ven_10', 'Telasco Segovia', 'venezuela', 'MF', 2022, 2035, 76),
  p('fco_ven_11', 'Jhonder Cádiz', 'venezuela', 'FW', 2018, 2029, 76),

  // === PERU (existing: Lapadula, Carrillo, Tapia) ===
  p('fco_per_1', 'Pedro Gallese', 'peru', 'GK', 2014, 2028, 79),
  p('fco_per_2', 'Carlos Cáceda', 'peru', 'GK', 2016, 2027, 74),
  p('fco_per_3', 'Alexander Callens', 'peru', 'DF', 2013, 2028, 77),
  p('fco_per_4', 'Luis Advíncula', 'peru', 'DF', 2010, 2027, 77),
  p('fco_per_5', 'Marcos López', 'peru', 'DF', 2018, 2032, 76),
  p('fco_per_6', 'Carlos Zambrano', 'peru', 'DF', 2008, 2026, 76),
  p('fco_per_7', 'Sergio Peña', 'peru', 'MF', 2017, 2029, 76),
  p('fco_per_8', 'Wilder Cartagena', 'peru', 'MF', 2017, 2029, 75),
  p('fco_per_9', 'Piero Quispe', 'peru', 'MF', 2022, 2034, 76),
  p('fco_per_10', 'Edison Flores', 'peru', 'FW', 2013, 2028, 76),
  p('fco_per_11', 'Alex Valera', 'peru', 'FW', 2021, 2030, 75),

  // === BOLIVIA (existing: Terceros, Viscarra) ===
  p('fco_bol_1', 'Carlos Lampe', 'bolivia', 'GK', 2010, 2027, 74),
  p('fco_bol_2', 'Luis Haquín', 'bolivia', 'DF', 2017, 2030, 74),
  p('fco_bol_3', 'Marcelo Suárez', 'bolivia', 'DF', 2023, 2034, 72),
  p('fco_bol_4', 'Diego Medina', 'bolivia', 'DF', 2022, 2034, 72),
  p('fco_bol_5', 'Roberto Fernández', 'bolivia', 'DF', 2019, 2032, 74),
  p('fco_bol_6', 'Gabriel Villamíl', 'bolivia', 'MF', 2021, 2034, 74),
  p('fco_bol_7', 'Ramiro Vaca', 'bolivia', 'MF', 2017, 2031, 75),
  p('fco_bol_8', 'Robson Matheus', 'bolivia', 'MF', 2024, 2035, 73),
  p('fco_bol_9', 'Héctor Cuéllar', 'bolivia', 'MF', 2023, 2033, 72),
  p('fco_bol_10', 'Carmelo Algarañaz', 'bolivia', 'FW', 2016, 2029, 73),
  p('fco_bol_11', 'Lucas Chávez', 'bolivia', 'FW', 2023, 2035, 73),

  // === NEW ZEALAND (existing: Chris Wood, Liberato Cacace, Sarpreet Singh) ===
  p('fco_nzl_1', 'Max Crocombe', 'new_zealand', 'GK', 2018, 2029, 72),
  p('fco_nzl_2', 'Alex Paulsen', 'new_zealand', 'GK', 2024, 2036, 73),
  p('fco_nzl_3', 'Michael Boxall', 'new_zealand', 'DF', 2011, 2027, 73),
  p('fco_nzl_4', 'Nando Pijnaker', 'new_zealand', 'DF', 2019, 2031, 72),
  p('fco_nzl_5', 'Tim Payne', 'new_zealand', 'DF', 2012, 2028, 72),
  p('fco_nzl_6', 'Joe Bell', 'new_zealand', 'MF', 2019, 2032, 74),
  p('fco_nzl_7', 'Marko Stamenić', 'new_zealand', 'MF', 2021, 2035, 75),
  p('fco_nzl_8', 'Matthew Garbett', 'new_zealand', 'MF', 2021, 2035, 74),
  p('fco_nzl_9', 'Elijah Just', 'new_zealand', 'MF', 2019, 2033, 73),
  p('fco_nzl_10', 'Ben Waine', 'new_zealand', 'FW', 2022, 2034, 73),
  p('fco_nzl_11', 'Kosta Barbarouses', 'new_zealand', 'FW', 2008, 2027, 72),

  // === TAHITI (existing: Teaonui Tehau) ===
  p('fco_tah_1', 'Teave Teamotuaitau', 'tahiti', 'GK', 2021, 2031, 61),
  p('fco_tah_2', 'Matatia Paama', 'tahiti', 'DF', 2016, 2029, 62),
  p('fco_tah_3', 'Kevin Barbe', 'tahiti', 'DF', 2019, 2030, 61),
  p('fco_tah_4', 'Kévin Tissot', 'tahiti', 'DF', 2022, 2031, 60),
  p('fco_tah_7', 'Heimano Bourebare', 'tahiti', 'MF', 2010, 2027, 62),
  p('fco_tah_8', 'Roonui Tinirauarii', 'tahiti', 'MF', 2022, 2032, 62),
  p('fco_tah_9', 'Benoît Mathon', 'tahiti', 'FW', 2024, 2031, 61),

  // === NEW CALEDONIA (existing: Gope-Fenepej, Zeoula, Nyikeine) ===
  p('fco_ncl_1', 'Thomas Schmidt', 'new_caledonia', 'GK', 2016, 2029, 60),
  p('fco_ncl_2', 'Joseph Athale', 'new_caledonia', 'DF', 2016, 2029, 62),
  p('fco_ncl_3', 'Emile Bearune', 'new_caledonia', 'DF', 2010, 2026, 61),
  p('fco_ncl_4', 'Bernard Iwa', 'new_caledonia', 'DF', 2022, 2032, 60),
  p('fco_ncl_5', 'Joris Kenon', 'new_caledonia', 'MF', 2022, 2032, 62),
  p('fco_ncl_6', 'Morgan Mathelon', 'new_caledonia', 'MF', 2019, 2030, 60),
  p('fco_ncl_7', 'Pierre Bako', 'new_caledonia', 'MF', 2021, 2031, 61),
  p('fco_ncl_8', 'Jean-Jacques Katrawa', 'new_caledonia', 'FW', 2022, 2031, 61),

  // === FIJI (existing: Roy Krishna, Setareki Hughes) ===
  p('fco_fij_1', 'Jerome Narayan', 'fiji', 'GK', 2023, 2032, 60),
  p('fco_fij_2', 'Akuila Mateisuva', 'fiji', 'GK', 2022, 2029, 60),
  p('fco_fij_3', 'Gabriele Matanisiga', 'fiji', 'DF', 2019, 2030, 61),
  p('fco_fij_4', 'Sterling Vasconcellos', 'fiji', 'DF', 2023, 2036, 61),
  p('fco_fij_5', 'Filipe Baravilala', 'fiji', 'DF', 2021, 2030, 60),
  p('fco_fij_6', 'Tevita Waranaivalu', 'fiji', 'MF', 2015, 2028, 61),
  p('fco_fij_7', 'Thomas Dunn', 'fiji', 'MF', 2023, 2035, 62),
  p('fco_fij_8', 'Nabil Begg', 'fiji', 'MF', 2023, 2036, 62),
  p('fco_fij_9', 'Sairusi Nalaubu', 'fiji', 'FW', 2022, 2030, 62),

  // === SOLOMON ISLANDS (existing: Lea'alafa, Komolong, Mango) ===
  p('fco_sol_1', 'Desmond Tutu', 'solomon_islands', 'GK', 2019, 2029, 59),
  p('fco_sol_2', 'Javin Alick', 'solomon_islands', 'DF', 2022, 2032, 60),
  p('fco_sol_3', 'Leon Kofana', 'solomon_islands', 'DF', 2022, 2034, 60),
  p('fco_sol_4', 'William Komasi', 'solomon_islands', 'MF', 2021, 2032, 60),
  p('fco_sol_5', 'Atkin Kaua', 'solomon_islands', 'MF', 2016, 2029, 62),
  p('fco_sol_6', 'Gagame Feni', 'solomon_islands', 'FW', 2012, 2027, 61),
  p('fco_sol_7', 'Raphael Lea\'i', 'solomon_islands', 'FW', 2022, 2035, 63),

  // === VANUATU (existing: James Chilia, Brian Kaltak, Jonathan Spokeyjack) ===
  p('fco_van_1', 'Dgen Leo', 'vanuatu', 'GK', 2024, 2035, 59),
  p('fco_van_2', 'Jason Thomas', 'vanuatu', 'DF', 2015, 2029, 60),
  p('fco_van_3', 'Jeffrey Tasso', 'vanuatu', 'DF', 2022, 2031, 59),
  p('fco_van_4', 'Jared Clark', 'vanuatu', 'MF', 2022, 2032, 61),
  p('fco_van_5', 'John Alick', 'vanuatu', 'MF', 2017, 2028, 60),
  p('fco_van_6', 'Bong Kalo', 'vanuatu', 'MF', 2015, 2029, 61),
  p('fco_van_7', 'Alex Saniel', 'vanuatu', 'FW', 2017, 2029, 61),

  // === PAPUA NEW GUINEA (existing: Ronald Warisan, Raymond Gunemba, Ati Kepo) ===
  p('fco_png_1', 'Dave Tomare', 'papua_new_guinea', 'GK', 2022, 2031, 58),
  p('fco_png_2', 'Alwin Komolong', 'papua_new_guinea', 'DF', 2016, 2028, 61),
  p('fco_png_3', 'Daniel Joe', 'papua_new_guinea', 'DF', 2012, 2027, 59),
  p('fco_png_4', 'Koriak Upaiga', 'papua_new_guinea', 'DF', 2011, 2027, 59),
  p('fco_png_5', 'Emmanuel Simon', 'papua_new_guinea', 'MF', 2014, 2028, 60),
  p('fco_png_6', 'Pala Paul', 'papua_new_guinea', 'MF', 2022, 2031, 59),
  p('fco_png_7', 'Tommy Semmy', 'papua_new_guinea', 'FW', 2014, 2028, 61),

  // === SAMOA (existing: Pele Fatu, Johnny Hall) ===
  p('fco_sam_1', 'Joel Bartley', 'samoa', 'GK', 2023, 2034, 57),
  p('fco_sam_2', 'Luke Salisbury', 'samoa', 'DF', 2023, 2036, 58),
  p('fco_sam_3', 'Andrew Setefano', 'samoa', 'DF', 2011, 2027, 58),
  p('fco_sam_4', 'Niko Steinmetz', 'samoa', 'DF', 2024, 2034, 58),
  p('fco_sam_5', 'Dauntae Mariner', 'samoa', 'MF', 2023, 2033, 58),
  p('fco_sam_6', 'Dilo Tumua', 'samoa', 'MF', 2023, 2033, 58),
  p('fco_sam_7', 'Pharrell Trainor', 'samoa', 'FW', 2023, 2036, 59),

  // === AMERICAN SAMOA (existing: 0) ===
  p('fco_asa_1', 'Roy Ledoux', 'american_samoa', 'MF', 2019, 2031, 55),
  p('fco_asa_2', 'Matthew Taga\'i', 'american_samoa', 'GK', 2023, 2033, 53),
  p('fco_asa_3', 'Kuresa Taga\'i', 'american_samoa', 'MF', 2019, 2031, 55),
  p('fco_asa_4', 'Puni Samuelu', 'american_samoa', 'DF', 2019, 2030, 54),
  p('fco_asa_5', 'Ueli Tualaulelei', 'american_samoa', 'DF', 2019, 2030, 54),
  p('fco_asa_6', 'Walter Pati', 'american_samoa', 'MF', 2019, 2031, 55),
  p('fco_asa_7', 'Austin Kaleopa', 'american_samoa', 'MF', 2019, 2031, 54),
  p('fco_asa_8', 'Pati Feaunati', 'american_samoa', 'FW', 2023, 2033, 55),

  // === COOK ISLANDS (existing: Elikana, Saghabi, Simiona) ===
  p('fco_cok_1', 'Ngereine Maro', 'cook_islands', 'GK', 2023, 2034, 55),
  p('fco_cok_2', 'Avi Enoka', 'cook_islands', 'DF', 2022, 2032, 56),
  p('fco_cok_3', 'Orin Prattley', 'cook_islands', 'DF', 2022, 2030, 56),
  p('fco_cok_4', 'Paavo Mustonen', 'cook_islands', 'MF', 2007, 2026, 56),
  p('fco_cok_5', 'Lee Harmon', 'cook_islands', 'MF', 2015, 2028, 56),
  p('fco_cok_6', 'Tremaine Rimene-Albrett', 'cook_islands', 'FW', 2023, 2034, 56),

  // === TONGA (existing: Semisi Otukolo, Hemaloto Polovili) ===
  p('fco_tga_1', 'Nimilote Moala', 'tonga', 'GK', 2023, 2033, 54),
  p('fco_tga_2', 'Sione Uhatahi', 'tonga', 'DF', 2011, 2027, 55),
  p('fco_tga_3', 'Kulisitofa Kite', 'tonga', 'DF', 2019, 2032, 55),
  p('fco_tga_4', 'Petueli Tokotaha', 'tonga', 'MF', 2019, 2030, 55),
  p('fco_tga_5', 'Vai Lutu', 'tonga', 'MF', 2019, 2031, 55),
  p('fco_tga_6', 'Mohammed Rajani', 'tonga', 'FW', 2023, 2033, 56),
];
