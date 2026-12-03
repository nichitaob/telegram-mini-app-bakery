// The bakery's menu. Shared by the app and the server: the server recalculates every order from
// this file, so a price edited in the browser never reaches the till.

export type Lang = "ro" | "en";
export type Text = Record<Lang, string>;
export const tr = (t: Text, lang: Lang) => t[lang] ?? t.ro;

export interface Option {
  id: string;
  name: Text;
  extra: number; // added to the base price, MDL
}

export interface Item {
  id: string;
  category: string;
  name: Text;
  note: Text;
  price: number;
  options?: Option[]; // pick one; the first is the default
  soldOutAfter?: string; // "HH:MM": usually gone by then
}

export const categories: { id: string; name: Text }[] = [
  { id: "bread", name: { ro: "Pâine", en: "Bread" } },
  { id: "pastry", name: { ro: "Patiserie", en: "Pastries" } },
  { id: "coffee", name: { ro: "Cafea", en: "Coffee" } },
  { id: "other", name: { ro: "Altele", en: "Other" } },
];

const sizes: Option[] = [
  { id: "s", name: { ro: "250 ml", en: "250 ml" }, extra: 0 },
  { id: "l", name: { ro: "350 ml", en: "350 ml" }, extra: 8 },
];

const none = { ro: "", en: "" };

export const items: Item[] = [
  { id: "sour", category: "bread", name: { ro: "Pâine cu maia", en: "Sourdough loaf" }, note: { ro: "Grâu și secară, 800 g, coaptă la 6 dimineața", en: "Wheat and rye, 800 g, baked at 6 am" }, price: 42, soldOutAfter: "13:00" },
  { id: "rye", category: "bread", name: { ro: "Pâine de secară cu chimen", en: "Rye bread with caraway" }, note: { ro: "100% secară, 700 g, densă și acrișoară", en: "100% rye, 700 g, dense and tangy" }, price: 46 },
  { id: "bagel", category: "bread", name: { ro: "Covrigi cu susan", en: "Sesame bagels" }, note: { ro: "Trei bucăți, din aluat fiert", en: "Three, boiled before baking" }, price: 24 },
  { id: "bag", category: "bread", name: { ro: "Baghetă", en: "Baguette" }, note: { ro: "Crustă subțire, coaptă de două ori pe zi", en: "Thin crust, baked twice a day" }, price: 22 },
  { id: "plac", category: "pastry", name: { ro: "Plăcintă cu brânză", en: "Cheese plăcintă" }, note: { ro: "Brânză de vaci și mărar, aluat întins", en: "Cottage cheese and dill, stretched dough" }, price: 28 },
  { id: "plac-v", category: "pastry", name: { ro: "Plăcintă cu varză", en: "Cabbage plăcintă" }, note: { ro: "Varză călită cu piper negru", en: "Braised cabbage, black pepper" }, price: 25 },
  { id: "crois", category: "pastry", name: { ro: "Croissant cu unt", en: "Butter croissant" }, note: { ro: "Unt 82%, trei zile de la aluat la cuptor", en: "82% butter, three days from dough to oven" }, price: 32, soldOutAfter: "11:00" },
  { id: "cinn", category: "pastry", name: { ro: "Melc cu scorțișoară", en: "Cinnamon roll" }, note: { ro: "Cu glazură de cremă de brânză", en: "With cream cheese frosting" }, price: 34 },
  { id: "esp", category: "coffee", name: { ro: "Espresso", en: "Espresso" }, note: { ro: "Boabe din Etiopia, prăjite în Chișinău", en: "Ethiopian beans, roasted in Chișinău" }, price: 22 },
  { id: "flat", category: "coffee", name: { ro: "Flat white", en: "Flat white" }, note: { ro: "Dublu espresso, lapte catifelat", en: "Double espresso, silky milk" }, price: 36, options: sizes },
  { id: "cap", category: "coffee", name: { ro: "Cappuccino", en: "Cappuccino" }, note: none, price: 32, options: sizes },
  { id: "oat", category: "coffee", name: { ro: "Latte cu lapte de ovăz", en: "Oat milk latte" }, note: none, price: 40, options: sizes },
  { id: "comp", category: "other", name: { ro: "Compot de vișine", en: "Sour cherry compote" }, note: { ro: "Fiert la noi, 0,5 l", en: "Made here, 0.5 l" }, price: 20 },
  { id: "jam", category: "other", name: { ro: "Dulceață de caise", en: "Apricot jam" }, note: { ro: "Borcan de 250 g", en: "250 g jar" }, price: 65 },
];

export const itemById = (id: string) => items.find((i) => i.id === id);

export const shop = {
  name: "Brutăria Grâu",
  address: "str. Bănulescu-Bodoni 14, Chișinău",
  opens: "07:30",
  closes: "20:00",
  prepMinutes: 15, // the earliest pickup is now + this
};

/** Interface strings. */
export const ui = {
  ro: {
    until: "azi până la", hint: "Comanzi acum, ridici fără coadă. Plata la tejghea.", categories: "Categorii",
    soldOut: (t: string) => `De obicei se termină până la ${t}`, add: "Adaugă", inCart: (n: number) => `${n} în coș`,
    cart: (n: number, sum: number) => `Coșul · ${n} ${n === 1 ? "produs" : "produse"} · ${sum} lei`,
    order: (sum: number) => `Comandă · ${sum} lei`, yourOrder: "Comanda ta", emptyCart: "Coșul e gol", backToMenu: "Înapoi la meniu",
    menu: "‹ Meniu", when: "Când treci?", pickupGroup: "Ora ridicării", closed: (t: string) => `Azi nu mai primim comenzi. Deschidem mâine la ${t}.`,
    note: "Notă pentru brutar", notePh: "De exemplu: feliați pâinea", total: "Total, plata la ridicare", sending: "Se trimite…",
    slotGone: "Ora aleasă nu mai e disponibilă, alege alta.", failed: "Comanda nu a plecat. Încearcă din nou peste un minut.",
    waiting: (t: string) => `Te așteptăm la ${t}`, done: (addr: string, sum: number) => `${addr}. Plătești ${sum} lei la tejghea. Îți scriem în chat când comanda e gata.`,
    close: "Închide", again: "Comandă nouă", lessOne: "Scoate un", oneMore: "Încă un", lei: "lei",
  },
  en: {
    until: "open today until", hint: "Order now, pick up without queueing. Pay at the counter.", categories: "Categories",
    soldOut: (t: string) => `Usually sold out by ${t}`, add: "Add", inCart: (n: number) => `${n} in cart`,
    cart: (n: number, sum: number) => `Cart · ${n} ${n === 1 ? "item" : "items"} · ${sum} lei`,
    order: (sum: number) => `Place order · ${sum} lei`, yourOrder: "Your order", emptyCart: "Your cart is empty", backToMenu: "Back to the menu",
    menu: "‹ Menu", when: "When will you come?", pickupGroup: "Pickup time", closed: (t: string) => `We're not taking more orders today. We open tomorrow at ${t}.`,
    note: "Note for the baker", notePh: "For example: please slice the bread", total: "Total, pay at pickup", sending: "Sending…",
    slotGone: "That time is no longer available, please pick another.", failed: "The order didn't go through. Please try again in a minute.",
    waiting: (t: string) => `See you at ${t}`, done: (addr: string, sum: number) => `${addr}. You pay ${sum} lei at the counter. We'll message you here when it's ready.`,
    close: "Close", again: "New order", lessOne: "One less", oneMore: "One more", lei: "lei",
  },
};
