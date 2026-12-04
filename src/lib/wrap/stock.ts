/*
 * Stock photos shipped with the app (public/photos), free to use under the
 * Unsplash licence (unsplash.com/license). They dress a wrap until its author
 * adds their own: each one can be replaced or removed in the editor. None
 * shows a recognisable face, a brand or words in another language.
 *
 * Where each comes from (images.unsplash.com/<id>):
 *   basket-hoop      photo-1628779238951-be2c9f2a59f4
 *   basket-ball      photo-1656878216850-3ed3f7cad745
 *   basket-rim       photo-1518063319789-7217e6706b04
 *   basket-gym       photo-1768554630751-6448593749eb
 *   basket-court     photo-1761767891805-e02480aab3a9
 *   business-clients photo-1792937161294-99cf3792beb0
 *   business-orders  photo-1673257042269-439bef5e9002
 *   business-team    photo-1630510590497-e69fac21bfbd
 *   business-thanks  photo-1646993502506-1123ab28fd78
 *   solo-books       photo-1535905557558-afc4877a26fc
 *   solo-films       photo-1774619755413-7c31ab3aabc3
 *   solo-trips       photo-1545132147-d037e6c54cfd
 *   solo-sport       photo-1576678927484-cc907957088c
 */
const at = (name: string) => `/photos/${name}.jpg`;

export const STOCK = {
  basket: {
    hoop: at("basket-hoop"),
    ball: at("basket-ball"),
    rim: at("basket-rim"),
    gym: at("basket-gym"),
    court: at("basket-court"),
  },
  business: {
    clients: at("business-clients"),
    orders: at("business-orders"),
    team: at("business-team"),
    thanks: at("business-thanks"),
  },
  solo: {
    books: at("solo-books"),
    films: at("solo-films"),
    trips: at("solo-trips"),
    sport: at("solo-sport"),
  },
};

