/** What every Nozomi fare in the seeds says. The fares are the unreserved
 *  ones; in the busiest weeks every Nozomi seat is reserved, Tokyo to
 *  Hakata, and with an unreserved ticket you may only ride standing
 *  (global.jr-central.co.jp/en/nozomi/, read 17 December 2026). */
export const NOZOMI_UNRESERVED = "Unreserved fare. In the busiest weeks, such as New Year, every Nozomi seat is reserved: book one, or you stand.";

/** On the Shinkansen to and from Nagoya. One edge each way carries it, so the
 *  words must hold in both directions, and whether the trip ends there, goes
 *  on by JR (the route then takes the one ticket's fare, `TWO_TRAIN_FARES`)
 *  or by Meitetsu. */
export const TO_NAGOYA = `${NOZOMI_UNRESERVED} This fare is for a ticket that starts or ends at Nagoya. If you also take a JR train on the other side of Nagoya, buy one ticket for the whole way: it costs less than two.`;
