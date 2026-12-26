// UEFA league-phase draw access order, with the published play-out slots
// resolved to the teams in continentalDraws. No match results inferred.
export const unlAccess:Record<number,string[]> = {
  // https://www.uefa.com/uefanationsleague/news/0253-0d829ac10220-8e27746c8b90-1000/
  2019:[
    'germany portugal belgium spain france england switzerland italy poland iceland croatia netherlands',
    'austria wales russia slovakia sweden ukraine ireland bosnia n_ireland denmark czechia turkey',
    'hungary romania scotland slovenia greece serbia albania norway montenegro israel bulgaria finland cyprus estonia lithuania',
    'azerbaijan north_macedonia belarus georgia armenia latvia faroe_islands luxembourg kazakhstan moldova liechtenstein malta andorra kosovo san_marino gibraltar',
  ].join(' ').split(' '),
  // https://www.uefa.com/uefanationsleague/news/0258-0e2c81a543f9-6ea26061c2b5-1000/
  2021:[
    'portugal netherlands england switzerland belgium france spain italy bosnia ukraine denmark sweden croatia poland germany iceland',
    'russia austria wales czechia scotland norway serbia finland slovakia turkey ireland n_ireland bulgaria israel hungary romania',
    'greece albania montenegro georgia north_macedonia kosovo belarus cyprus estonia slovenia lithuania luxembourg armenia azerbaijan kazakhstan moldova',
    'gibraltar faroe_islands latvia liechtenstein andorra malta san_marino',
  ].join(' ').split(' '),
  // https://editorial.uefa.com/resources/026f-13c8969faed7-97e87ebed01b-1000/dp2.pdf
  2023:[
    'france spain italy belgium portugal netherlands denmark germany england poland switzerland croatia wales austria czechia hungary',
    'ukraine sweden bosnia iceland finland norway scotland israel romania serbia ireland slovenia montenegro albania armenia',
    'turkey slovakia bulgaria n_ireland greece belarus luxembourg north_macedonia lithuania georgia azerbaijan kosovo kazakhstan cyprus gibraltar faroe_islands',
    'moldova estonia liechtenstein malta latvia san_marino andorra',
  ].join(' ').split(' '),
  // https://www.uefa.com/uefanationsleague/news/028a-1a1579c12dec-5cadac35d0a0-1000/
  2025:[
    'spain croatia italy netherlands denmark portugal belgium hungary switzerland germany poland france israel bosnia serbia scotland',
    'austria czechia england wales finland ukraine iceland norway slovenia ireland albania montenegro georgia greece turkey kazakhstan',
    'romania sweden armenia luxembourg azerbaijan kosovo bulgaria faroe_islands north_macedonia slovakia n_ireland cyprus belarus lithuania estonia latvia',
    'gibraltar moldova malta andorra san_marino liechtenstein',
  ].join(' ').split(' '),
  // https://www.uefa.com/uefanationsleague/news/02a1-1fc60cd57c4d-de2c1d716ed6-1000/
  2027:[
    'portugal spain france germany italy netherlands denmark croatia serbia belgium england norway wales czechia greece turkey',
    'scotland hungary poland israel switzerland bosnia austria ukraine slovenia georgia ireland romania sweden north_macedonia n_ireland kosovo',
    'iceland albania montenegro kazakhstan finland slovakia bulgaria armenia belarus faroe_islands cyprus estonia latvia luxembourg moldova san_marino',
    'azerbaijan lithuania gibraltar malta liechtenstein andorra',
  ].join(' ').split(' '),
};
