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

// Real capped international players across all 53 thin CAF nations active in 2026
export const FILL_CAF_PLAYERS: HistoricalPlayer[] = [
  // === MOROCCO (existing: Hakimi, Bounou, Brahim Díaz, Mazraoui, Aguerd, Amrabat, Ounahi, Ziyech, En-Nesyri, Abde) ===
  p('fcaf_mar_1', 'Munir El Kajoui', 'morocco', 'GK', 2015, 2027, 77),
  p('fcaf_mar_2', 'Chadi Riad', 'morocco', 'DF', 2024, 2036, 79),
  p('fcaf_mar_3', 'Bilal El Khannouss', 'morocco', 'MF', 2022, 2036, 81),
  p('fcaf_mar_4', 'Soufiane Rahimi', 'morocco', 'FW', 2021, 2030, 80),

  // === NIGERIA (existing: Osimhen, Lookman, Ndidi, Nwabali, Bassey, Aina, Troost-Ekong, Iwobi, Simon, Boniface) ===
  p('fcaf_nga_1', 'Maduka Okoye', 'nigeria', 'GK', 2019, 2032, 77),
  p('fcaf_nga_2', 'Bright Osayi-Samuel', 'nigeria', 'DF', 2022, 2031, 78),
  p('fcaf_nga_3', 'Frank Onyeka', 'nigeria', 'MF', 2020, 2031, 78),
  p('fcaf_nga_4', 'Samuel Chukwueze', 'nigeria', 'FW', 2018, 2031, 80),

  // === EGYPT (existing: Salah, Marmoush, El Shenawy, Abdelmonem, Hamdy, Attia, Ashour, Trézéguet, Mostafa Mohamed) ===
  p('fcaf_egy_1', 'Mostafa Shobeir', 'egypt', 'GK', 2024, 2035, 75),
  p('fcaf_egy_2', 'Ramy Rabia', 'egypt', 'DF', 2012, 2027, 76),
  p('fcaf_egy_3', 'Mohamed Hany', 'egypt', 'DF', 2019, 2029, 76),
  p('fcaf_egy_4', 'Zizo', 'egypt', 'MF', 2019, 2029, 79),

  // === IVORY COAST (existing: Kessié, Adingra, Haller, Ndicka, Y. Fofana, Kossounou, Singo, S. Fofana, Sangaré, Amad Diallo) ===
  p('fcaf_civ_1', 'Badra Ali Sangaré', 'ivory_coast', 'GK', 2009, 2026, 74),
  p('fcaf_civ_2', 'Ghislain Konan', 'ivory_coast', 'DF', 2017, 2029, 77),
  p('fcaf_civ_3', 'Oumar Diakité', 'ivory_coast', 'FW', 2023, 2035, 78),
  p('fcaf_civ_4', 'Jean-Philippe Krasso', 'ivory_coast', 'FW', 2022, 2030, 77),

  // === ALGERIA (existing: Mahrez, Amoura, Aït-Nouri, Mandrea, Bensebaïni, Mandi, Bennacer, Aouar, Gouiri) ===
  p('fcaf_alg_1', 'Alexis Guendouz', 'algeria', 'GK', 2023, 2031, 74),
  p('fcaf_alg_2', 'Youcef Atal', 'algeria', 'DF', 2017, 2029, 77),
  p('fcaf_alg_3', 'Mohamed Tougai', 'algeria', 'DF', 2022, 2032, 76),
  p('fcaf_alg_4', 'Baghdad Bounedjah', 'algeria', 'FW', 2014, 2027, 77),

  // === CAMEROON (existing: Onana, Mbeumo, Baleba, Zambo Anguissa, Tolo, Castelletto, Wooh, Hongla, Aboubakar, Magri) ===
  p('fcaf_cmr_1', 'Fabrice Ondoa', 'cameroon', 'GK', 2014, 2028, 75),
  p('fcaf_cmr_2', 'Jackson Tchatchoua', 'cameroon', 'DF', 2024, 2034, 77),
  p('fcaf_cmr_3', 'Olivier Ntcham', 'cameroon', 'MF', 2022, 2029, 76),
  p('fcaf_cmr_4', 'Georges-Kévin Nkoudou', 'cameroon', 'FW', 2022, 2029, 77),

  // === TUNISIA (existing: Skhiri, Talbi, Msakni) ===
  p('fcaf_tun_1', 'Aymen Dahmen', 'tunisia', 'GK', 2021, 2031, 74),
  p('fcaf_tun_2', 'Bechir Ben Said', 'tunisia', 'GK', 2021, 2029, 73),
  p('fcaf_tun_3', 'Dylan Bronn', 'tunisia', 'DF', 2017, 2029, 75),
  p('fcaf_tun_4', 'Yassine Meriah', 'tunisia', 'DF', 2015, 2027, 75),
  p('fcaf_tun_5', 'Ali Abdi', 'tunisia', 'DF', 2021, 2029, 76),
  p('fcaf_tun_6', 'Wajdi Kechrida', 'tunisia', 'DF', 2019, 2029, 74),
  p('fcaf_tun_7', 'Aïssa Laïdouni', 'tunisia', 'MF', 2021, 2030, 77),
  p('fcaf_tun_8', 'Hannibal Mejbri', 'tunisia', 'MF', 2021, 2035, 76),
  p('fcaf_tun_9', 'Elias Achouri', 'tunisia', 'FW', 2022, 2032, 77),

  // === GHANA (existing: Kudus, Partey, Semenyo, Salisu) ===
  p('fcaf_gha_1', 'Lawrence Ati-Zigi', 'ghana', 'GK', 2017, 2029, 75),
  p('fcaf_gha_2', 'Jojo Wollacott', 'ghana', 'GK', 2021, 2029, 73),
  p('fcaf_gha_3', 'Alexander Djiku', 'ghana', 'DF', 2020, 2029, 78),
  p('fcaf_gha_4', 'Tariq Lamptey', 'ghana', 'DF', 2022, 2033, 77),
  p('fcaf_gha_5', 'Alidu Seidu', 'ghana', 'DF', 2022, 2033, 77),
  p('fcaf_gha_6', 'Gideon Mensah', 'ghana', 'DF', 2019, 2031, 76),
  p('fcaf_gha_7', 'Salis Abdul Samed', 'ghana', 'MF', 2022, 2033, 76),
  p('fcaf_gha_8', 'Iñaki Williams', 'ghana', 'FW', 2022, 2029, 80),
  p('fcaf_gha_9', 'Jordan Ayew', 'ghana', 'FW', 2010, 2026, 77),

  // === MALI (existing: Bissouma, Haidara, El Bilal Touré) ===
  p('fcaf_mli_1', 'Djigui Diarra', 'mali', 'GK', 2015, 2028, 74),
  p('fcaf_mli_2', 'Boubakar Kouyaté', 'mali', 'DF', 2017, 2030, 76),
  p('fcaf_mli_3', 'Sikou Niakaté', 'mali', 'DF', 2023, 2033, 76),
  p('fcaf_mli_4', 'Hamari Traoré', 'mali', 'DF', 2015, 2027, 77),
  p('fcaf_mli_5', 'Massadio Haïdara', 'mali', 'DF', 2018, 2027, 75),
  p('fcaf_mli_6', 'Mohamed Camara', 'mali', 'MF', 2019, 2033, 78),
  p('fcaf_mli_7', 'Diadie Samassékou', 'mali', 'MF', 2014, 2028, 76),
  p('fcaf_mli_8', 'Dorgeles Nene', 'mali', 'FW', 2022, 2035, 77),
  p('fcaf_mli_9', 'Kamory Doumbia', 'mali', 'MF', 2022, 2036, 77),

  // === SOUTH AFRICA (existing: Ronwen Williams, Percy Tau, Teboho Mokoena, Lyle Foster) ===
  p('fcaf_rsa_1', 'Veli Mothwa', 'south_africa', 'GK', 2021, 2028, 72),
  p('fcaf_rsa_2', 'Mothobi Mvala', 'south_africa', 'DF', 2017, 2028, 73),
  p('fcaf_rsa_3', 'Grant Kekana', 'south_africa', 'DF', 2022, 2028, 73),
  p('fcaf_rsa_4', 'Khuliso Mudau', 'south_africa', 'DF', 2022, 2030, 74),
  p('fcaf_rsa_5', 'Aubrey Modiba', 'south_africa', 'DF', 2016, 2028, 73),
  p('fcaf_rsa_6', 'Sphephelo Sithole', 'south_africa', 'MF', 2022, 2032, 73),
  p('fcaf_rsa_7', 'Themba Zwane', 'south_africa', 'MF', 2014, 2026, 74),
  p('fcaf_rsa_8', 'Oswin Appollis', 'south_africa', 'FW', 2023, 2034, 74),
  p('fcaf_rsa_9', 'Iqraam Rayners', 'south_africa', 'FW', 2023, 2030, 73),

  // === DR CONGO (existing: Yoane Wissa, Chancel Mbemba, Cédric Bakambu) ===
  p('fcaf_cod_1', 'Lionel Mpasi', 'dr_congo', 'GK', 2022, 2030, 74),
  p('fcaf_cod_2', 'Dimitry Bertaud', 'dr_congo', 'GK', 2023, 2031, 73),
  p('fcaf_cod_3', 'Henock Inonga', 'dr_congo', 'DF', 2021, 2029, 75),
  p('fcaf_cod_4', 'Arthur Masuaku', 'dr_congo', 'DF', 2018, 2028, 75),
  p('fcaf_cod_5', 'Gédéon Kalulu', 'dr_congo', 'DF', 2020, 2030, 75),
  p('fcaf_cod_6', 'Samuel Moutoussamy', 'dr_congo', 'MF', 2019, 2029, 75),
  p('fcaf_cod_7', 'Charles Pickel', 'dr_congo', 'MF', 2023, 2030, 76),
  p('fcaf_cod_8', 'Noah Sadiki', 'dr_congo', 'MF', 2024, 2036, 77),
  p('fcaf_cod_9', 'Théo Bongonda', 'dr_congo', 'FW', 2022, 2029, 76),

  // === BURKINA FASO (existing: Tapsoba, Ouattara, Hervé Koffi, Bertrand Traoré) ===
  p('fcaf_bfa_1', 'Kilian Nikiema', 'burkina_faso', 'GK', 2019, 2034, 72),
  p('fcaf_bfa_2', 'Issoufou Dayo', 'burkina_faso', 'DF', 2012, 2027, 73),
  p('fcaf_bfa_3', 'Issa Kaboré', 'burkina_faso', 'DF', 2019, 2034, 76),
  p('fcaf_bfa_4', 'Steeve Yago', 'burkina_faso', 'DF', 2013, 2027, 72),
  p('fcaf_bfa_5', 'Adamo Nagalo', 'burkina_faso', 'DF', 2022, 2035, 75),
  p('fcaf_bfa_6', 'Gustavo Sangaré', 'burkina_faso', 'MF', 2021, 2029, 73),
  p('fcaf_bfa_7', 'Blati Touré', 'burkina_faso', 'MF', 2017, 2028, 74),
  p('fcaf_bfa_8', 'Mohamed Konaté', 'burkina_faso', 'FW', 2020, 2030, 74),

  // === CAPE VERDE (existing: Logan Costa, Vozinha, Ryan Mendes, Jamiro Monteiro) ===
  p('fcaf_cpv_1', 'Bruno Varela', 'cape_verde', 'GK', 2023, 2030, 75),
  p('fcaf_cpv_2', 'Roberto Lopes', 'cape_verde', 'DF', 2019, 2028, 72),
  p('fcaf_cpv_3', 'Steven Moreira', 'cape_verde', 'DF', 2023, 2030, 74),
  p('fcaf_cpv_4', 'João Paulo', 'cape_verde', 'DF', 2021, 2032, 73),
  p('fcaf_cpv_5', 'Kevin Pina', 'cape_verde', 'MF', 2022, 2031, 74),
  p('fcaf_cpv_6', 'Deroy Duarte', 'cape_verde', 'MF', 2022, 2032, 74),
  p('fcaf_cpv_7', 'Jovane Cabral', 'cape_verde', 'FW', 2022, 2032, 75),
  p('fcaf_cpv_8', 'Garry Rodrigues', 'cape_verde', 'FW', 2013, 2027, 74),

  // === GUINEA (existing: Serhou Guirassy, Ibrahim Koné, Naby Keïta, Mouctar Diakhaby) ===
  p('fcaf_gui_1', 'Moussa Camara', 'guinea', 'GK', 2019, 2031, 71),
  p('fcaf_gui_2', 'Julian Jeanvier', 'guinea', 'DF', 2019, 2028, 73),
  p('fcaf_gui_3', 'Issiaga Sylla', 'guinea', 'DF', 2011, 2028, 74),
  p('fcaf_gui_4', 'Ibrahim Diakité', 'guinea', 'DF', 2022, 2035, 74),
  p('fcaf_gui_5', 'Amadou Diawara', 'guinea', 'MF', 2018, 2029, 74),
  p('fcaf_gui_6', 'Ilaix Moriba', 'guinea', 'MF', 2022, 2036, 76),
  p('fcaf_gui_7', 'Abdoulaye Touré', 'guinea', 'MF', 2023, 2029, 75),
  p('fcaf_gui_8', 'Mohamed Bayo', 'guinea', 'FW', 2021, 2031, 75),

  // === GABON (existing: Aubameyang, Ecuele Manga, Lemina, Bouanga) ===
  p('fcaf_gab_1', 'Loyce Mbaba', 'gabon', 'GK', 2023, 2032, 70),
  p('fcaf_gab_2', 'Aaron Appindangoyé', 'gabon', 'DF', 2012, 2027, 72),
  p('fcaf_gab_3', 'Anthony Oyono', 'gabon', 'DF', 2021, 2033, 73),
  p('fcaf_gab_4', 'Jacques Ekomié', 'gabon', 'DF', 2023, 2035, 72),
  p('fcaf_gab_5', 'Guélor Kanga', 'gabon', 'MF', 2012, 2027, 74),
  p('fcaf_gab_6', 'Didier Ndong', 'gabon', 'MF', 2012, 2028, 73),
  p('fcaf_gab_7', 'Shavy Babicka', 'gabon', 'FW', 2022, 2033, 74),
  p('fcaf_gab_8', 'Jim Allevinah', 'gabon', 'FW', 2019, 2029, 73),

  // === ZAMBIA (existing: Patson Daka, Kings Kangwa, Fashion Sakala) ===
  p('fcaf_zam_1', 'Lawrence Mulenga', 'zambia', 'GK', 2018, 2031, 70),
  p('fcaf_zam_2', 'Stoppila Sunzu', 'zambia', 'DF', 2008, 2026, 71),
  p('fcaf_zam_3', 'Frankie Musonda', 'zambia', 'DF', 2022, 2031, 72),
  p('fcaf_zam_4', 'Gift Mphande', 'zambia', 'DF', 2023, 2035, 71),
  p('fcaf_zam_5', 'Lubambo Musonda', 'zambia', 'DF', 2014, 2028, 72),
  p('fcaf_zam_6', 'Benson Sakala', 'zambia', 'MF', 2015, 2029, 71),
  p('fcaf_zam_7', 'Emmanuel Banda', 'zambia', 'MF', 2017, 2030, 72),
  p('fcaf_zam_8', 'Lameck Banda', 'zambia', 'FW', 2022, 2034, 75),

  // === ANGOLA (existing: Zito Luvumbo, Fredy, Gelson Dala) ===
  p('fcaf_ang_1', 'Neblú', 'angola', 'GK', 2012, 2027, 70),
  p('fcaf_ang_2', 'Jonathan Buatu', 'angola', 'DF', 2014, 2028, 72),
  p('fcaf_ang_3', 'David Carmo', 'angola', 'DF', 2024, 2033, 76),
  p('fcaf_ang_4', 'Clinton Mata', 'angola', 'DF', 2014, 2028, 76),
  p('fcaf_ang_5', 'Tó Carneiro', 'angola', 'DF', 2017, 2030, 72),
  p('fcaf_ang_6', 'Show', 'angola', 'MF', 2017, 2031, 73),
  p('fcaf_ang_7', 'Maestro', 'angola', 'MF', 2023, 2035, 73),
  p('fcaf_ang_8', 'Mabululu', 'angola', 'FW', 2013, 2027, 74),

  // === EQUATORIAL GUINEA (existing: Jesús Owono, Saúl Coco, Emilio Nsue, José Machín) ===
  p('fcaf_eqg_1', 'Aitor Embela', 'equatorial_guinea', 'GK', 2015, 2029, 69),
  p('fcaf_eqg_2', 'Esteban Obiang', 'equatorial_guinea', 'DF', 2017, 2030, 71),
  p('fcaf_eqg_3', 'Basilio Ndong', 'equatorial_guinea', 'DF', 2016, 2031, 71),
  p('fcaf_eqg_4', 'Carlos Akapo', 'equatorial_guinea', 'DF', 2013, 2028, 72),
  p('fcaf_eqg_5', 'Pedro Obiang', 'equatorial_guinea', 'MF', 2018, 2027, 74),
  p('fcaf_eqg_6', 'Pablo Ganet', 'equatorial_guinea', 'MF', 2015, 2028, 72),
  p('fcaf_eqg_7', 'Iban Salvador', 'equatorial_guinea', 'FW', 2015, 2028, 72),
  p('fcaf_eqg_8', 'Luis Nlavo', 'equatorial_guinea', 'FW', 2019, 2034, 71),

  // === UGANDA (existing: Khalid Aucho, Farouk Miya, Fahad Bayo) ===
  p('fcaf_uga_1', 'Isima Watenga', 'uganda', 'GK', 2015, 2029, 69),
  p('fcaf_uga_2', 'Bevis Mugabi', 'uganda', 'DF', 2018, 2029, 71),
  p('fcaf_uga_3', 'Elio Capradossi', 'uganda', 'DF', 2024, 2030, 72),
  p('fcaf_uga_4', 'Aziz Kayondo', 'uganda', 'DF', 2021, 2034, 70),
  p('fcaf_uga_5', 'Kenneth Semakula', 'uganda', 'DF', 2022, 2034, 70),
  p('fcaf_uga_6', 'Bobosi Byaruhanga', 'uganda', 'MF', 2021, 2034, 70),
  p('fcaf_uga_7', 'Travis Mutyaba', 'uganda', 'MF', 2022, 2037, 71),
  p('fcaf_uga_8', 'Rogers Mato', 'uganda', 'FW', 2022, 2035, 71),

  // === BENIN (existing: Marcel Dandjinou, Olivier Verdon, Steve Mounié) ===
  p('fcaf_ben_1', 'Saturnin Allagbé', 'benin', 'GK', 2011, 2027, 70),
  p('fcaf_ben_2', 'Mohamed Tijani', 'benin', 'DF', 2022, 2031, 70),
  p('fcaf_ben_3', 'Yohan Roche', 'benin', 'DF', 2020, 2030, 70),
  p('fcaf_ben_4', 'David Kiki', 'benin', 'DF', 2015, 2028, 69),
  p('fcaf_ben_5', 'Hassane Imourane', 'benin', 'MF', 2023, 2035, 70),
  p('fcaf_ben_6', 'Sessi D\'Almeida', 'benin', 'MF', 2014, 2028, 71),
  p('fcaf_ben_7', 'Junior Olaitan', 'benin', 'MF', 2021, 2034, 71),
  p('fcaf_ben_8', 'Jodel Dossou', 'benin', 'FW', 2013, 2027, 71),

  // === MOZAMBIQUE (existing: Mexer, Reinildo Mandava, Geny Catamo, Ernan Siluane) ===
  p('fcaf_moz_1', 'Ivane Urrubal', 'mozambique', 'GK', 2022, 2031, 68),
  p('fcaf_moz_2', 'Bruno Langa', 'mozambique', 'DF', 2016, 2030, 72),
  p('fcaf_moz_3', 'Domingos Macandza', 'mozambique', 'DF', 2022, 2032, 69),
  p('fcaf_moz_4', 'Guima', 'mozambique', 'MF', 2023, 2029, 71),
  p('fcaf_moz_5', 'Domingues', 'mozambique', 'MF', 2004, 2026, 70),
  p('fcaf_moz_6', 'Clésio Baúque', 'mozambique', 'FW', 2011, 2027, 70),
  p('fcaf_moz_7', 'Witi', 'mozambique', 'FW', 2015, 2029, 71),
  p('fcaf_moz_8', 'Stanley Ratifo', 'mozambique', 'FW', 2017, 2028, 70),

  // === KENYA (existing: Michael Olunga, Joseph Okumu, Eric Johanna Omondi) ===
  p('fcaf_ken_1', 'Bryne Omondi', 'kenya', 'GK', 2023, 2032, 68),
  p('fcaf_ken_2', 'Daniel Anyembe', 'kenya', 'DF', 2023, 2031, 70),
  p('fcaf_ken_3', 'Johnstone Omurwa', 'kenya', 'DF', 2019, 2030, 69),
  p('fcaf_ken_4', 'Erick Otieno', 'kenya', 'DF', 2016, 2029, 71),
  p('fcaf_ken_5', 'Richard Odada', 'kenya', 'MF', 2021, 2033, 70),
  p('fcaf_ken_6', 'Anthony Akumu', 'kenya', 'MF', 2011, 2027, 69),
  p('fcaf_ken_7', 'Timothy Ouma', 'kenya', 'MF', 2021, 2036, 71),
  p('fcaf_ken_8', 'John Avire', 'kenya', 'FW', 2019, 2030, 69),

  // === TOGO (existing: Djené Dakonam, Kévin Denkey) ===
  p('fcaf_tog_1', 'Malcolm Barcola', 'togo', 'GK', 2019, 2031, 69),
  p('fcaf_tog_2', 'Sadik Fofana', 'togo', 'DF', 2024, 2035, 71),
  p('fcaf_tog_3', 'Loïc Bessilé', 'togo', 'DF', 2020, 2032, 70),
  p('fcaf_tog_4', 'Kennedy Boateng', 'togo', 'DF', 2021, 2030, 71),
  p('fcaf_tog_5', 'Josué Homawoo', 'togo', 'DF', 2024, 2032, 72),
  p('fcaf_tog_7', 'Karim Dermane', 'togo', 'MF', 2022, 2035, 72),
  p('fcaf_tog_8', 'Ihlas Bebou', 'togo', 'FW', 2016, 2028, 74),
  p('fcaf_tog_9', 'Kodjo Fo-Doh Laba', 'togo', 'FW', 2016, 2028, 74),

  // === NAMIBIA (existing: Lloyd Kazapua, Deon Hotto, Peter Shalulile) ===
  p('fcaf_nam_1', 'Kamaijanda Ndisiro', 'namibia', 'GK', 2021, 2032, 67),
  p('fcaf_nam_2', 'Charles Hambira', 'namibia', 'DF', 2017, 2028, 68),
  p('fcaf_nam_3', 'Ivan Kamberipa', 'namibia', 'DF', 2019, 2029, 68),
  p('fcaf_nam_4', 'Riaan Hanamub', 'namibia', 'DF', 2018, 2028, 69),
  p('fcaf_nam_5', 'Aprocius Petrus', 'namibia', 'MF', 2018, 2031, 69),
  p('fcaf_nam_6', 'Ngero Katua', 'namibia', 'MF', 2023, 2034, 68),
  p('fcaf_nam_7', 'Prins Tjiueza', 'namibia', 'FW', 2021, 2034, 69),
  p('fcaf_nam_8', 'Bethuel Muzeu', 'namibia', 'FW', 2022, 2033, 69),

  // === MADAGASCAR (existing: Melvin Adrien, Thomas Fontaine, Rayan Raveloson, Loïc Lapoussin) ===
  p('fcaf_mad_1', 'Sonny Laiton', 'madagascar', 'GK', 2023, 2033, 69),
  p('fcaf_mad_2', 'Jean-Pierre Morgan', 'madagascar', 'DF', 2024, 2030, 71),
  p('fcaf_mad_3', 'Sandro Trémoulet', 'madagascar', 'DF', 2024, 2032, 71),
  p('fcaf_mad_4', 'Romain Métanire', 'madagascar', 'DF', 2018, 2026, 70),
  p('fcaf_mad_5', 'Clément Couturier', 'madagascar', 'MF', 2024, 2030, 71),
  p('fcaf_mad_6', 'Ibrahim Amada', 'madagascar', 'MF', 2008, 2026, 70),
  p('fcaf_mad_7', 'Warren Caddy', 'madagascar', 'FW', 2023, 2031, 71),
  p('fcaf_mad_8', 'Arnaud Randrianantenaina', 'madagascar', 'FW', 2019, 2031, 69),

  // === MAURITANIA (existing: Babacar Niasse, Lamine Ba, Aboubakary Koïta, Aboubakar Kamara) ===
  p('fcaf_mtn_1', 'Mamoudou Mbodj', 'mauritania', 'GK', 2022, 2031, 67),
  p('fcaf_mtn_2', 'Ibrahima Keita', 'mauritania', 'DF', 2022, 2033, 69),
  p('fcaf_mtn_3', 'Houboulang Mendes', 'mauritania', 'DF', 2023, 2031, 71),
  p('fcaf_mtn_4', 'Aly Abeid', 'mauritania', 'DF', 2015, 2029, 70),
  p('fcaf_mtn_5', 'Guessouma Fofana', 'mauritania', 'MF', 2021, 2028, 70),
  p('fcaf_mtn_6', 'Mouhsine Bodda', 'mauritania', 'MF', 2021, 2031, 69),
  p('fcaf_mtn_7', 'Omare Ngom', 'mauritania', 'MF', 2024, 2035, 70),
  p('fcaf_mtn_8', 'Pape Ibnou Ba', 'mauritania', 'FW', 2021, 2028, 70),

  // === TANZANIA (existing: Aishi Manula, Mbwana Samatta, Simon Msuva, Novatus Miroshi) ===
  p('fcaf_tan_1', 'Ally Salim', 'tanzania', 'GK', 2023, 2033, 67),
  p('fcaf_tan_2', 'Bakari Mwamnyeto', 'tanzania', 'DF', 2019, 2029, 69),
  p('fcaf_tan_3', 'Ibrahim Bacca', 'tanzania', 'DF', 2022, 2031, 69),
  p('fcaf_tan_4', 'Mohamed Husseini', 'tanzania', 'DF', 2015, 2029, 69),
  p('fcaf_tan_5', 'Himid Mao', 'tanzania', 'MF', 2013, 2027, 69),
  p('fcaf_tan_6', 'Feisal Salum', 'tanzania', 'MF', 2018, 2031, 71),
  p('fcaf_tan_7', 'Mudathir Yahya', 'tanzania', 'MF', 2015, 2029, 69),
  p('fcaf_tan_8', 'Clement Mzize', 'tanzania', 'FW', 2023, 2036, 70),

  // === CONGO (existing: Mafoumbi, Nzingoula, Ganvoula) ===
  p('fcaf_cgo_1', 'Pavelh Ndzila', 'congo', 'GK', 2014, 2027, 67),
  p('fcaf_cgo_2', 'Morgan Poaty', 'congo', 'DF', 2021, 2030, 71),
  p('fcaf_cgo_3', 'Bryan Passi', 'congo', 'DF', 2022, 2031, 70),
  p('fcaf_cgo_4', 'Ryan Bidounga', 'congo', 'DF', 2023, 2031, 70),
  p('fcaf_cgo_5', 'Antoine Makoumbou', 'congo', 'MF', 2021, 2031, 75),
  p('fcaf_cgo_6', 'Nolan Mbemba', 'congo', 'MF', 2021, 2029, 71),
  p('fcaf_cgo_7', 'Mavis Tchibota', 'congo', 'FW', 2017, 2029, 70),
  p('fcaf_cgo_8', 'Christopher Ibayi', 'congo', 'FW', 2024, 2030, 70),

  // === ZIMBABWE (existing: Marvelous Nakamba, Knowledge Musona, Tino Kadewere) ===
  p('fcaf_zim_1', 'Washington Arubi', 'zimbabwe', 'GK', 2005, 2026, 69),
  p('fcaf_zim_2', 'Gerald Takwara', 'zimbabwe', 'DF', 2017, 2028, 69),
  p('fcaf_zim_3', 'Teenage Hadebe', 'zimbabwe', 'DF', 2014, 2028, 72),
  p('fcaf_zim_4', 'Jordan Zemura', 'zimbabwe', 'DF', 2020, 2033, 75),
  p('fcaf_zim_5', 'Marshall Munetsi', 'zimbabwe', 'MF', 2018, 2029, 76),
  p('fcaf_zim_6', 'Andy Rinomhota', 'zimbabwe', 'MF', 2023, 2030, 73),
  p('fcaf_zim_7', 'Tawanda Chirewa', 'zimbabwe', 'MF', 2024, 2037, 72),
  p('fcaf_zim_8', 'Prince Dube', 'zimbabwe', 'FW', 2017, 2030, 71),

  // === LIBYA (existing: Nashnoush, Al-Musrati, Hamdou Elhouni) ===
  p('fcaf_lby_1', 'Murad Al-Wuheeshi', 'libya', 'GK', 2018, 2030, 67),
  p('fcaf_lby_2', 'Sanad Al-Warfali', 'libya', 'DF', 2015, 2027, 69),
  p('fcaf_lby_3', 'Ahmed Fakroun', 'libya', 'DF', 2022, 2032, 68),
  p('fcaf_lby_4', 'Subhi Al-Dawi', 'libya', 'DF', 2023, 2033, 68),
  p('fcaf_lby_5', 'Faisal Al-Badri', 'libya', 'MF', 2011, 2027, 69),
  p('fcaf_lby_6', 'Osama Al-Shremi', 'libya', 'MF', 2023, 2033, 68),
  p('fcaf_lby_7', 'Muaid Ellafi', 'libya', 'FW', 2015, 2028, 70),
  p('fcaf_lby_8', 'Ahmed Krawa\'a', 'libya', 'FW', 2014, 2027, 69),

  // === SUDAN (existing: Mohamed Mustafa, Abdelrahman Koko, Mohamed Abdelrahman) ===
  p('fcaf_sdn_1', 'Ali Abu Eshrein', 'sudan', 'GK', 2019, 2028, 67),
  p('fcaf_sdn_2', 'Mustafa Karshoum', 'sudan', 'DF', 2021, 2031, 68),
  p('fcaf_sdn_3', 'Bakhit Khamis', 'sudan', 'DF', 2018, 2029, 68),
  p('fcaf_sdn_4', 'Ramadan Agab', 'sudan', 'DF', 2010, 2027, 68),
  p('fcaf_sdn_5', 'Walieldin Khidir', 'sudan', 'MF', 2016, 2029, 69),
  p('fcaf_sdn_6', 'Abu Agla Abdalla', 'sudan', 'MF', 2015, 2028, 69),
  p('fcaf_sdn_8', 'Saif Terry', 'sudan', 'FW', 2017, 2029, 69),

  // === COMOROS (existing: Boina, M'Dahoma, M'Changama, El Fardou Ben) ===
  p('fcaf_com_1', 'Yannick Pandor', 'comoros', 'GK', 2022, 2034, 71),
  p('fcaf_com_2', 'Warméd Omari', 'comoros', 'DF', 2024, 2033, 74),
  p('fcaf_com_3', 'Said Bakari', 'comoros', 'DF', 2017, 2029, 71),
  p('fcaf_com_4', 'Ismaël Boura', 'comoros', 'DF', 2023, 2033, 72),
  p('fcaf_com_5', 'Zaydou Youssouf', 'comoros', 'MF', 2024, 2033, 75),
  p('fcaf_com_6', 'Yacine Bourhane', 'comoros', 'MF', 2020, 2031, 71),
  p('fcaf_com_7', 'Rafiki Saïd', 'comoros', 'FW', 2023, 2034, 73),
  p('fcaf_com_8', 'Myziane Maolida', 'comoros', 'FW', 2023, 2032, 74),

  // === GUINEA-BISSAU (existing: Jonas Mendes, Opa Sanganté, Moreto Cassamá, Mama Baldé) ===
  p('fcaf_gnb_1', 'Manuel Baldé', 'guinea_bissau', 'GK', 2024, 2034, 70),
  p('fcaf_gnb_2', 'Marcelo Djaló', 'guinea_bissau', 'DF', 2019, 2028, 71),
  p('fcaf_gnb_3', 'Soriano Mané', 'guinea_bissau', 'DF', 2017, 2029, 71),
  p('fcaf_gnb_4', 'Fali Candé', 'guinea_bissau', 'DF', 2021, 2031, 73),
  p('fcaf_gnb_5', 'Alfa Semedo', 'guinea_bissau', 'MF', 2021, 2031, 73),
  p('fcaf_gnb_6', 'Janio Bikel', 'guinea_bissau', 'MF', 2022, 2030, 72),
  p('fcaf_gnb_7', 'Zidane Banjaqui', 'guinea_bissau', 'MF', 2023, 2032, 71),
  p('fcaf_gnb_8', 'Franculino Djú', 'guinea_bissau', 'FW', 2023, 2037, 74),

  // === SIERRA LEONE (existing: Steven Caulker, Mohamed Kamara, Augustus Kargbo) ===
  p('fcaf_sle_1', 'Ibrahim Sesay', 'sierra_leone', 'GK', 2022, 2034, 67),
  p('fcaf_sle_2', 'Abdul Kabia', 'sierra_leone', 'DF', 2023, 2034, 67),
  p('fcaf_sle_3', 'Osman Kakay', 'sierra_leone', 'DF', 2018, 2030, 70),
  p('fcaf_sle_4', 'Emmanuel Samadia', 'sierra_leone', 'DF', 2021, 2033, 68),
  p('fcaf_sle_5', 'Alhassan Koroma', 'sierra_leone', 'MF', 2021, 2033, 69),
  p('fcaf_sle_6', 'Tyrese Fornah', 'sierra_leone', 'MF', 2023, 2033, 71),
  p('fcaf_sle_7', 'Mustapha Bundu', 'sierra_leone', 'FW', 2019, 2030, 72),
  p('fcaf_sle_8', 'Amadou Bakayoko', 'sierra_leone', 'FW', 2022, 2029, 70),

  // === GAMBIA (existing: Modou Jobe, Omar Colley, Musa Barrow, Yankuba Minteh) ===
  p('fcaf_gam_1', 'Baboucarr Gaye', 'gambia', 'GK', 2020, 2031, 70),
  p('fcaf_gam_2', 'James Gomez', 'gambia', 'DF', 2021, 2033, 72),
  p('fcaf_gam_3', 'Muhammed Sanneh', 'gambia', 'DF', 2021, 2032, 70),
  p('fcaf_gam_4', 'Ebou Adams', 'gambia', 'MF', 2017, 2029, 72),
  p('fcaf_gam_5', 'Hamza Barry', 'gambia', 'MF', 2012, 2027, 71),
  p('fcaf_gam_6', 'Mahmudu Bajo', 'gambia', 'MF', 2024, 2037, 72),
  p('fcaf_gam_7', 'Ablie Jallow', 'gambia', 'FW', 2015, 2030, 73),
  p('fcaf_gam_8', 'Ali Sowe', 'gambia', 'FW', 2011, 2027, 72),

  // === NIGER (existing: Daniel Sosah, Youssouf Oumarou) ===
  p('fcaf_nig_1', 'Mahamadou Tanja', 'niger', 'GK', 2022, 2032, 65),
  p('fcaf_nig_2', 'Najeeb Yakubu', 'niger', 'DF', 2022, 2033, 67),
  p('fcaf_nig_3', 'Oumar Sako', 'niger', 'DF', 2024, 2030, 69),
  p('fcaf_nig_4', 'Abdoulaye Katkoré', 'niger', 'DF', 2016, 2028, 66),
  p('fcaf_nig_5', 'Rahim Alhassane', 'niger', 'DF', 2022, 2034, 69),
  p('fcaf_nig_6', 'Ousseni Badamassi', 'niger', 'MF', 2021, 2031, 67),
  p('fcaf_nig_7', 'Ali Mohamed', 'niger', 'MF', 2013, 2028, 70),
  p('fcaf_nig_8', 'Boubacar Goumey', 'niger', 'MF', 2021, 2033, 67),
  p('fcaf_nig_9', 'Victorien Adebayor', 'niger', 'FW', 2015, 2029, 69),

  // === MALAWI (existing: Ernest Kakhobwe, John Banda, Gabadinho Mhango) ===
  p('fcaf_mwi_1', 'Brighton Munthali', 'malawi', 'GK', 2016, 2029, 65),
  p('fcaf_mwi_2', 'Denis Chembezi', 'malawi', 'DF', 2018, 2030, 66),
  p('fcaf_mwi_3', 'Nickson Mwase', 'malawi', 'DF', 2021, 2031, 65),
  p('fcaf_mwi_4', 'Stanley Sanudi', 'malawi', 'DF', 2015, 2028, 66),
  p('fcaf_mwi_5', 'Chimwemwe Idana', 'malawi', 'MF', 2019, 2031, 66),
  p('fcaf_mwi_6', 'Lloyd Aaron', 'malawi', 'MF', 2022, 2033, 66),
  p('fcaf_mwi_7', 'Lanjesi Nkhoma', 'malawi', 'FW', 2022, 2034, 67),
  p('fcaf_mwi_8', 'Chawanangwa Kaonga', 'malawi', 'FW', 2014, 2028, 66),

  // === RWANDA (existing: Fiacre Ntwari, Thierry Manzi, Djihad Bizimana, Innocent Nshuti) ===
  p('fcaf_rwa_1', 'Pierre Ishimwe', 'rwanda', 'GK', 2022, 2033, 65),
  p('fcaf_rwa_2', 'Ange Mutsinzi', 'rwanda', 'DF', 2019, 2030, 67),
  p('fcaf_rwa_3', 'Fitina Omborenga', 'rwanda', 'DF', 2013, 2028, 66),
  p('fcaf_rwa_4', 'Emmanuel Imanishimwe', 'rwanda', 'DF', 2016, 2029, 67),
  p('fcaf_rwa_5', 'Bonheur Mugisha', 'rwanda', 'MF', 2022, 2033, 67),
  p('fcaf_rwa_6', 'Jojea Kwizera', 'rwanda', 'MF', 2024, 2032, 68),
  p('fcaf_rwa_7', 'Gilbert Mugisha', 'rwanda', 'FW', 2021, 2031, 67),
  p('fcaf_rwa_8', 'Lague Byiringiro', 'rwanda', 'FW', 2021, 2032, 67),

  // === CENTRAL AFRICAN REPUBLIC (existing: Kondogbia, Mafouta, Amos Youga, Dominique Youfeigane) ===
  p('fcaf_cta_1', 'Alladoum Kolimba', 'central_african_rep', 'GK', 2022, 2032, 64),
  p('fcaf_cta_2', 'Flory Yangao', 'central_african_rep', 'DF', 2021, 2033, 66),
  p('fcaf_cta_3', 'Noah Ato-Zandanga', 'central_african_rep', 'DF', 2023, 2034, 66),
  p('fcaf_cta_4', 'Cédric Yambéré', 'central_african_rep', 'DF', 2017, 2027, 68),
  p('fcaf_cta_5', 'Brad Pirioua', 'central_african_rep', 'MF', 2022, 2033, 66),
  p('fcaf_cta_6', 'Isaac Ngoma', 'central_african_rep', 'MF', 2021, 2033, 67),
  p('fcaf_cta_7', 'Karl Namnganda', 'central_african_rep', 'FW', 2021, 2029, 67),
  p('fcaf_cta_8', 'Goduine Koyalipou', 'central_african_rep', 'FW', 2023, 2033, 72),

  // === BURUNDI (existing: Jonathan Nahimana, Youssouf Ndayishimiye, Saido Berahino) ===
  p('fcaf_bdi_1', 'Matteo Nkurunziza', 'burundi', 'GK', 2022, 2034, 65),
  p('fcaf_bdi_2', 'Frédéric Nsabiyumva', 'burundi', 'DF', 2013, 2028, 67),
  p('fcaf_bdi_3', 'Christophe Nduwarugira', 'burundi', 'DF', 2012, 2027, 67),
  p('fcaf_bdi_4', 'Marco Weymans', 'burundi', 'DF', 2020, 2031, 68),
  p('fcaf_bdi_5', 'Abedi Bigirimana', 'burundi', 'MF', 2021, 2033, 67),
  p('fcaf_bdi_6', 'Elie Mokono', 'burundi', 'MF', 2023, 2034, 66),
  p('fcaf_bdi_7', 'Bienvenido Kanakimana', 'burundi', 'FW', 2019, 2032, 68),
  p('fcaf_bdi_8', 'Bonfils-Caleb Bimenyimana', 'burundi', 'FW', 2017, 2029, 68),

  // === BOTSWANA (existing: Goitseone Phoko, Mosha Gaolaolwe, Kabelo Seakanyeng) ===
  p('fcaf_bot_1', 'Kabelo Dambe', 'botswana', 'GK', 2011, 2026, 65),
  p('fcaf_bot_2', 'Thatayaone Ditlhokwe', 'botswana', 'DF', 2018, 2031, 70),
  p('fcaf_bot_3', 'Alford Velaphi', 'botswana', 'DF', 2022, 2033, 66),
  p('fcaf_bot_4', 'Thabo Leinanyane', 'botswana', 'DF', 2022, 2032, 66),
  p('fcaf_bot_5', 'Gape Mohutsiwa', 'botswana', 'MF', 2019, 2029, 67),
  p('fcaf_bot_6', 'Lebogang Ditsele', 'botswana', 'MF', 2014, 2028, 66),
  p('fcaf_bot_7', 'Tumisang Orebonye', 'botswana', 'FW', 2017, 2029, 68),
  p('fcaf_bot_8', 'Omaatla Kebatho', 'botswana', 'FW', 2015, 2028, 67),

  // === ETHIOPIA (existing: Teklemariam Shanko, Gatoch Panom, Getaneh Kebede, Shimelis Bekele) ===
  p('fcaf_eth_1', 'Seid Habtamu', 'ethiopia', 'GK', 2022, 2032, 64),
  p('fcaf_eth_2', 'Aschalew Tamene', 'ethiopia', 'DF', 2015, 2027, 66),
  p('fcaf_eth_3', 'Yared Bayeh', 'ethiopia', 'DF', 2016, 2028, 66),
  p('fcaf_eth_4', 'Ramadan Yesuf', 'ethiopia', 'DF', 2020, 2032, 66),
  p('fcaf_eth_5', 'Canaan Markneh', 'ethiopia', 'MF', 2021, 2033, 66),
  p('fcaf_eth_6', 'Surafel Dagnachew', 'ethiopia', 'MF', 2019, 2030, 67),
  p('fcaf_eth_7', 'Abubeker Nassir', 'ethiopia', 'FW', 2021, 2033, 69),
  p('fcaf_eth_8', 'Chernet Gugsa', 'ethiopia', 'FW', 2021, 2033, 66),

  // === LIBERIA (existing: Oscar Dorley) ===
  p('fcaf_lbr_1', 'Tommy Songo', 'liberia', 'GK', 2016, 2028, 65),
  p('fcaf_lbr_2', 'Abdulai Koulibaly', 'liberia', 'GK', 2023, 2033, 64),
  p('fcaf_lbr_3', 'Sampson Dweh', 'liberia', 'DF', 2021, 2033, 68),
  p('fcaf_lbr_4', 'Prince Balde', 'liberia', 'DF', 2019, 2031, 67),
  p('fcaf_lbr_5', 'Mark Pabai', 'liberia', 'DF', 2021, 2032, 67),
  p('fcaf_lbr_6', 'Nohan Kenneh', 'liberia', 'MF', 2023, 2035, 69),
  p('fcaf_lbr_7', 'Mohammed Sangare', 'liberia', 'MF', 2019, 2031, 67),
  p('fcaf_lbr_8', 'Divine Teah', 'liberia', 'MF', 2022, 2038, 69),
  p('fcaf_lbr_9', 'William Jebor', 'liberia', 'FW', 2011, 2026, 68),
  p('fcaf_lbr_10', 'Mohammed Kamara', 'liberia', 'FW', 2023, 2031, 67),

  // === ESWATINI (existing: Ncamiso Dlamini, Felix Badenhorst, Sabelo Ndzinisa) ===
  p('fcaf_swz_1', 'Khanyakwezwe Shabalala', 'eswatini', 'GK', 2022, 2032, 62),
  p('fcaf_swz_2', 'Lindo Mkhonta', 'eswatini', 'DF', 2018, 2029, 63),
  p('fcaf_swz_3', 'Siboniso Ngwenya', 'eswatini', 'DF', 2021, 2031, 62),
  p('fcaf_swz_4', 'Kwakhe Thwala', 'eswatini', 'DF', 2022, 2033, 63),
  p('fcaf_swz_5', 'Mzwandile Mabelesa', 'eswatini', 'MF', 2019, 2030, 63),
  p('fcaf_swz_6', 'Justice Figuareido', 'eswatini', 'FW', 2019, 2031, 65),

  // === LESOTHO (existing: Sekhoane Moerane, Jane Thabantšo, Sera Motebang) ===
  p('fcaf_les_1', 'Ntsane Lichaba', 'lesotho', 'GK', 2022, 2032, 62),
  p('fcaf_les_2', 'Basia Makepe', 'lesotho', 'DF', 2012, 2027, 63),
  p('fcaf_les_3', 'Motlomelo Mkhwanazi', 'lesotho', 'DF', 2018, 2030, 63),
  p('fcaf_les_4', 'Rethabile Rasethuntsa', 'lesotho', 'DF', 2021, 2032, 63),
  p('fcaf_les_5', 'Tshwarelo Bereng', 'lesotho', 'MF', 2014, 2028, 63),
  p('fcaf_les_6', 'Neo Mokhachane', 'lesotho', 'FW', 2022, 2033, 63),

  // === SOUTH SUDAN (existing: Majak Mawith, Peter Maker, Valentino Yuel) ===
  p('fcaf_ssd_1', 'Goodwill Yoosuk', 'south_sudan', 'GK', 2023, 2034, 60),
  p('fcaf_ssd_2', 'Rashid Toha', 'south_sudan', 'DF', 2022, 2030, 62),
  p('fcaf_ssd_3', 'Samuel Taban', 'south_sudan', 'DF', 2022, 2034, 61),
  p('fcaf_ssd_4', 'Jackson Morgan', 'south_sudan', 'MF', 2019, 2030, 62),
  p('fcaf_ssd_5', 'Ivan Wani', 'south_sudan', 'MF', 2021, 2033, 62),
  p('fcaf_ssd_6', 'Tito Okello', 'south_sudan', 'FW', 2020, 2029, 63),

  // === MAURITIUS (existing: Kevin Jean-Louis, Lindsay Rose) ===
  p('fcaf_mri_1', 'Dorian Chiotti', 'mauritius', 'GK', 2023, 2033, 61),
  p('fcaf_mri_2', 'Emmanuel Vincent', 'mauritius', 'DF', 2015, 2029, 62),
  p('fcaf_mri_3', 'Dylan Collard', 'mauritius', 'DF', 2022, 2033, 63),
  p('fcaf_mri_4', 'Adel Langue', 'mauritius', 'MF', 2018, 2030, 62),
  p('fcaf_mri_6', 'Ashley Nazira', 'mauritius', 'FW', 2015, 2028, 63),

  // === CHAD (existing: Gabin Allambatnan, Marius Mouandilmadji) ===
  p('fcaf_cha_1', 'Jourdain Mbaynaissem', 'chad', 'GK', 2023, 2033, 60),
  p('fcaf_cha_2', 'Charles Tchouplaou', 'chad', 'DF', 2021, 2031, 61),
  p('fcaf_cha_3', 'Abderamane Ahmat', 'chad', 'DF', 2021, 2032, 61),
  p('fcaf_cha_4', 'Éric Mbangossoum', 'chad', 'MF', 2021, 2032, 62),
  p('fcaf_cha_5', 'Mahamat Thiam', 'chad', 'MF', 2022, 2032, 62),
  p('fcaf_cha_6', 'Amine Hiver', 'chad', 'FW', 2022, 2032, 62),

  // === SÃO TOMÉ & PRÍNCIPE (existing: Pedro Mateus, Luís Leal, Harramiz) ===
  p('fcaf_stp_1', 'Fehér Mendes', 'sao_tome', 'GK', 2023, 2033, 58),
  p('fcaf_stp_2', 'Ivonaldo Viegas', 'sao_tome', 'DF', 2015, 2028, 60),
  p('fcaf_stp_3', 'Adjeil Neves', 'sao_tome', 'DF', 2022, 2033, 59),
  p('fcaf_stp_4', 'Joel Neves', 'sao_tome', 'MF', 2019, 2030, 60),
  p('fcaf_stp_5', 'Iniesta Semedo', 'sao_tome', 'MF', 2017, 2029, 60),
  p('fcaf_stp_6', 'Ronaldo Afonso', 'sao_tome', 'FW', 2022, 2033, 61),

  // === DJIBOUTI (existing: Mbonihankuye, Dadzie, Akinbinu) ===
  p('fcaf_dji_1', 'Sulait Luyima', 'djibouti', 'GK', 2023, 2033, 58),
  p('fcaf_dji_2', 'Ali Youssouf Farada', 'djibouti', 'DF', 2019, 2031, 59),
  p('fcaf_dji_3', 'Moustapha Abdi Osman', 'djibouti', 'DF', 2022, 2033, 59),
  p('fcaf_dji_4', 'Warsama Hassan', 'djibouti', 'MF', 2019, 2031, 61),
  p('fcaf_dji_5', 'Hamza Abdi Idleh', 'djibouti', 'MF', 2016, 2029, 60),
  p('fcaf_dji_6', 'Mahdi Houssein Mahabeh', 'djibouti', 'FW', 2016, 2029, 61),

  // === SOMALIA (existing: Abdirahman Jama, Abdulsamed Abdullahi, Yusuf Ali) ===
  p('fcaf_som_1', 'Mustaf Yuusuf', 'somalia', 'GK', 2016, 2029, 57),
  p('fcaf_som_2', 'Abel Gigli', 'somalia', 'DF', 2019, 2027, 61),
  p('fcaf_som_3', 'Yonis Farah', 'somalia', 'DF', 2019, 2031, 60),
  p('fcaf_som_4', 'Ayman Mohamed', 'somalia', 'MF', 2022, 2034, 59),
  p('fcaf_som_5', 'Sak Hassan', 'somalia', 'MF', 2023, 2034, 60),
  p('fcaf_som_6', 'Anwar Shakunda', 'somalia', 'FW', 2019, 2031, 60),

  // === SEYCHELLES (existing: Ian Ah-Kong, Brandon Labrosse, Warren Mellie) ===
  p('fcaf_sey_1', 'Carlos Simeon', 'seychelles', 'GK', 2023, 2033, 56),
  p('fcaf_sey_2', 'Benoit Marie', 'seychelles', 'DF', 2013, 2027, 57),
  p('fcaf_sey_3', 'Don Fanchette', 'seychelles', 'DF', 2021, 2032, 57),
  p('fcaf_sey_4', 'Gervais Waye-Hive', 'seychelles', 'FW', 2011, 2027, 58),
  p('fcaf_sey_5', 'Dean Mothe', 'seychelles', 'MF', 2021, 2031, 58),
  p('fcaf_sey_6', 'Lorenzo Hoareau', 'seychelles', 'FW', 2024, 2038, 59),

  // === ERITREA (existing: Kibrom Solomon, Robel Teklemichael) ===
  p('fcaf_eri_1', 'Abdulahi Abdurahman', 'eritrea', 'GK', 2019, 2029, 56),
  p('fcaf_eri_2', 'Filmon Tumzghi', 'eritrea', 'DF', 2019, 2030, 57),
  p('fcaf_eri_3', 'Eseyas Bereket', 'eritrea', 'DF', 2021, 2032, 57),
  p('fcaf_eri_4', 'Ali Sulieman', 'eritrea', 'FW', 2019, 2032, 60),
  p('fcaf_eri_5', 'Mohammed Saeid', 'eritrea', 'MF', 2019, 2027, 62),
  p('fcaf_eri_6', 'Yonatan Solomon', 'eritrea', 'DF', 2015, 2028, 59),
];
