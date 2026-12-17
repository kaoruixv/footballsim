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

// Real capped international players across CONCACAF nations active in 2026
export const FILL_CONCACAF_PLAYERS: HistoricalPlayer[] = [
  // === MEXICO (existing: S. Giménez, E. Álvarez, H. Lozano, Malagón, Vásquez, Montes, Chávez, Pineda, R. Jiménez, Vega) ===
  p('fcon_mex_1', 'Guillermo Ochoa', 'mexico', 'GK', 2005, 2026, 79),
  p('fcon_mex_2', 'Jorge Sánchez', 'mexico', 'DF', 2019, 2030, 77),
  p('fcon_mex_3', 'Jesús Gallardo', 'mexico', 'DF', 2016, 2028, 77),
  p('fcon_mex_4', 'Carlos Rodríguez', 'mexico', 'MF', 2019, 2030, 78),
  p('fcon_mex_5', 'Julián Quiñones', 'mexico', 'FW', 2023, 2031, 79),

  // === CANADA (existing: Davies, J. David, Buchanan, Crépeau, Johnston, Bombito, Eustáquio, Koné, Larin, Shaffelburg) ===
  p('fcon_can_1', 'Dayne St. Clair', 'canada', 'GK', 2021, 2032, 77),
  p('fcon_can_2', 'Kamal Miller', 'canada', 'DF', 2019, 2030, 76),
  p('fcon_can_3', 'Derek Cornelius', 'canada', 'DF', 2018, 2030, 76),
  p('fcon_can_4', 'Richie Laryea', 'canada', 'DF', 2019, 2028, 76),
  p('fcon_can_5', 'Jonathan Osorio', 'canada', 'MF', 2013, 2027, 76),

  // === PANAMA (existing: Carrasquilla, Fajardo, Mosquera, M.A. Murillo) ===
  p('fcon_pan_1', 'Luis Mejía', 'panama', 'GK', 2009, 2027, 73),
  p('fcon_pan_2', 'José Córdoba', 'panama', 'DF', 2022, 2033, 76),
  p('fcon_pan_3', 'Edgardo Fariña', 'panama', 'DF', 2023, 2033, 74),
  p('fcon_pan_4', 'Fidel Escobar', 'panama', 'DF', 2015, 2028, 74),
  p('fcon_pan_5', 'Éric Davis', 'panama', 'DF', 2010, 2027, 73),
  p('fcon_pan_6', 'Aníbal Godoy', 'panama', 'MF', 2010, 2027, 74),
  p('fcon_pan_7', 'Cristian Martínez', 'panama', 'MF', 2016, 2029, 73),
  p('fcon_pan_8', 'Yoel Bárcenas', 'panama', 'MF', 2014, 2028, 74),
  p('fcon_pan_9', 'Ismael Díaz', 'panama', 'FW', 2014, 2029, 75),

  // === COSTA RICA (existing: Manfred Ugalde, Joel Campbell) ===
  p('fcon_crc_1', 'Patrick Sequeira', 'costa_rica', 'GK', 2022, 2033, 74),
  p('fcon_crc_2', 'Kevin Chamorro', 'costa_rica', 'GK', 2022, 2032, 72),
  p('fcon_crc_3', 'Francisco Calvo', 'costa_rica', 'DF', 2011, 2027, 74),
  p('fcon_crc_4', 'Juan Pablo Vargas', 'costa_rica', 'DF', 2017, 2029, 74),
  p('fcon_crc_5', 'Jeyland Mitchell', 'costa_rica', 'DF', 2024, 2037, 75),
  p('fcon_crc_6', 'Julio Cascante', 'costa_rica', 'DF', 2015, 2028, 73),
  p('fcon_crc_7', 'Brandon Aguilera', 'costa_rica', 'MF', 2022, 2035, 74),
  p('fcon_crc_8', 'Orlando Galo', 'costa_rica', 'MF', 2021, 2032, 73),
  p('fcon_crc_9', 'Josimar Alcócer', 'costa_rica', 'FW', 2023, 2036, 74),
  p('fcon_crc_10', 'Alonso Martínez', 'costa_rica', 'FW', 2021, 2031, 75),

  // === JAMAICA (existing: Bailey, Antonio, Blake, Pinnock) ===
  p('fcon_jam_1', 'Jahmali Waite', 'jamaica', 'GK', 2022, 2031, 72),
  p('fcon_jam_2', 'Damion Lowe', 'jamaica', 'DF', 2016, 2028, 73),
  p('fcon_jam_3', 'Di\'Shon Bernard', 'jamaica', 'DF', 2023, 2033, 74),
  p('fcon_jam_4', 'Greg Leigh', 'jamaica', 'DF', 2020, 2029, 73),
  p('fcon_jam_5', 'Dexter Lembikisa', 'jamaica', 'DF', 2023, 2036, 73),
  p('fcon_jam_6', 'Bobby Decordova-Reid', 'jamaica', 'MF', 2019, 2028, 76),
  p('fcon_jam_7', 'Kasey Palmer', 'jamaica', 'MF', 2021, 2030, 74),
  p('fcon_jam_8', 'Joel Latibeaudiere', 'jamaica', 'DF', 2022, 2032, 74),
  p('fcon_jam_9', 'Shamar Nicholson', 'jamaica', 'FW', 2017, 2030, 75),

  // === HONDURAS (existing: A. Lozano, Menjívar, Palma) ===
  p('fcon_hon_1', 'Harold Fonseca', 'honduras', 'GK', 2019, 2028, 69),
  p('fcon_hon_2', 'Denil Maldonado', 'honduras', 'DF', 2019, 2031, 73),
  p('fcon_hon_3', 'Luis Vega', 'honduras', 'DF', 2023, 2033, 71),
  p('fcon_hon_4', 'Andy Najar', 'honduras', 'DF', 2011, 2027, 72),
  p('fcon_hon_5', 'Joseph Rosales', 'honduras', 'DF', 2022, 2033, 73),
  p('fcon_hon_6', 'Kervin Arriaga', 'honduras', 'MF', 2020, 2031, 74),
  p('fcon_hon_7', 'Deybi Flores', 'honduras', 'MF', 2015, 2029, 72),
  p('fcon_hon_8', 'Edwin Rodríguez', 'honduras', 'MF', 2019, 2031, 72),
  p('fcon_hon_9', 'Jorge Benguché', 'honduras', 'FW', 2019, 2029, 71),

  // === EL SALVADOR (existing: Zavaleta, Cerén, Brayan Gil) ===
  p('fcon_slv_1', 'Mario González', 'el_salvador', 'GK', 2021, 2031, 69),
  p('fcon_slv_2', 'Julio Sibrián', 'el_salvador', 'DF', 2021, 2030, 68),
  p('fcon_slv_3', 'Jorge Cruz', 'el_salvador', 'DF', 2023, 2033, 68),
  p('fcon_slv_4', 'Bryan Tamacas', 'el_salvador', 'DF', 2016, 2028, 68),
  p('fcon_slv_5', 'Alexander Larín', 'el_salvador', 'DF', 2012, 2027, 68),
  p('fcon_slv_6', 'Narciso Orellana', 'el_salvador', 'MF', 2014, 2027, 69),
  p('fcon_slv_7', 'Christian Martínez', 'el_salvador', 'MF', 2021, 2030, 69),
  p('fcon_slv_8', 'Jairo Henríquez', 'el_salvador', 'MF', 2015, 2028, 68),
  p('fcon_slv_9', 'Rafael Tejada', 'el_salvador', 'FW', 2024, 2034, 68),

  // === HAITI (existing: Nazon, Pierrot, Placide) ===
  p('fcon_hai_1', 'Alexandre Pierre', 'haiti', 'GK', 2022, 2033, 70),
  p('fcon_hai_2', 'Ricardo Adé', 'haiti', 'DF', 2016, 2028, 71),
  p('fcon_hai_3', 'Jean-Kévin Duverne', 'haiti', 'DF', 2024, 2032, 74),
  p('fcon_hai_4', 'Carlens Arcus', 'haiti', 'DF', 2016, 2029, 72),
  p('fcon_hai_5', 'Duke Lacroix', 'haiti', 'DF', 2023, 2030, 70),
  p('fcon_hai_6', 'Danley Jean Jacques', 'haiti', 'MF', 2023, 2033, 73),
  p('fcon_hai_7', 'Leverton Pierre', 'haiti', 'MF', 2021, 2031, 71),
  p('fcon_hai_8', 'Derrick Etienne Jr.', 'haiti', 'FW', 2016, 2029, 71),
  p('fcon_hai_9', 'Fafà Picault', 'haiti', 'FW', 2023, 2028, 72),

  // === CURACAO (existing: Juninho Bacuna, Room, Martina, Janga) ===
  p('fcon_cuw_1', 'Trevor Doornbusch', 'curacao', 'GK', 2023, 2033, 68),
  p('fcon_cuw_2', 'Juriën Gaari', 'curacao', 'DF', 2016, 2028, 69),
  p('fcon_cuw_3', 'Roshon van Eijma', 'curacao', 'DF', 2021, 2032, 68),
  p('fcon_cuw_4', 'Sherel Floranus', 'curacao', 'DF', 2023, 2031, 70),
  p('fcon_cuw_5', 'Leandro Bacuna', 'curacao', 'MF', 2016, 2027, 72),
  p('fcon_cuw_6', 'Kenji Gorré', 'curacao', 'FW', 2019, 2029, 70),
  p('fcon_cuw_7', 'Jearl Margaritha', 'curacao', 'FW', 2023, 2033, 69),
  p('fcon_cuw_8', 'Gervane Kastaneer', 'curacao', 'FW', 2018, 2029, 70),

  // === TRINIDAD & TOBAGO (existing: Levi García, Alvin Jones, Kevin Molino) ===
  p('fcon_tto_1', 'Denzil Smith', 'trinidad_tobago', 'GK', 2023, 2033, 67),
  p('fcon_tto_2', 'Aubrey David', 'trinidad_tobago', 'DF', 2012, 2027, 68),
  p('fcon_tto_3', 'Justin Garcia', 'trinidad_tobago', 'DF', 2019, 2030, 67),
  p('fcon_tto_4', 'Shannon Gomez', 'trinidad_tobago', 'DF', 2015, 2028, 68),
  p('fcon_tto_5', 'Andre Rampersad', 'trinidad_tobago', 'MF', 2023, 2030, 68),
  p('fcon_tto_6', 'Daniel Phillips', 'trinidad_tobago', 'MF', 2021, 2033, 69),
  p('fcon_tto_7', 'Ajani Fortune', 'trinidad_tobago', 'MF', 2021, 2034, 69),
  p('fcon_tto_8', 'Nathaniel James', 'trinidad_tobago', 'FW', 2023, 2036, 68),
  p('fcon_tto_9', 'Ryan Telfer', 'trinidad_tobago', 'FW', 2019, 2029, 68),

  // === GUATEMALA (existing: Rubio Rubin, Nicholas Hagen, Óscar Castellanos) ===
  p('fcon_gua_1', 'Kenderson Navarro', 'guatemala', 'GK', 2021, 2032, 67),
  p('fcon_gua_2', 'José Pinto', 'guatemala', 'DF', 2016, 2029, 70),
  p('fcon_gua_3', 'Nicolás Samayoa', 'guatemala', 'DF', 2018, 2029, 69),
  p('fcon_gua_4', 'Aarón Herrera', 'guatemala', 'DF', 2023, 2031, 72),
  p('fcon_gua_5', 'José Ardón', 'guatemala', 'DF', 2022, 2032, 68),
  p('fcon_gua_6', 'Rodrigo Saravia', 'guatemala', 'MF', 2016, 2028, 69),
  p('fcon_gua_7', 'Alejandro Galindo', 'guatemala', 'MF', 2012, 2027, 69),
  p('fcon_gua_8', 'Óscar Santis', 'guatemala', 'FW', 2021, 2032, 70),
  p('fcon_gua_9', 'Nathaniel Mendez-Laing', 'guatemala', 'FW', 2023, 2028, 72),

  // === SURINAME (existing: Becker, Hahn, Donk, Chery) ===
  p('fcon_sur_1', 'Etienne Vaessen', 'suriname', 'GK', 2024, 2031, 73),
  p('fcon_sur_2', 'Stefano Denswil', 'suriname', 'DF', 2023, 2029, 73),
  p('fcon_sur_3', 'Myenty Abena', 'suriname', 'DF', 2021, 2030, 72),
  p('fcon_sur_4', 'Shaquille Pinas', 'suriname', 'DF', 2021, 2031, 71),
  p('fcon_sur_5', 'Dhoraso Moreo Klas', 'suriname', 'MF', 2023, 2034, 69),
  p('fcon_sur_6', 'Immanuel Pherai', 'suriname', 'MF', 2024, 2034, 72),
  p('fcon_sur_7', 'Kenneth Paal', 'suriname', 'DF', 2022, 2031, 73),
  p('fcon_sur_8', 'Gleofilo Vlijter', 'suriname', 'FW', 2015, 2030, 70),

  // === NICARAGUA (existing: M. Rodríguez, J. Barrera, J. Moreno) ===
  p('fcon_nca_1', 'Alyer López', 'nicaragua', 'GK', 2022, 2032, 65),
  p('fcon_nca_2', 'Marvin Fletes', 'nicaragua', 'DF', 2020, 2030, 66),
  p('fcon_nca_3', 'Cristian Reyes', 'nicaragua', 'DF', 2021, 2030, 66),
  p('fcon_nca_4', 'Josué Quijano', 'nicaragua', 'DF', 2011, 2027, 66),
  p('fcon_nca_5', 'Óscar Acevedo', 'nicaragua', 'DF', 2021, 2031, 66),
  p('fcon_nca_6', 'Jason Coronel', 'nicaragua', 'MF', 2020, 2031, 66),
  p('fcon_nca_7', 'Matías Moldskred', 'nicaragua', 'MF', 2021, 2032, 67),
  p('fcon_nca_8', 'Ariagner Smith', 'nicaragua', 'FW', 2017, 2030, 67),
  p('fcon_nca_9', 'Byron Bonilla', 'nicaragua', 'FW', 2016, 2028, 66),

  // === DOMINICAN REPUBLIC (existing: Xavier Valdez, Junior Firpo, Mariano Díaz) ===
  p('fcon_dom_1', 'Miguel Lloyd', 'dominican_rep', 'GK', 2004, 2026, 65),
  p('fcon_dom_2', 'Luiyi de Lucas', 'dominican_rep', 'DF', 2018, 2029, 67),
  p('fcon_dom_3', 'César García', 'dominican_rep', 'DF', 2010, 2027, 66),
  p('fcon_dom_4', 'João Urbáez', 'dominican_rep', 'DF', 2022, 2034, 67),
  p('fcon_dom_5', 'Heinz Mörschel', 'dominican_rep', 'MF', 2023, 2031, 70),
  p('fcon_dom_6', 'Jean Carlos López', 'dominican_rep', 'MF', 2013, 2029, 67),
  p('fcon_dom_7', 'Edison Azcona', 'dominican_rep', 'MF', 2021, 2035, 67),
  p('fcon_dom_8', 'Dorny Romero', 'dominican_rep', 'FW', 2019, 2031, 69),
  p('fcon_dom_9', 'Peter González', 'dominican_rep', 'FW', 2024, 2035, 70),

  // === GUYANA (existing: Quillan Roberts, Trayvon Bobb, Deon Moore) ===
  p('fcon_guy_1', 'Akel Clarke', 'guyana', 'GK', 2015, 2027, 63),
  p('fcon_guy_2', 'Jalen Jones', 'guyana', 'DF', 2022, 2032, 65),
  p('fcon_guy_3', 'Terence Vancooten', 'guyana', 'DF', 2017, 2030, 66),
  p('fcon_guy_4', 'Liam Gordon', 'guyana', 'DF', 2019, 2032, 66),
  p('fcon_guy_5', 'Elliot Bonds', 'guyana', 'MF', 2018, 2032, 66),
  p('fcon_guy_6', 'Nathan Moriah-Welsh', 'guyana', 'MF', 2021, 2034, 67),
  p('fcon_guy_7', 'Stephen Duke-McKenna', 'guyana', 'MF', 2018, 2033, 66),
  p('fcon_guy_8', 'Omari Glasgow', 'guyana', 'FW', 2021, 2036, 68),
  p('fcon_guy_9', 'Isaiah Jones', 'guyana', 'FW', 2024, 2033, 71),

  // === ST. KITTS & NEVIS (existing: Archibald, Sawyers, Panayiotou) ===
  p('fcon_skn_1', 'Zaykeese Smith', 'st_kitts', 'GK', 2023, 2034, 62),
  p('fcon_skn_2', 'Andre Burley', 'st_kitts', 'DF', 2021, 2032, 64),
  p('fcon_skn_3', 'Lois Maynard', 'st_kitts', 'DF', 2015, 2027, 64),
  p('fcon_skn_4', 'Jameel Ible', 'st_kitts', 'DF', 2015, 2027, 63),
  p('fcon_skn_5', 'Malian Roberts', 'st_kitts', 'DF', 2022, 2034, 62),
  p('fcon_skn_6', 'Tyquan Terrell', 'st_kitts', 'MF', 2019, 2032, 64),
  p('fcon_skn_7', 'Omari Sterling-James', 'st_kitts', 'FW', 2017, 2029, 65),
  p('fcon_skn_8', 'Tiquanny Williams', 'st_kitts', 'FW', 2021, 2034, 64),
  p('fcon_skn_9', 'Rowan Liburd', 'st_kitts', 'FW', 2019, 2028, 63),

  // === ANTIGUA & BARBUDA (existing: Nick Townsend, Josh Parker) ===
  p('fcon_atg_1', 'Shahoi Morgan', 'antigua_barbuda', 'GK', 2023, 2033, 61),
  p('fcon_atg_2', 'Zaine Francis-Angol', 'antigua_barbuda', 'DF', 2012, 2027, 63),
  p('fcon_atg_3', 'Kieron Richards', 'antigua_barbuda', 'DF', 2019, 2031, 62),
  p('fcon_atg_4', 'Mahlon Romeo', 'antigua_barbuda', 'DF', 2015, 2028, 67),
  p('fcon_atg_5', 'Kendukar Challenger', 'antigua_barbuda', 'DF', 2019, 2031, 61),
  p('fcon_atg_6', 'Quinton Griffith', 'antigua_barbuda', 'MF', 2009, 2027, 63),
  p('fcon_atg_7', 'TJ Bramble', 'antigua_barbuda', 'MF', 2018, 2033, 63),
  p('fcon_atg_8', 'D\'Andre Bishop', 'antigua_barbuda', 'MF', 2019, 2034, 63),
  p('fcon_atg_9', 'Javorn Stevens', 'antigua_barbuda', 'FW', 2015, 2029, 63),

  // === PUERTO RICO (existing: Joel Serrano, Riccardo Rivera, Leandro Antonetti) ===
  p('fcon_pur_1', 'Sebastián Cutler', 'puerto_rico', 'GK', 2023, 2036, 63),
  p('fcon_pur_2', 'Nicolás Cardona', 'puerto_rico', 'DF', 2021, 2032, 64),
  p('fcon_pur_3', 'Sidney Paris', 'puerto_rico', 'DF', 2022, 2034, 63),
  p('fcon_pur_4', 'Rodolfo Sulia', 'puerto_rico', 'DF', 2019, 2032, 63),
  p('fcon_pur_5', 'Gerald Díaz', 'puerto_rico', 'MF', 2017, 2031, 64),
  p('fcon_pur_6', 'Juan O\'Neill', 'puerto_rico', 'MF', 2018, 2030, 64),
  p('fcon_pur_7', 'Isaac Angking', 'puerto_rico', 'MF', 2021, 2032, 64),
  p('fcon_pur_8', 'Jeremy de León', 'puerto_rico', 'FW', 2024, 2036, 66),
  p('fcon_pur_9', 'Darren Ríos', 'puerto_rico', 'FW', 2021, 2031, 64),

  // === CUBA (existing: Raiko Arozarena, Luis Paradela, Onel Hernández) ===
  p('fcon_cub_1', 'Ismel Morgado', 'cuba', 'GK', 2023, 2034, 64),
  p('fcon_cub_2', 'Yosel Piedra', 'cuba', 'DF', 2015, 2027, 65),
  p('fcon_cub_3', 'Modesto Méndez', 'cuba', 'DF', 2021, 2031, 65),
  p('fcon_cub_4', 'Cavafe', 'cuba', 'DF', 2021, 2031, 66),
  p('fcon_cub_5', 'Jorge Corrales', 'cuba', 'DF', 2011, 2027, 65),
  p('fcon_cub_6', 'Karel Espino', 'cuba', 'MF', 2019, 2033, 66),
  p('fcon_cub_7', 'Yunior Pérez', 'cuba', 'MF', 2021, 2033, 65),
  p('fcon_cub_8', 'Daniel Díaz', 'cuba', 'FW', 2023, 2034, 65),
  p('fcon_cub_9', 'Maykel Reyes', 'cuba', 'FW', 2012, 2027, 66),

  // === BERMUDA (existing: Dale Eve, Nahki Wells, Dante Leverock) ===
  p('fcon_ber_1', 'Detre Bell', 'bermuda', 'GK', 2021, 2031, 61),
  p('fcon_ber_2', 'Harry Twite', 'bermuda', 'DF', 2023, 2035, 62),
  p('fcon_ber_3', 'Luke Robinson', 'bermuda', 'DF', 2021, 2033, 62),
  p('fcon_ber_4', 'Reese Jones Jr.', 'bermuda', 'DF', 2023, 2034, 61),
  p('fcon_ber_5', 'Reggie Lambe', 'bermuda', 'MF', 2007, 2026, 63),
  p('fcon_ber_6', 'Zeiko Lewis', 'bermuda', 'MF', 2011, 2028, 63),
  p('fcon_ber_7', 'Roger Lee', 'bermuda', 'MF', 2008, 2027, 62),
  p('fcon_ber_8', 'Djair Parfitt', 'bermuda', 'FW', 2022, 2031, 64),
  p('fcon_ber_9', 'Kane Crichlow', 'bermuda', 'FW', 2021, 2033, 64),

  // === ST. LUCIA (existing: Barclett, Elva, Frederick) ===
  p('fcon_lca_1', 'Anton Richard', 'st_lucia', 'GK', 2023, 2034, 60),
  p('fcon_lca_2', 'Melvin Doxilly', 'st_lucia', 'DF', 2017, 2030, 62),
  p('fcon_lca_3', 'Terell Thomas', 'st_lucia', 'DF', 2022, 2031, 66),
  p('fcon_lca_4', 'Alvinus Myers', 'st_lucia', 'DF', 2017, 2030, 61),
  p('fcon_lca_5', 'Ridel Stanislas', 'st_lucia', 'MF', 2019, 2031, 62),
  p('fcon_lca_6', 'Lester Joseph', 'st_lucia', 'MF', 2014, 2028, 62),
  p('fcon_lca_7', 'Gregson President', 'st_lucia', 'MF', 2017, 2029, 61),
  p('fcon_lca_8', 'Jevick MacFarlane', 'st_lucia', 'FW', 2018, 2029, 63),

  // === GRENADA (existing: Belfon, Baptiste, Charles-Cook) ===
  p('fcon_grn_1', 'Trishawn Thomas', 'grenada', 'GK', 2022, 2033, 61),
  p('fcon_grn_2', 'Aaron Pierre', 'grenada', 'DF', 2015, 2027, 64),
  p('fcon_grn_3', 'Kayden Harrack', 'grenada', 'DF', 2022, 2036, 63),
  p('fcon_grn_4', 'Kimron Marshall', 'grenada', 'DF', 2017, 2029, 62),
  p('fcon_grn_5', 'Kwazim Theodore', 'grenada', 'MF', 2017, 2029, 62),
  p('fcon_grn_6', 'Jacob Berkeley-Agyepong', 'grenada', 'MF', 2021, 2030, 64),
  p('fcon_grn_7', 'Darius Johnson', 'grenada', 'FW', 2023, 2033, 64),
  p('fcon_grn_8', 'Myles Hippolyte', 'grenada', 'MF', 2023, 2031, 65),

  // === ST. VINCENT & THE GRENADINES (existing: Chance, Stewart, Anderson) ===
  p('fcon_vin_1', 'Garwin Davis', 'st_vincent', 'GK', 2021, 2032, 60),
  p('fcon_vin_2', 'Jamol Yorke', 'st_vincent', 'DF', 2018, 2030, 61),
  p('fcon_vin_3', 'Nigel Charles', 'st_vincent', 'DF', 2021, 2032, 61),
  p('fcon_vin_4', 'Tristan Marshall', 'st_vincent', 'DF', 2019, 2031, 61),
  p('fcon_vin_5', 'Diel Spring', 'st_vincent', 'MF', 2019, 2032, 62),
  p('fcon_vin_6', 'Kennijah Joseph', 'st_vincent', 'MF', 2023, 2034, 61),
  p('fcon_vin_7', 'Azinho Solomon', 'st_vincent', 'MF', 2015, 2028, 62),
  p('fcon_vin_8', 'Steven Pierre', 'st_vincent', 'FW', 2023, 2034, 62),

  // === BELIZE (existing: Charles Tillett, Krisean Lopez) ===
  p('fcon_blz_1', 'Woodrow West', 'belize', 'GK', 2008, 2027, 61),
  p('fcon_blz_2', 'Evral Trapp', 'belize', 'DF', 2010, 2027, 61),
  p('fcon_blz_3', 'Eugene Martínez', 'belize', 'DF', 2022, 2032, 62),
  p('fcon_blz_4', 'Donell Arzu', 'belize', 'DF', 2021, 2031, 60),
  p('fcon_blz_5', 'Jordy Polanco', 'belize', 'MF', 2015, 2029, 61),
  p('fcon_blz_6', 'Darrel Myvett', 'belize', 'MF', 2019, 2030, 61),
  p('fcon_blz_7', 'Nana Mensah', 'belize', 'MF', 2016, 2028, 61),
  p('fcon_blz_8', 'Horace Avila', 'belize', 'FW', 2019, 2031, 62),
  p('fcon_blz_9', 'Carlos Bernárdez', 'belize', 'FW', 2019, 2030, 62),

  // === MONTSERRAT (existing: Brooks-Meade, Lyle Taylor, Brandon Comley) ===
  p('fcon_msr_1', 'Trent Carter-Rogers', 'montserrat', 'GK', 2024, 2035, 60),
  p('fcon_msr_2', 'Craig Braham-Barrett', 'montserrat', 'DF', 2018, 2027, 62),
  p('fcon_msr_3', 'Donervon Daniels', 'montserrat', 'DF', 2022, 2029, 65),
  p('fcon_msr_4', 'Nico Gordon', 'montserrat', 'DF', 2023, 2034, 64),
  p('fcon_msr_5', 'Alex Dyer', 'montserrat', 'MF', 2011, 2026, 62),
  p('fcon_msr_6', 'Kaleem Simon', 'montserrat', 'MF', 2019, 2030, 62),
  p('fcon_msr_7', 'Josiah Dyer', 'montserrat', 'FW', 2023, 2035, 63),
  p('fcon_msr_8', 'Ashley Boatswain', 'montserrat', 'FW', 2024, 2036, 62),

  // === BARBADOS (existing: Liam Brathwaite, Hallam Hope, Thierry Gale) ===
  p('fcon_brb_1', 'Kishmar Primus', 'barbados', 'GK', 2018, 2029, 61),
  p('fcon_brb_2', 'Andre Applewhaite', 'barbados', 'DF', 2021, 2034, 61),
  p('fcon_brb_3', 'Mario Williams', 'barbados', 'DF', 2014, 2028, 61),
  p('fcon_brb_4', 'Ricardio Morris', 'barbados', 'DF', 2012, 2027, 61),
  p('fcon_brb_5', 'Hadan Holligan', 'barbados', 'MF', 2015, 2028, 62),
  p('fcon_brb_6', 'Ackeel Applewhaite', 'barbados', 'MF', 2017, 2030, 62),
  p('fcon_brb_7', 'Niall Reid-Stephen', 'barbados', 'FW', 2018, 2033, 63),
  p('fcon_brb_8', 'Omani Leacock', 'barbados', 'FW', 2018, 2030, 62),

  // === DOMINICA (existing: Glenson Prince, Julian Wade, Travist Joseph) ===
  p('fcon_dma_1', 'Jerome Burkard', 'dominica', 'GK', 2023, 2034, 59),
  p('fcon_dma_2', 'Eustace Marshall', 'dominica', 'DF', 2018, 2030, 60),
  p('fcon_dma_3', 'Erskim Williams', 'dominica', 'DF', 2015, 2029, 60),
  p('fcon_dma_4', 'Marcus Bredas', 'dominica', 'DF', 2023, 2035, 59),
  p('fcon_dma_5', 'Briel Thomas', 'dominica', 'MF', 2013, 2028, 61),
  p('fcon_dma_6', 'Chad Bertrand', 'dominica', 'MF', 2010, 2027, 61),
  p('fcon_dma_7', 'Audel Laville', 'dominica', 'FW', 2019, 2033, 62),
  p('fcon_dma_8', 'Troy Jules', 'dominica', 'FW', 2023, 2033, 61),

  // === ARUBA (existing: Lentink, Groothusen, Ostiana) ===
  p('fcon_aru_1', 'Jahmani Eisden', 'aruba', 'GK', 2024, 2036, 59),
  p('fcon_aru_2', 'Nickenson Paul', 'aruba', 'DF', 2014, 2028, 60),
  p('fcon_aru_3', 'Darryl Bäly', 'aruba', 'DF', 2021, 2031, 61),
  p('fcon_aru_4', 'Diederick Luydens', 'aruba', 'DF', 2022, 2033, 61),
  p('fcon_aru_5', 'Dimaggio Senchi', 'aruba', 'MF', 2023, 2033, 60),
  p('fcon_aru_6', 'Walter Bennett', 'aruba', 'MF', 2018, 2029, 61),
  p('fcon_aru_7', 'Isaiah Mohamed', 'aruba', 'MF', 2023, 2035, 60),
  p('fcon_aru_8', 'Joshua John', 'aruba', 'FW', 2018, 2027, 63),

  // === CAYMAN ISLANDS (existing: Lambert, Ebanks, Duval) ===
  p('fcon_cay_1', 'Deshawn Whittaker', 'cayman_islands', 'GK', 2024, 2035, 57),
  p('fcon_cay_2', 'Jabari Campbell', 'cayman_islands', 'DF', 2019, 2032, 58),
  p('fcon_cay_3', 'Joshewa Frederick', 'cayman_islands', 'DF', 2015, 2028, 59),
  p('fcon_cay_4', 'Wesley Robinson', 'cayman_islands', 'DF', 2015, 2028, 58),
  p('fcon_cay_5', 'Dimetri Douglas', 'cayman_islands', 'MF', 2024, 2035, 59),
  p('fcon_cay_6', 'Zachary Scott', 'cayman_islands', 'MF', 2021, 2032, 59),
  p('fcon_cay_7', 'Jonah Ebanks', 'cayman_islands', 'MF', 2018, 2029, 59),
  p('fcon_cay_8', 'Elijah Seymour', 'cayman_islands', 'FW', 2022, 2033, 60),

  // === BAHAMAS (existing: Ian Lowe, Lesly St. Fleur) ===
  p('fcon_bah_1', 'Vance Wheaton', 'bahamas', 'GK', 2022, 2035, 57),
  p('fcon_bah_2', 'Michael Massey', 'bahamas', 'GK', 2022, 2033, 56),
  p('fcon_bah_3', 'Evelt Julmis', 'bahamas', 'DF', 2018, 2029, 58),
  p('fcon_bah_4', 'Jonathan Miller', 'bahamas', 'DF', 2018, 2031, 58),
  p('fcon_bah_5', 'William Bayles', 'bahamas', 'DF', 2022, 2035, 57),
  p('fcon_bah_6', 'Christopher Rahming', 'bahamas', 'MF', 2021, 2033, 58),
  p('fcon_bah_7', 'Brandon Adderley', 'bahamas', 'FW', 2021, 2034, 59),
  p('fcon_bah_8', 'Wood Julmis', 'bahamas', 'FW', 2021, 2033, 59),

  // === TURKS & CAICOS ISLANDS (existing: Turbyfield, Forbes, Paul) ===
  p('fcon_tca_1', 'Peterson Saint-Louis', 'turks_caicos', 'GK', 2023, 2035, 55),
  p('fcon_tca_2', 'Ledson Jerome', 'turks_caicos', 'DF', 2018, 2030, 57),
  p('fcon_tca_3', 'Kristen Howell', 'turks_caicos', 'DF', 2021, 2033, 56),
  p('fcon_tca_4', 'Mackenson Cadet', 'turks_caicos', 'MF', 2018, 2031, 57),
  p('fcon_tca_5', 'Jeff Beljour', 'turks_caicos', 'MF', 2018, 2030, 57),
  p('fcon_tca_6', 'Emmanuel Martin', 'turks_caicos', 'FW', 2023, 2036, 57),

  // === BRITISH VIRGIN ISLANDS (existing: Beckles, Chalwell, Forbes) ===
  p('fcon_vgb_1', 'Mekhi Walters', 'british_virgin', 'GK', 2024, 2036, 55),
  p('fcon_vgb_2', 'Ikyjah Williams', 'british_virgin', 'DF', 2021, 2033, 56),
  p('fcon_vgb_3', 'Kristian Javier', 'british_virgin', 'DF', 2016, 2028, 57),
  p('fcon_vgb_4', 'Miguel Marshall', 'british_virgin', 'DF', 2019, 2032, 57),
  p('fcon_vgb_5', 'Justin Smith', 'british_virgin', 'MF', 2021, 2034, 57),
  p('fcon_vgb_6', 'T\'Sharne Gallimore', 'british_virgin', 'MF', 2018, 2031, 57),
  p('fcon_vgb_7', 'Azarni Callwood', 'british_virgin', 'FW', 2023, 2037, 57),

  // === US VIRGIN ISLANDS (existing: Lionel Brown, J.C. Mack, Rakeem Joseph) ===
  p('fcon_vir_1', 'Dylan Ramos', 'us_virgin', 'GK', 2023, 2035, 55),
  p('fcon_vir_2', 'Karson Kendall', 'us_virgin', 'DF', 2021, 2033, 56),
  p('fcon_vir_3', 'Quinn Farrell', 'us_virgin', 'DF', 2021, 2034, 57),
  p('fcon_vir_4', 'Carmelo Rodriguez', 'us_virgin', 'MF', 2023, 2035, 56),
  p('fcon_vir_5', 'Orion McGregory', 'us_virgin', 'MF', 2023, 2035, 56),
  p('fcon_vir_6', 'Naqwan Henry', 'us_virgin', 'FW', 2022, 2035, 57),

  // === ANGUILLA (existing: Danniell Bailey, Kapil Beke, Lamar Carpenter) ===
  p('fcon_aia_1', 'Jelanie Lawrence', 'anguilla', 'GK', 2021, 2033, 54),
  p('fcon_aia_2', 'Germain Hughes', 'anguilla', 'DF', 2012, 2027, 55),
  p('fcon_aia_3', 'Luke Paris', 'anguilla', 'DF', 2019, 2031, 57),
  p('fcon_aia_4', 'Alexander Fleming', 'anguilla', 'MF', 2022, 2034, 55),
  p('fcon_aia_5', 'Kian Duncan', 'anguilla', 'MF', 2021, 2034, 56),
  p('fcon_aia_6', 'Kyle Lake-Bryan', 'anguilla', 'FW', 2021, 2031, 56),
];
