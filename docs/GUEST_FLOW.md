# Guest page and staff Guest Flow

## What works
- Guest page: `site/guest/index.html` (published at `<site>/guest/`). Staff screen shows its QR code and link.
- Dine-in: one tap picks the party (bands 1–2, 3–4, 5–6; one, two or three tables), ticket, groups and people ahead, place in line, waiting chairs, drink order while waiting, assigned tables.
- Switch to takeaway: a quiet link, only with 3 or more groups ahead, asks once. Staff have no switch button. Whether staff want it at all is unconfirmed.
- One tap seating: the next group that fits is seated by itself when a table frees or a group arrives. A group passed twice because it needs more tables gets the next ones held for it.
- "Didn't come" sends a seated group to the back of the queue and seats the next one.
- Takeaway: one staff tap marks it ready; the guest taps "I have collected it" (staff can also tap "Collected").
- Larger parties are stored as two-seat parts sharing one ticket; tables given need not be next to each other. Parties over 6 are not accepted.
- Takeaway: check in and order, preparing, ready, collected.
- Staff screen: tables at the top ("Table free"), one "Order done" per ticket, tap an item to print a ticket, three queues, simulated Swiggy/Zomato entry.
- All of it changes the app's one state, so dashboard counts and the 3D people follow.

## Limit: one browser only
GitHub Pages is static. Guest page and staff screen talk over `BroadcastChannel`, which only reaches **tabs of the same browser on the same device**. A phone that scans the QR opens the page and sees "Waiting for the café screen". The staff app must be open. The guest keeps only its ticket id (per tab). Demo-mode state is in memory: reloading the staff tab clears the queue.

Nothing here is live café data and there is no POS, Swiggy or Zomato connection. The menu list is sample data.

## For a real QR deployment (not built, no backend is configured)
- A shared store with live updates (for example Supabase or Firebase) holding tickets, orders and table state.
- Server-side rules: a guest can create and read only their own ticket; only authenticated staff can assign tables or change order status.
- Staff sign-in, rate limits on check-in, unguessable ticket ids, and a data-retention rule.
- The server, not a staff browser tab, as the authority; payment and platform integrations are separate work.

## Source of the staff workflow
"Till or Swiggy/Zomato order prints a ticket, staff prepare, pack, hand off" comes from the project owner's brief. It could **not** be verified from the interview transcripts (garbled; no mention found), so do not quote it as interview evidence.

## Sales page
Default view is **simulated**: orders placed in the app, priced from the menu, labelled as not real takings. A second view shows only a CSV the manager imports (columns: time, order, type, amount, status, items). No POS link. Gross = all sales before refunds; average bill = paid sales / paid orders. Records stay in that browser. The two are never mixed.

## Menu
`data/menu.json`, transcribed from the owner's coffee, sandwich and dessert boards (sandwiches in 2 and 4 pieces). Check prices at the till.

## Real time business
Service period menu on Live Cafe. Plays the same simulated orders Sales shows as the India clock reaches them: drinks ready after 5 min, tables free after 20, waiting groups leave after 25. Open 09:00 to 01:00 (the cafe's published hours); outside that the floor is empty and the 3D view says Closed. Busy hours per weekday are Google Maps popular times, noted by hand on 2026-12-01 (not a live feed); orders per hour are our estimate.  Choosing another period or Resume day switches it off.

## Ordering
Guest page and till share one list (`src/ops/picker.js`): menu sections as tabs, "+" to add, 2 or 4 pieces on one row, a cart, then one ticket for everything.
