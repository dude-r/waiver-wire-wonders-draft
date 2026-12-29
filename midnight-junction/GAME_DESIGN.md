# Game design

**The feeling to protect:** zoom into a rainy street, watch someone step out of the gateway, cross a lit bridge and find dinner while a train passes overhead. Then zoom out and realise you designed it.

## Loop

Visitors arrive through a gateway, choose places they like, walk there, queue, spend, and leave happy or not. Their mood on leaving feeds reputation, reputation and capacity set how many come next, and income pays for more street.

## Visitors

Each has a name, home dimension, seven tastes, budget, energy, hunger, mood, patience, sociability and curiosity. Destinations are scored on taste, hunger, distance, crowding, price, quality, weather, time of day and tips from people they met, then picked with some randomness. Groups walk together. Regulars come back with their favourites. Thoughts are generated from what actually just happened to them.

The journal reports patterns found in the statistics (a corner filling up, a line growing, a place loved by the other dimension). Nothing in it is scripted text on a timer, except two events that change the world: a busker and an arrival surge.

## Money

| | |
| --- | --- |
| Income | Only from visiting customers |
| Costs | Operating (staffing policy, 20% while closed), maintenance, gateway power |
| Prices | Low 0.8x, fair, high 1.25x. High prices put people off |
| Staffing | Lean, normal, full. Changes cost and service quality |
| Upgrades | Two per business: capacity +40%, ticket +18%, quality, and new geometry |
| Demolition | Returns 60%. Moving and storing are free |

A scripted career run (`tools/balance.test.ts`) goes from 15,600 credits at 3 minutes to about 30,000 at 30 minutes and level 6, with four businesses. Pre-dawn hours lose a little money by design.

## Time and weather

One day is 30 real minutes (15 or 60 in Settings) through eight phases. Six kinds of weather change light, wetness, umbrellas and how attractive open-air places are. Permanent night only changes the picture.

## Dimensions

The Origin and Neo Tokyo are playable. Retro America, Imperial Antiquity, Abyssal City, Orbital Frontier and The Unknown appear in the catalog as not available in this version.
