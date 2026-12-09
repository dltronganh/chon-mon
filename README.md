# Chọn món nhanh

A small web page for ordering together at a restaurant: everyone opens the link on their phone,
types their name, taps dishes, and sends. The "Đơn chung" tab shows the whole table's order by dish
(to read to the waiter) and by person (to split the bill).

- No build step: plain HTML, CSS and JavaScript.
- The menu lives in `data/menu.js` as `[name, price, optional choices]`.
- Shared orders are stored in a Google Sheet through a small Apps Script web app
  (`apps_script/Code.gs`). Put its `/exec` address in `js/config.js`. Without it the page still works
  and each person can copy their order into a group chat.

Run locally: serve the folder with any static server and open `index.html`.

Licence: MIT for the code (see `LICENSE`). Dish names and prices are copied from the restaurant's
printed menu for convenience and may change; prices exclude VAT.
