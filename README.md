# Route Rates

Look up the transport rate from Oragadam by vehicle and destination. React, TypeScript, Vite.

    npm install
    npm run dev      # development server
    npm test         # rate logic tests
    npm run build    # static site in dist/

## How rates work
- A rate belongs to one vehicle and one destination, priced per trip, per kg, per tonne or by load slab.
- The newest active rate that has started on the chosen date applies. Deactivating it brings back the previous one.
- A price change is a new rate with a later "effective from" date. "Correct" is for typing mistakes.

## Limits of this version
- Data is stored in one browser. Use Backup to copy it to another device.
- No login: anyone using the app can change rates.
- No quotations, trip records, invoices or extra charges (tolls, loading, waiting, fuel).

## To confirm with the client
- The destination list, and whether every trip starts from Oragadam. (The sample list is a guess.)
- The pricing basis actually used, and whether it depends on manufacturer or exact model.
- Extra charges and return trips.
- Who may view rates and who may change them.
