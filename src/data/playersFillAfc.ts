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

// Real capped international players across all 44 thin AFC nations active in 2026
export const FILL_AFC_PLAYERS: HistoricalPlayer[] = [
  // === SOUTH KOREA (existing: Son Heung-min, Kim Min-jae, Lee Kang-in, Hwang Hee-chan, Jo Hyeon-woo, Seol Young-woo, Hwang In-beom, Lee Jae-sung, Cho Gue-sung, Oh Hyeon-gyu) ===
  p('fafc_kor_1', 'Kim Seung-gyu', 'south_korea', 'GK', 2013, 2028, 79),
  p('fafc_kor_2', 'Cho Yu-min', 'south_korea', 'DF', 2022, 2031, 78),
  p('fafc_kor_3', 'Kim Young-gwon', 'south_korea', 'DF', 2010, 2026, 78),
  p('fafc_kor_4', 'Bae Jun-ho', 'south_korea', 'MF', 2024, 2036, 79),
  p('fafc_kor_5', 'Paik Seung-ho', 'south_korea', 'MF', 2019, 2030, 78),

  // === IRAN (existing: Taremi, Azmoun, Beiranvand, Khalilzadeh, Mohammadi, Ezatolahi, Ghoddos, Jahanbakhsh, Ghayedi) ===
  p('fafc_irn_1', 'Hossein Hosseini', 'iran', 'GK', 2018, 2029, 76),
  p('fafc_irn_2', 'Hossein Kanaanizadegan', 'iran', 'DF', 2015, 2029, 77),
  p('fafc_irn_3', 'Saleh Hardani', 'iran', 'DF', 2021, 2031, 75),
  p('fafc_irn_4', 'Mohammad Mohebi', 'iran', 'FW', 2019, 2031, 78),

  // === UZBEKISTAN (existing: Khusanov, Shomurodov, Fayzullaev) ===
  p('fafc_uzb_1', 'Utkir Yusupov', 'uzbekistan', 'GK', 2018, 2029, 75),
  p('fafc_uzb_2', 'Abduvohid Nematov', 'uzbekistan', 'GK', 2020, 2033, 74),
  p('fafc_uzb_3', 'Husniddin Aliqulov', 'uzbekistan', 'DF', 2020, 2031, 76),
  p('fafc_uzb_4', 'Rustam Ashurmatov', 'uzbekistan', 'DF', 2017, 2029, 75),
  p('fafc_uzb_5', 'Sherzod Nasrullaev', 'uzbekistan', 'DF', 2022, 2031, 75),
  p('fafc_uzb_6', 'Otabek Shukurov', 'uzbekistan', 'MF', 2016, 2029, 76),
  p('fafc_uzb_7', 'Odiljon Hamrobekov', 'uzbekistan', 'MF', 2017, 2029, 75),
  p('fafc_uzb_8', 'Jaloliddin Masharipov', 'uzbekistan', 'FW', 2016, 2029, 77),
  p('fafc_uzb_9', 'Oston Urunov', 'uzbekistan', 'MF', 2019, 2032, 76),

  // === SAUDI ARABIA (existing: Salem Al-Dawsari) ===
  p('fafc_ksa_1', 'Mohammed Al-Owais', 'saudi_arabia', 'GK', 2015, 2028, 76),
  p('fafc_ksa_2', 'Ahmed Al-Kassar', 'saudi_arabia', 'GK', 2024, 2028, 74),
  p('fafc_ksa_3', 'Ali Al-Bulaihi', 'saudi_arabia', 'DF', 2018, 2027, 76),
  p('fafc_ksa_4', 'Hassan Al-Tambakti', 'saudi_arabia', 'DF', 2019, 2032, 77),
  p('fafc_ksa_5', 'Saud Abdulhamid', 'saudi_arabia', 'DF', 2019, 2032, 78),
  p('fafc_ksa_6', 'Nasser Al-Dawsari', 'saudi_arabia', 'DF', 2021, 2031, 75),
  p('fafc_ksa_7', 'Mohamed Kanno', 'saudi_arabia', 'MF', 2017, 2028, 76),
  p('fafc_ksa_8', 'Faisal Al-Ghamdi', 'saudi_arabia', 'MF', 2023, 2035, 76),
  p('fafc_ksa_9', 'Abdulelah Al-Malki', 'saudi_arabia', 'MF', 2019, 2028, 75),
  p('fafc_ksa_10', 'Firas Al-Buraikan', 'saudi_arabia', 'FW', 2019, 2032, 77),
  p('fafc_ksa_11', 'Saleh Al-Shehri', 'saudi_arabia', 'FW', 2020, 2028, 75),

  // === QATAR (existing: Akram Afif, Almoez Ali, Meshaal Barsham, Hassan Al-Haydos) ===
  p('fafc_qat_1', 'Saad Al-Sheeb', 'qatar', 'GK', 2009, 2027, 73),
  p('fafc_qat_2', 'Lucas Mendes', 'qatar', 'DF', 2023, 2029, 75),
  p('fafc_qat_3', 'Boualem Khoukhi', 'qatar', 'DF', 2013, 2027, 74),
  p('fafc_qat_4', 'Pedro Miguel', 'qatar', 'DF', 2016, 2028, 74),
  p('fafc_qat_5', 'Homam Ahmed', 'qatar', 'DF', 2019, 2031, 74),
  p('fafc_qat_6', 'Jassem Gaber', 'qatar', 'MF', 2023, 2035, 75),
  p('fafc_qat_7', 'Mohammed Waad', 'qatar', 'MF', 2020, 2032, 74),
  p('fafc_qat_8', 'Ahmed Fathi', 'qatar', 'MF', 2017, 2029, 73),
  p('fafc_qat_9', 'Yusuf Abdurisag', 'qatar', 'FW', 2019, 2032, 73),

  // === IRAQ (existing: Aymen Hussein, Zidane Iqbal, Jalal Hassan) ===
  p('fafc_irq_1', 'Ahmed Basil', 'iraq', 'GK', 2023, 2031, 72),
  p('fafc_irq_2', 'Rebin Sulaka', 'iraq', 'DF', 2015, 2028, 74),
  p('fafc_irq_3', 'Hussein Ali', 'iraq', 'DF', 2023, 2034, 75),
  p('fafc_irq_4', 'Merchas Doski', 'iraq', 'DF', 2022, 2032, 74),
  p('fafc_irq_5', 'Zaid Tahseen', 'iraq', 'DF', 2023, 2034, 73),
  p('fafc_irq_6', 'Amir Al-Ammari', 'iraq', 'MF', 2021, 2032, 74),
  p('fafc_irq_7', 'Ibrahim Bayesh', 'iraq', 'MF', 2018, 2031, 74),
  p('fafc_irq_8', 'Youssef Amyn', 'iraq', 'FW', 2023, 2035, 75),
  p('fafc_irq_9', 'Ali Jasim', 'iraq', 'FW', 2023, 2036, 76),

  // === JORDAN (existing: Musa Al-Taamari, Yazan Al-Naimat, Yazeed Abulaila, Yazan Al-Arab) ===
  p('fafc_jor_1', 'Abdallah Al-Fakhouri', 'jordan', 'GK', 2021, 2032, 71),
  p('fafc_jor_2', 'Abdallah Nasib', 'jordan', 'DF', 2021, 2031, 72),
  p('fafc_jor_3', 'Salem Al-Ajalin', 'jordan', 'DF', 2017, 2028, 72),
  p('fafc_jor_4', 'Ihsan Haddad', 'jordan', 'DF', 2015, 2028, 72),
  p('fafc_jor_5', 'Nizar Al-Rashdan', 'jordan', 'MF', 2021, 2032, 73),
  p('fafc_jor_6', 'Noor Al-Rawabdeh', 'jordan', 'MF', 2019, 2031, 73),
  p('fafc_jor_7', 'Mahmoud Al-Mardi', 'jordan', 'FW', 2015, 2028, 73),
  p('fafc_jor_8', 'Ali Olwan', 'jordan', 'FW', 2020, 2033, 74),

  // === UAE (existing: Fábio Lima, Ali Mabkhout, Khalid Eisa) ===
  p('fafc_uae_1', 'Ali Khasif', 'uae', 'GK', 2009, 2026, 72),
  p('fafc_uae_2', 'Khalifa Al-Hammadi', 'uae', 'DF', 2019, 2031, 73),
  p('fafc_uae_3', 'Kouame Autonne', 'uae', 'DF', 2024, 2033, 73),
  p('fafc_uae_4', 'Khaled Ebraheim', 'uae', 'DF', 2020, 2030, 72),
  p('fafc_uae_5', 'Marcus Meloni', 'uae', 'DF', 2024, 2033, 73),
  p('fafc_uae_6', 'Yahia Nader', 'uae', 'MF', 2022, 2032, 73),
  p('fafc_uae_7', 'Abdulla Hamad', 'uae', 'MF', 2021, 2033, 72),
  p('fafc_uae_8', 'Harib Abdalla', 'uae', 'FW', 2021, 2034, 74),
  p('fafc_uae_9', 'Caio Canedo', 'uae', 'FW', 2020, 2028, 74),

  // === OMAN (existing: Harib Al-Saadi, Muhsen Al-Ghassani, Salaah Al-Yahyaei) ===
  p('fafc_oma_1', 'Ibrahim Al-Mukhaini', 'oman', 'GK', 2021, 2031, 71),
  p('fafc_oma_2', 'Ahmed Al-Khamisi', 'oman', 'DF', 2021, 2031, 71),
  p('fafc_oma_3', 'Mohammed Al-Musalami', 'oman', 'DF', 2010, 2027, 71),
  p('fafc_oma_4', 'Ali Al-Busaidi', 'oman', 'DF', 2013, 2028, 71),
  p('fafc_oma_5', 'Amjad Al-Harthi', 'oman', 'DF', 2021, 2031, 70),
  p('fafc_oma_6', 'Abdullah Fawaz', 'oman', 'MF', 2017, 2029, 71),
  p('fafc_oma_7', 'Arshad Al-Alawi', 'oman', 'MF', 2019, 2032, 72),
  p('fafc_oma_8', 'Jameel Al-Yahmadi', 'oman', 'MF', 2016, 2029, 72),
  p('fafc_oma_9', 'Issam Al-Sabhi', 'oman', 'FW', 2019, 2031, 72),

  // === BAHRAIN (existing: M. Marhoon, M.J. Marhoon, Al-Aswad, Yusuf Helal, Lutfalla) ===
  p('fafc_bhr_1', 'Sayed Mohammed Jaffer', 'bahrain', 'GK', 2004, 2026, 70),
  p('fafc_bhr_2', 'Waleed Al-Hayam', 'bahrain', 'DF', 2010, 2028, 71),
  p('fafc_bhr_3', 'Amine Benaddi', 'bahrain', 'DF', 2022, 2032, 71),
  p('fafc_bhr_4', 'Hazza Ali', 'bahrain', 'DF', 2020, 2031, 70),
  p('fafc_bhr_5', 'Ali Madan', 'bahrain', 'FW', 2016, 2029, 72),
  p('fafc_bhr_6', 'Mahdi Abduljabbar', 'bahrain', 'FW', 2017, 2029, 71),
  p('fafc_bhr_7', 'Ebrahim Al-Khattal', 'bahrain', 'MF', 2022, 2033, 71),

  // === SYRIA (existing: Alma, Al Somah, Khribin, Krouma) ===
  p('fafc_syr_1', 'Ahmad Madania', 'syria', 'GK', 2016, 2028, 71),
  p('fafc_syr_2', 'Aiham Ousou', 'syria', 'DF', 2024, 2033, 74),
  p('fafc_syr_3', 'Moayad Ajan', 'syria', 'DF', 2012, 2027, 70),
  p('fafc_syr_4', 'Abdul Rahman Oues', 'syria', 'DF', 2021, 2031, 72),
  p('fafc_syr_5', 'Ezequiel Ham', 'syria', 'MF', 2023, 2031, 72),
  p('fafc_syr_6', 'Jalil Elías', 'syria', 'MF', 2024, 2031, 74),
  p('fafc_syr_7', 'Mahmoud Al-Aswad', 'syria', 'MF', 2023, 2035, 71),
  p('fafc_syr_8', 'Pablo Sabbag', 'syria', 'FW', 2024, 2031, 73),

  // === CHINA PR (existing: Wu Lei, Zhang Yuning, Yan Junling) ===
  p('fafc_chn_1', 'Wang Dalei', 'china', 'GK', 2012, 2027, 72),
  p('fafc_chn_2', 'Zhu Chenjie', 'china', 'DF', 2019, 2033, 74),
  p('fafc_chn_3', 'Jiang Guangtai', 'china', 'DF', 2021, 2029, 74),
  p('fafc_chn_4', 'Jiang Shenglong', 'china', 'DF', 2023, 2034, 73),
  p('fafc_chn_5', 'Li Lei', 'china', 'DF', 2019, 2028, 72),
  p('fafc_chn_6', 'Wang Shangyuan', 'china', 'MF', 2019, 2029, 72),
  p('fafc_chn_7', 'Li Yuanyi', 'china', 'MF', 2024, 2029, 72),
  p('fafc_chn_8', 'Wei Shihao', 'china', 'FW', 2017, 2029, 74),
  p('fafc_chn_9', 'Baihelamu Abuduwaili', 'china', 'FW', 2024, 2035, 72),

  // === PALESTINE (existing: Hamadeh, Hamed, Dabbagh, Abou Ali) ===
  p('fafc_ple_1', 'Baraa Kharoub', 'palestine', 'GK', 2022, 2032, 69),
  p('fafc_ple_2', 'Michel Termanini', 'palestine', 'DF', 2018, 2030, 71),
  p('fafc_ple_3', 'Musab Al-Battat', 'palestine', 'DF', 2013, 2028, 71),
  p('fafc_ple_4', 'Camilo Saldaña', 'palestine', 'DF', 2023, 2032, 70),
  p('fafc_ple_5', 'Mohammed Khalil', 'palestine', 'DF', 2021, 2031, 69),
  p('fafc_ple_6', 'Ataa Jaber', 'palestine', 'MF', 2023, 2030, 72),
  p('fafc_ple_7', 'Oday Kharoub', 'palestine', 'MF', 2017, 2029, 70),
  p('fafc_ple_8', 'Tamer Seyam', 'palestine', 'FW', 2014, 2027, 71),

  // === THAILAND (existing: Songkrasin, Sarachat, Khammai, Bunmathan) ===
  p('fafc_tha_1', 'Saranon Anuin', 'thailand', 'GK', 2024, 2031, 69),
  p('fafc_tha_2', 'Pansa Hemviboon', 'thailand', 'DF', 2017, 2027, 70),
  p('fafc_tha_3', 'Elias Dolah', 'thailand', 'DF', 2019, 2029, 70),
  p('fafc_tha_4', 'Nicholas Mickelson', 'thailand', 'DF', 2023, 2033, 72),
  p('fafc_tha_5', 'Sarach Yooyen', 'thailand', 'MF', 2013, 2027, 71),
  p('fafc_tha_6', 'Peeradon Chamratsamee', 'thailand', 'MF', 2018, 2028, 70),
  p('fafc_tha_7', 'Weerathep Pomphan', 'thailand', 'MF', 2021, 2030, 70),
  p('fafc_tha_8', 'Suphanat Mueanta', 'thailand', 'FW', 2019, 2035, 73),

  // === TAJIKISTAN (existing: Yatimov, Khanonov, Umarbayev, Samiev) ===
  p('fafc_tjk_1', 'Daler Barotov', 'tajikistan', 'GK', 2023, 2032, 68),
  p('fafc_tjk_2', 'Manuchekhr Safarov', 'tajikistan', 'DF', 2019, 2033, 70),
  p('fafc_tjk_3', 'Akhtam Nazarov', 'tajikistan', 'DF', 2011, 2027, 69),
  p('fafc_tjk_4', 'Zoir Dzhuraboyev', 'tajikistan', 'DF', 2018, 2030, 69),
  p('fafc_tjk_5', 'Alisher Shukurov', 'tajikistan', 'MF', 2023, 2034, 70),
  p('fafc_tjk_6', 'Ehson Panjshanbe', 'tajikistan', 'MF', 2016, 2031, 71),
  p('fafc_tjk_7', 'Shervoni Mabatshoev', 'tajikistan', 'MF', 2018, 2032, 70),
  p('fafc_tjk_8', 'Alisher Dzhalilov', 'tajikistan', 'FW', 2019, 2028, 71),

  // === KYRGYZSTAN (existing: Tokotaev, Kichin, Shukurov, Kojo) ===
  p('fafc_kgz_1', 'Marsel Islamkulov', 'kyrgyzstan', 'GK', 2023, 2030, 68),
  p('fafc_kgz_2', 'Tamirlan Kozubaev', 'kyrgyzstan', 'DF', 2015, 2028, 69),
  p('fafc_kgz_3', 'Khristiyan Brauzman', 'kyrgyzstan', 'DF', 2022, 2034, 69),
  p('fafc_kgz_4', 'Kayrat Zhyrgalbek uulu', 'kyrgyzstan', 'DF', 2013, 2028, 69),
  p('fafc_kgz_5', 'Bekzhan Sagynbaev', 'kyrgyzstan', 'DF', 2018, 2029, 68),
  p('fafc_kgz_6', 'Odilzhon Abdurakhmanov', 'kyrgyzstan', 'MF', 2016, 2029, 69),
  p('fafc_kgz_7', 'Gulzhigit Alykulov', 'kyrgyzstan', 'MF', 2019, 2032, 71),
  p('fafc_kgz_8', 'Ernist Batyrkanov', 'kyrgyzstan', 'FW', 2018, 2030, 69),

  // === VIETNAM (existing: Nguyễn Quang Hải, Nguyễn Hoàng Đức, Nguyễn Filip) ===
  p('fafc_vie_1', 'Đặng Văn Lâm', 'vietnam', 'GK', 2017, 2028, 70),
  p('fafc_vie_2', 'Quế Ngọc Hải', 'vietnam', 'DF', 2014, 2027, 70),
  p('fafc_vie_3', 'Bùi Hoàng Việt Anh', 'vietnam', 'DF', 2022, 2032, 70),
  p('fafc_vie_4', 'Đỗ Duy Mạnh', 'vietnam', 'DF', 2015, 2028, 69),
  p('fafc_vie_5', 'Vũ Văn Thanh', 'vietnam', 'DF', 2016, 2028, 69),
  p('fafc_vie_6', 'Đỗ Hùng Dũng', 'vietnam', 'MF', 2018, 2027, 70),
  p('fafc_vie_7', 'Nguyễn Tuấn Anh', 'vietnam', 'MF', 2016, 2027, 69),
  p('fafc_vie_8', 'Nguyễn Tiến Linh', 'vietnam', 'FW', 2018, 2030, 71),
  p('fafc_vie_9', 'Phạm Tuấn Hải', 'vietnam', 'FW', 2021, 2031, 70),

  // === NORTH KOREA (existing: Kang Ju-hyok, Han Kwang-song, Jang Kuk-chol) ===
  p('fafc_prk_1', 'Yu Kwang-jun', 'north_korea', 'GK', 2023, 2033, 66),
  p('fafc_prk_2', 'Kim Yu-song', 'north_korea', 'DF', 2023, 2034, 67),
  p('fafc_prk_3', 'Choe Ok-chol', 'north_korea', 'DF', 2023, 2032, 67),
  p('fafc_prk_4', 'Kim Pom-hyok', 'north_korea', 'DF', 2022, 2032, 67),
  p('fafc_prk_5', 'Ri Il-song', 'north_korea', 'MF', 2023, 2035, 68),
  p('fafc_prk_6', 'Kang Kuk-chol', 'north_korea', 'MF', 2019, 2031, 68),
  p('fafc_prk_7', 'Kye Tam', 'north_korea', 'MF', 2022, 2032, 67),
  p('fafc_prk_8', 'Ri Jo-guk', 'north_korea', 'FW', 2023, 2034, 69),
  p('fafc_prk_9', 'Jong Il-gwan', 'north_korea', 'FW', 2011, 2027, 69),

  // === LEBANON (existing: Matar, Felix Melki, Mohamad Haidar) ===
  p('fafc_lbn_1', 'Mehdi Khalil', 'lebanon', 'GK', 2014, 2027, 68),
  p('fafc_lbn_2', 'Nour Mansour', 'lebanon', 'DF', 2010, 2026, 68),
  p('fafc_lbn_3', 'Kassem El Zein', 'lebanon', 'DF', 2014, 2027, 68),
  p('fafc_lbn_4', 'Alexander Michel Melki', 'lebanon', 'DF', 2018, 2027, 69),
  p('fafc_lbn_5', 'Nassar Nassar', 'lebanon', 'DF', 2016, 2027, 68),
  p('fafc_lbn_6', 'Walid Shour', 'lebanon', 'MF', 2021, 2030, 69),
  p('fafc_lbn_7', 'Jihad Ayoub', 'lebanon', 'MF', 2021, 2030, 69),
  p('fafc_lbn_9', 'Bassel Jradi', 'lebanon', 'MF', 2015, 2028, 71),

  // === INDONESIA (existing: Idzes, Ferdinan, Paes, Verdonk) ===
  p('fafc_idn_1', 'Ernando Ari', 'indonesia', 'GK', 2023, 2035, 70),
  p('fafc_idn_2', 'Mees Hilgers', 'indonesia', 'DF', 2024, 2034, 76),
  p('fafc_idn_3', 'Kevin Diks', 'indonesia', 'DF', 2024, 2032, 76),
  p('fafc_idn_4', 'Rizky Ridho', 'indonesia', 'DF', 2021, 2034, 72),
  p('fafc_idn_5', 'Sandy Walsh', 'indonesia', 'DF', 2023, 2030, 73),
  p('fafc_idn_6', 'Thom Haye', 'indonesia', 'MF', 2024, 2030, 75),
  p('fafc_idn_7', 'Ivar Jenner', 'indonesia', 'MF', 2023, 2036, 72),
  p('fafc_idn_8', 'Ragnar Oratmangoen', 'indonesia', 'FW', 2024, 2031, 73),
  p('fafc_idn_9', 'Rafael Struick', 'indonesia', 'FW', 2023, 2035, 71),

  // === MALAYSIA (existing: Syihan Hazmi, Dion Cools, Arif Aiman) ===
  p('fafc_mas_1', 'Azri Ghani', 'malaysia', 'GK', 2023, 2033, 66),
  p('fafc_mas_2', 'Matthew Davies', 'malaysia', 'DF', 2015, 2028, 69),
  p('fafc_mas_3', 'Shahrul Saad', 'malaysia', 'DF', 2015, 2028, 68),
  p('fafc_mas_4', 'Dominic Tan', 'malaysia', 'DF', 2019, 2030, 68),
  p('fafc_mas_5', 'La\'Vere Corbin-Ong', 'malaysia', 'DF', 2019, 2027, 69),
  p('fafc_mas_6', 'Stuart Wilkin', 'malaysia', 'MF', 2022, 2031, 69),
  p('fafc_mas_7', 'Endrick dos Santos', 'malaysia', 'MF', 2023, 2030, 69),
  p('fafc_mas_8', 'Faisal Halim', 'malaysia', 'FW', 2019, 2031, 70),
  p('fafc_mas_9', 'Romel Morales', 'malaysia', 'FW', 2024, 2031, 69),

  // === INDIA (existing: Sandhu, Jhingan, Thapa, Chhangte) ===
  p('fafc_ind_1', 'Amrinder Singh', 'india', 'GK', 2017, 2028, 67),
  p('fafc_ind_2', 'Rahul Bheke', 'india', 'DF', 2019, 2027, 67),
  p('fafc_ind_3', 'Subhasish Bose', 'india', 'DF', 2018, 2028, 67),
  p('fafc_ind_4', 'Mehtab Singh', 'india', 'DF', 2022, 2031, 67),
  p('fafc_ind_5', 'Suresh Singh Wangjam', 'india', 'MF', 2021, 2033, 68),
  p('fafc_ind_6', 'Jeakson Singh', 'india', 'MF', 2021, 2034, 68),
  p('fafc_ind_7', 'Brandon Fernandes', 'india', 'MF', 2019, 2028, 68),
  p('fafc_ind_8', 'Manvir Singh', 'india', 'FW', 2017, 2029, 68),

  // === KUWAIT (existing: Abdulghafoor, Yousef Nasser, Sultan Al-Enezi) ===
  p('fafc_kuw_1', 'Khaled Al-Rashidi', 'kuwait', 'GK', 2009, 2026, 67),
  p('fafc_kuw_2', 'Fahad Al-Hajeri', 'kuwait', 'DF', 2012, 2027, 68),
  p('fafc_kuw_3', 'Khaled El Ebrahim', 'kuwait', 'DF', 2015, 2027, 67),
  p('fafc_kuw_4', 'Meshari Ghanam', 'kuwait', 'DF', 2021, 2031, 67),
  p('fafc_kuw_5', 'Redha Hani', 'kuwait', 'MF', 2017, 2029, 68),
  p('fafc_kuw_6', 'Faisal Zayid', 'kuwait', 'MF', 2013, 2027, 68),
  p('fafc_kuw_7', 'Ahmad Al-Dhefiri', 'kuwait', 'MF', 2015, 2028, 68),
  p('fafc_kuw_8', 'Mohammad Daham', 'kuwait', 'FW', 2023, 2033, 69),

  // === TURKMENISTAN (existing: Çaryýew, Annagulyýew, Mingazow, Amanow) ===
  p('fafc_tkm_1', 'Mämmet Orazmuhammedow', 'turkmenistan', 'GK', 2011, 2026, 65),
  p('fafc_tkm_2', 'Mekan Saparow', 'turkmenistan', 'DF', 2010, 2026, 65),
  p('fafc_tkm_3', 'Abdy Bäşimow', 'turkmenistan', 'DF', 2019, 2030, 65),
  p('fafc_tkm_4', 'Ykhlas Toyjanov', 'turkmenistan', 'DF', 2022, 2033, 65),
  p('fafc_tkm_5', 'Elman Tagaýew', 'turkmenistan', 'MF', 2012, 2027, 67),
  p('fafc_tkm_6', 'Resul Hojaýew', 'turkmenistan', 'MF', 2018, 2029, 66),
  p('fafc_tkm_7', 'Altymyrat Annadurdyýew', 'turkmenistan', 'FW', 2015, 2028, 67),

  // === PHILIPPINES (existing: Etheridge, J. Tabinas, Holtmann) ===
  p('fafc_phi_1', 'Kevin Ray Mendoza', 'philippines', 'GK', 2021, 2030, 67),
  p('fafc_phi_2', 'Amani Aguinaldo', 'philippines', 'DF', 2013, 2028, 66),
  p('fafc_phi_3', 'Christian Rontini', 'philippines', 'DF', 2023, 2032, 66),
  p('fafc_phi_4', 'Paul Tabinas', 'philippines', 'DF', 2022, 2034, 67),
  p('fafc_phi_5', 'Santiago Rublico', 'philippines', 'DF', 2023, 2037, 68),
  p('fafc_phi_6', 'Kevin Ingreso', 'philippines', 'MF', 2015, 2028, 66),
  p('fafc_phi_7', 'Sandro Reyes', 'philippines', 'MF', 2021, 2036, 67),
  p('fafc_phi_8', 'Dylan Demuynck', 'philippines', 'FW', 2024, 2037, 68),

  // === AFGHANISTAN (existing: Ovays Azizi, Rahmat Akbari, Jabar Sharza) ===
  p('fafc_afg_1', 'Faisal Hamidi', 'afghanistan', 'GK', 2021, 2031, 63),
  p('fafc_afg_2', 'Sharif Mukhammad', 'afghanistan', 'DF', 2015, 2027, 64),
  p('fafc_afg_3', 'Mahboob Hanifi', 'afghanistan', 'DF', 2023, 2033, 63),
  p('fafc_afg_4', 'Najim Haidary', 'afghanistan', 'DF', 2019, 2031, 64),
  p('fafc_afg_5', 'Zelfy Nazary', 'afghanistan', 'MF', 2018, 2029, 64),
  p('fafc_afg_6', 'Taufee Skandari', 'afghanistan', 'MF', 2023, 2034, 64),
  p('fafc_afg_7', 'Omid Popalzay', 'afghanistan', 'MF', 2015, 2029, 65),
  p('fafc_afg_8', 'Amredin Sharifi', 'afghanistan', 'FW', 2013, 2028, 64),

  // === HONG KONG (existing: Yapp Hung Fai, Oliver Gerbig, Tan Chun Lok, Matt Orr) ===
  p('fafc_hkg_1', 'Tse Ka Wing', 'hong_kong', 'GK', 2023, 2033, 65),
  p('fafc_hkg_2', 'Vas Nuñez', 'hong_kong', 'DF', 2022, 2030, 67),
  p('fafc_hkg_3', 'Hélio', 'hong_kong', 'DF', 2015, 2026, 66),
  p('fafc_hkg_4', 'Yue Tze Nam', 'hong_kong', 'DF', 2021, 2032, 66),
  p('fafc_hkg_5', 'Philip Chan', 'hong_kong', 'MF', 2017, 2029, 66),
  p('fafc_hkg_6', 'Everton Camargo', 'hong_kong', 'FW', 2023, 2029, 68),
  p('fafc_hkg_7', 'Juninho', 'hong_kong', 'FW', 2023, 2029, 67),

  // === YEMEN (existing: Mohammed Ayash, Abdulwasea Al-Matari, Omar Al-Dahi) ===
  p('fafc_yem_1', 'Abdullah Al-Sadi', 'yemen', 'GK', 2022, 2033, 63),
  p('fafc_yem_2', 'Harwan Al-Zubaidi', 'yemen', 'DF', 2021, 2032, 64),
  p('fafc_yem_3', 'Rami Al-Wasmani', 'yemen', 'DF', 2022, 2032, 63),
  p('fafc_yem_4', 'Mohammed Al-Tiri', 'yemen', 'MF', 2022, 2032, 63),
  p('fafc_yem_5', 'Nasser Al-Gahwashi', 'yemen', 'MF', 2019, 2031, 64),
  p('fafc_yem_6', 'Hamza Hanash', 'yemen', 'MF', 2022, 2032, 63),
  p('fafc_yem_7', 'Ahmed Maher', 'yemen', 'FW', 2019, 2032, 64),
  p('fafc_yem_8', 'Ahmed Al-Sarori', 'yemen', 'FW', 2015, 2029, 64),

  // === SINGAPORE (existing: Hariss Harun, Ikhsan Fandi) ===
  p('fafc_sgp_1', 'Izwan Mahbud', 'singapore', 'GK', 2011, 2027, 65),
  p('fafc_sgp_2', 'Syazwan Buhari', 'singapore', 'GK', 2022, 2030, 64),
  p('fafc_sgp_3', 'Safuwan Baharudin', 'singapore', 'DF', 2010, 2027, 66),
  p('fafc_sgp_4', 'Lionel Tan', 'singapore', 'DF', 2023, 2031, 65),
  p('fafc_sgp_5', 'Irfan Fandi', 'singapore', 'DF', 2016, 2030, 67),
  p('fafc_sgp_6', 'Shah Shahiran', 'singapore', 'MF', 2021, 2033, 66),
  p('fafc_sgp_7', 'Kyoga Nakamura', 'singapore', 'MF', 2024, 2031, 68),
  p('fafc_sgp_8', 'Song Ui-young', 'singapore', 'MF', 2021, 2029, 66),
  p('fafc_sgp_9', 'Shawal Anuar', 'singapore', 'FW', 2016, 2027, 66),

  // === MALDIVES (existing: Mohamed Faisal, Ali Fasir) ===
  p('fafc_mdv_1', 'Hussain Shareef', 'maldives', 'GK', 2018, 2030, 61),
  p('fafc_mdv_2', 'Samooh Ali', 'maldives', 'DF', 2015, 2028, 62),
  p('fafc_mdv_3', 'Hussain Sifaau Yoosuf', 'maldives', 'DF', 2018, 2031, 62),
  p('fafc_mdv_4', 'Haisham Hassan', 'maldives', 'DF', 2019, 2032, 61),
  p('fafc_mdv_5', 'Hamza Mohamed', 'maldives', 'MF', 2015, 2028, 63),
  p('fafc_mdv_6', 'Ibrahim Mahudhee', 'maldives', 'MF', 2018, 2029, 62),
  p('fafc_mdv_7', 'Hassan Nazeem', 'maldives', 'MF', 2019, 2032, 62),
  p('fafc_mdv_8', 'Naiz Hassan', 'maldives', 'FW', 2015, 2028, 63),

  // === CHINESE TAIPEI (existing: Pan Wen-chieh, Chen Po-liang, Wu Chun-ching) ===
  p('fafc_tpe_1', 'Huang Chiu-lin', 'chinese_taipei', 'GK', 2023, 2031, 61),
  p('fafc_tpe_2', 'Chen Wei-chuan', 'chinese_taipei', 'DF', 2015, 2028, 62),
  p('fafc_tpe_3', 'Wang Chien-ming', 'chinese_taipei', 'DF', 2018, 2031, 64),
  p('fafc_tpe_4', 'Fong Shao-chi', 'chinese_taipei', 'DF', 2023, 2034, 62),
  p('fafc_tpe_5', 'Emilio Estevez', 'chinese_taipei', 'MF', 2019, 2031, 63),
  p('fafc_tpe_6', 'Wu Yen-shu', 'chinese_taipei', 'MF', 2021, 2033, 63),
  p('fafc_tpe_7', 'Ange Kouamé', 'chinese_taipei', 'FW', 2023, 2031, 64),
  p('fafc_tpe_8', 'Yu Yao-hsing', 'chinese_taipei', 'FW', 2023, 2035, 63),

  // === MYANMAR (existing: Kyaw Zin Phyo, Maung Maung Lwin, Aung Thu) ===
  p('fafc_mya_1', 'Sann Sat Naing', 'myanmar', 'GK', 2018, 2031, 62),
  p('fafc_mya_2', 'Soe Moe Kyaw', 'myanmar', 'DF', 2018, 2031, 62),
  p('fafc_mya_3', 'Hein Phyo Win', 'myanmar', 'DF', 2021, 2032, 62),
  p('fafc_mya_4', 'Kyaw Min Oo', 'myanmar', 'MF', 2014, 2028, 63),
  p('fafc_mya_5', 'Lwin Moe Aung', 'myanmar', 'MF', 2018, 2032, 64),
  p('fafc_mya_6', 'Wai Lin Aung', 'myanmar', 'MF', 2022, 2033, 62),
  p('fafc_mya_7', 'Suam Lam Mang', 'myanmar', 'FW', 2015, 2028, 62),
  p('fafc_mya_8', 'Than Paing', 'myanmar', 'FW', 2015, 2029, 63),

  // === NEPAL (existing: Kiran Chemjong, Ananta Tamang, Anjan Bista) ===
  p('fafc_nep_1', 'Bishal Shrestha', 'nepal', 'GK', 2017, 2027, 60),
  p('fafc_nep_2', 'Sanish Shrestha', 'nepal', 'DF', 2023, 2034, 61),
  p('fafc_nep_3', 'Rohit Chand', 'nepal', 'DF', 2009, 2027, 64),
  p('fafc_nep_4', 'Suman Aryal', 'nepal', 'DF', 2018, 2030, 61),
  p('fafc_nep_5', 'Manish Dangi', 'nepal', 'MF', 2021, 2034, 62),
  p('fafc_nep_6', 'Arik Bista', 'nepal', 'MF', 2021, 2033, 61),
  p('fafc_nep_7', 'Laken Limbu', 'nepal', 'MF', 2023, 2034, 61),
  p('fafc_nep_8', 'Gillespye Jung Karki', 'nepal', 'FW', 2023, 2034, 62),

  // === CAMBODIA (existing: Keo Soksela, Chan Vathanaka, Sieng Chanthea) ===
  p('fafc_cam_1', 'Hul Kimhuy', 'cambodia', 'GK', 2021, 2033, 60),
  p('fafc_cam_2', 'Kan Mo', 'cambodia', 'DF', 2024, 2030, 63),
  p('fafc_cam_3', 'Soeuy Visal', 'cambodia', 'DF', 2014, 2028, 61),
  p('fafc_cam_4', 'Takaki Ose', 'cambodia', 'DF', 2024, 2031, 63),
  p('fafc_cam_5', 'Yudai Ogawa', 'cambodia', 'MF', 2023, 2031, 63),
  p('fafc_cam_6', 'Sos Suhana', 'cambodia', 'MF', 2012, 2027, 61),
  p('fafc_cam_7', 'Orn Chanpolin', 'cambodia', 'MF', 2018, 2030, 62),
  p('fafc_cam_8', 'Nick Taylor', 'cambodia', 'FW', 2022, 2032, 62),

  // === BANGLADESH (existing: Zico, Jamal Bhuyan, Rakib Hossain) ===
  p('fafc_ban_1', 'Mitul Marma', 'bangladesh', 'GK', 2023, 2035, 60),
  p('fafc_ban_2', 'Topu Barman', 'bangladesh', 'DF', 2014, 2028, 62),
  p('fafc_ban_3', 'Tariq Kazi', 'bangladesh', 'DF', 2021, 2032, 62),
  p('fafc_ban_4', 'Bishwanath Ghosh', 'bangladesh', 'DF', 2018, 2029, 61),
  p('fafc_ban_5', 'Saad Uddin', 'bangladesh', 'DF', 2018, 2031, 61),
  p('fafc_ban_6', 'Sohel Rana', 'bangladesh', 'MF', 2013, 2028, 61),
  p('fafc_ban_7', 'Mohammad Ridoy', 'bangladesh', 'MF', 2021, 2034, 61),
  p('fafc_ban_8', 'Shekh Morsalin', 'bangladesh', 'FW', 2023, 2037, 63),

  // === BHUTAN (existing: Chencho Gyeltshen, Tshering Dorji) ===
  p('fafc_bhu_1', 'Gyeltshen Zangpo', 'bhutan', 'GK', 2018, 2030, 58),
  p('fafc_bhu_2', 'Nima Wangdi', 'bhutan', 'DF', 2015, 2029, 59),
  p('fafc_bhu_3', 'Tenzin Norbu', 'bhutan', 'DF', 2021, 2033, 59),
  p('fafc_bhu_4', 'Karma Shedrup Tshering', 'bhutan', 'MF', 2011, 2026, 60),
  p('fafc_bhu_5', 'Tshelthrim Namgyel', 'bhutan', 'MF', 2022, 2033, 59),
  p('fafc_bhu_6', 'Kinga Wangchuk', 'bhutan', 'FW', 2022, 2035, 60),

  // === LAOS (existing: Souvannasangso, Vongchiengkham, Bounkong) ===
  p('fafc_lao_1', 'Xaysavath Souvanhnasok', 'laos', 'GK', 2019, 2031, 58),
  p('fafc_lao_2', 'Anantaza Siphongphan', 'laos', 'DF', 2021, 2035, 59),
  p('fafc_lao_3', 'Phoutthavong Sangvilay', 'laos', 'DF', 2022, 2036, 59),
  p('fafc_lao_4', 'Chanthavixay Khounthoumphone', 'laos', 'MF', 2022, 2036, 59),
  p('fafc_lao_5', 'Damoth Thongkhamsavath', 'laos', 'MF', 2023, 2036, 60),
  p('fafc_lao_6', 'Chony Waenpaseuth', 'laos', 'FW', 2021, 2034, 60),

  // === BRUNEI DARUSSALAM (existing: Nyaring, Adi Said, Azwan Ali Rahman) ===
  p('fafc_bru_1', 'Ishyra Asmin Jabidi', 'brunei', 'GK', 2023, 2032, 57),
  p('fafc_bru_2', 'Yura Indera Putera', 'brunei', 'DF', 2015, 2029, 58),
  p('fafc_bru_3', 'Alinur Rashimy Jufri', 'brunei', 'DF', 2022, 2032, 58),
  p('fafc_bru_4', 'Hendra Azam Idris', 'brunei', 'MF', 2009, 2026, 58),
  p('fafc_bru_5', 'Nazirrudin Ismail', 'brunei', 'MF', 2021, 2031, 59),
  p('fafc_bru_6', 'Hakeme Yazid Said', 'brunei', 'FW', 2022, 2035, 60),

  // === MONGOLIA (existing: Mönkh-Erdene, Tsedenbal, Naranbold) ===
  p('fafc_mng_1', 'Ariunbold Batsaikhan', 'mongolia', 'GK', 2015, 2027, 58),
  p('fafc_mng_2', 'Mönkh-Orgil Orkhon', 'mongolia', 'DF', 2017, 2030, 59),
  p('fafc_mng_3', 'Bayartsengel Purevdorj', 'mongolia', 'DF', 2021, 2032, 58),
  p('fafc_mng_4', 'Ganbayar Ganbold', 'mongolia', 'MF', 2021, 2033, 62),
  p('fafc_mng_5', 'Tsend-Ayuush Khürelbaatar', 'mongolia', 'MF', 2007, 2027, 59),
  p('fafc_mng_6', 'Temüülen Uuganbat', 'mongolia', 'FW', 2023, 2036, 59),

  // === MACAU (existing: Ho Man Fai, Leong Ka Hang, Niki Torrão) ===
  p('fafc_mac_1', 'Fong Chi Hang', 'macau', 'GK', 2023, 2034, 56),
  p('fafc_mac_2', 'Amancio Goitia', 'macau', 'DF', 2021, 2032, 57),
  p('fafc_mac_3', 'Filipe Duarte', 'macau', 'DF', 2016, 2027, 59),
  p('fafc_mac_4', 'Ng Wa Seng', 'macau', 'DF', 2018, 2031, 57),
  p('fafc_mac_5', 'Lam Ka Seng', 'macau', 'MF', 2014, 2028, 58),
  p('fafc_mac_6', 'Pang Chi Hang', 'macau', 'FW', 2012, 2027, 58),

  // === TIMOR-LESTE (existing: Junildo Pereira, Paulo Gali, Mouzinho) ===
  p('fafc_tls_1', 'Georgino Mendonça', 'timor_leste', 'GK', 2022, 2034, 57),
  p('fafc_tls_2', 'Filomeno Junior', 'timor_leste', 'DF', 2018, 2031, 58),
  p('fafc_tls_3', 'Anizo Correia', 'timor_leste', 'DF', 2022, 2035, 58),
  p('fafc_tls_4', 'Claudio Osorio', 'timor_leste', 'MF', 2023, 2035, 60),
  p('fafc_tls_5', 'Santiago da Costa', 'timor_leste', 'MF', 2022, 2034, 58),
  p('fafc_tls_6', 'Zenivio', 'timor_leste', 'FW', 2022, 2036, 59),

  // === PAKISTAN (existing: Yousuf Butt, Easah Suliman, Otis Khan) ===
  p('fafc_pak_1', 'Saqib Hanif', 'pakistan', 'GK', 2013, 2027, 59),
  p('fafc_pak_2', 'Abdullah Iqbal', 'pakistan', 'DF', 2023, 2035, 64),
  p('fafc_pak_3', 'Rao Umar Hayat', 'pakistan', 'DF', 2019, 2029, 59),
  p('fafc_pak_4', 'Rahis Nabi', 'pakistan', 'MF', 2019, 2030, 62),
  p('fafc_pak_5', 'Harun Hamid', 'pakistan', 'MF', 2023, 2035, 62),
  p('fafc_pak_6', 'Fareed Ullah', 'pakistan', 'FW', 2023, 2034, 60),

  // === SRI LANKA (existing: Sujan Perera, Waseem Razeek, Samdurson Kamal) ===
  p('fafc_sri_1', 'Kaveesh Fernando', 'sri_lanka', 'GK', 2022, 2032, 57),
  p('fafc_sri_2', 'Jason Thayaparan', 'sri_lanka', 'DF', 2023, 2032, 60),
  p('fafc_sri_3', 'Anujan Rajendram', 'sri_lanka', 'DF', 2023, 2034, 60),
  p('fafc_sri_4', 'Claudio Kammerknecht', 'sri_lanka', 'DF', 2024, 2033, 64),
  p('fafc_sri_5', 'Adhavan Rajamohan', 'sri_lanka', 'MF', 2023, 2030, 61),
  p('fafc_sri_6', 'Oliver Kelaart', 'sri_lanka', 'FW', 2024, 2032, 61),

  // === GUAM (existing: Dallas Jaye, Jason Cunliffe, Marcus Lopez) ===
  p('fafc_gum_1', 'Josiah Jones', 'guam', 'GK', 2022, 2034, 55),
  p('fafc_gum_2', 'Nate Lee', 'guam', 'DF', 2015, 2028, 56),
  p('fafc_gum_3', 'Isiah Lagutang', 'guam', 'DF', 2018, 2030, 56),
  p('fafc_gum_4', 'Leon Morimoto', 'guam', 'DF', 2021, 2034, 57),
  p('fafc_gum_5', 'John Matkin', 'guam', 'MF', 2013, 2026, 56),
  p('fafc_gum_6', 'Devan Mendiola', 'guam', 'FW', 2018, 2030, 57),
];
