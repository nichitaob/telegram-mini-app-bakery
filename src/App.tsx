import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState } from "react";

import { cartReducer, count, linePrice, pickupSlots, total, type Line } from "./cart.ts";
import { categories, itemById, items, shop, tr, ui, type Item, type Lang } from "./menu.ts";
import * as tg from "./telegram.ts";

const STATIC = import.meta.env.VITE_STATIC === "1";

type Screen = { name: "menu" } | { name: "cart" } | { name: "done"; id: number; pickup: string; total: number };

const LangCtx = createContext<Lang>("ro");
const useLang = () => {
  const lang = useContext(LangCtx);
  return { lang, t: ui[lang] };
};

function startLang(): Lang {
  try {
    const saved = localStorage.getItem("lang");
    if (saved === "ro" || saved === "en") return saved;
  } catch { /* private mode */ }
  const code = tg.languageCode() || navigator.language;
  return /^(ro|mo|ru|uk)/i.test(code) ? "ro" : "en";
}

// "?t=10:05" lets a browser demo pretend it is morning; inside Telegram the real clock is used
const nowMinutes = () => {
  const fake = !tg.insideTelegram && new URLSearchParams(location.search).get("t");
  if (fake && /^\d\d:\d\d$/.test(fake)) return Number(fake.slice(0, 2)) * 60 + Number(fake.slice(3));
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};

export function App() {
  const [lang, setLang] = useState<Lang>(startLang);
  const [lines, dispatch] = useReducer(cartReducer, [], () => {
    try {
      return JSON.parse(sessionStorage.getItem("cart") ?? "[]") as Line[];
    } catch {
      return [];
    }
  });
  const [screen, setScreen] = useState<Screen>({ name: "menu" });
  const [picking, setPicking] = useState<Item | null>(null);

  useEffect(() => sessionStorage.setItem("cart", JSON.stringify(lines)), [lines]);
  useEffect(() => {
    document.documentElement.lang = lang;
    try { localStorage.setItem("lang", lang); } catch { /* ignore */ }
  }, [lang]);

  const add = (item: Item, optionId?: string) => {
    if (item.options && !optionId) return setPicking(item);
    tg.haptic.tap();
    dispatch({ type: "add", itemId: item.id, optionId });
  };

  let body;
  if (screen.name === "done") body = <Done {...screen} />;
  else if (screen.name === "cart") {
    body = (
      <Cart
        lines={lines}
        dispatch={dispatch}
        onBack={() => setScreen({ name: "menu" })}
        onDone={(id, pickup, sum) => {
          dispatch({ type: "clear" });
          setScreen({ name: "done", id, pickup, total: sum });
        }}
      />
    );
  } else {
    body = (
      <>
        <Menu lines={lines} add={add} remove={(id, opt) => dispatch({ type: "remove", itemId: id, optionId: opt })}
          onCart={() => setScreen({ name: "cart" })} onLang={() => setLang(lang === "ro" ? "en" : "ro")} />
        {picking && (
          <OptionSheet item={picking} onPick={(opt) => { add(picking, opt); setPicking(null); }} onClose={() => setPicking(null)} />
        )}
      </>
    );
  }
  return <LangCtx.Provider value={lang}>{body}</LangCtx.Provider>;
}

function Menu({ lines, add, remove, onCart, onLang }: {
  lines: Line[];
  add: (i: Item, opt?: string) => void;
  remove: (id: string, opt?: string) => void;
  onCart: () => void;
  onLang: () => void;
}) {
  const { lang, t } = useLang();
  const [active, setActive] = useState(categories[0].id);
  const sections = useRef<Record<string, HTMLElement | null>>({});
  const n = count(lines);
  const sum = total(lines);
  const label = n ? t.cart(n, sum) : null;

  useEffect(() => tg.mainButton(label, onCart), [label, onCart]);
  useEffect(() => tg.backButton(null), []);

  // highlight the category whose section is at the top while scrolling
  useEffect(() => {
    const io = new IntersectionObserver((entries) => {
      const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (top) setActive(top.target.id);
    }, { rootMargin: "-56px 0px -70% 0px" });
    Object.values(sections.current).forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  const qtyOf = (id: string) => lines.filter((l) => l.itemId === id).reduce((s, l) => s + l.qty, 0);

  return (
    <main className="menu">
      <header className="shop">
        <div className="shop-top">
          <h1>{shop.name}</h1>
          <button className="lang" onClick={onLang} aria-label={lang === "ro" ? "Switch to English" : "Schimbă în română"}>{lang === "ro" ? "EN" : "RO"}</button>
        </div>
        <p>{shop.address} · {t.until} {shop.closes}</p>
        <p className="hint">{t.hint}</p>
      </header>

      <nav className="tabs" aria-label={t.categories}>
        {categories.map((c) => (
          <button key={c.id} className={c.id === active ? "on" : ""}
            onClick={() => sections.current[c.id]?.scrollIntoView({ behavior: "smooth" })}>{tr(c.name, lang)}</button>
        ))}
      </nav>

      {categories.map((c) => (
        <section key={c.id} id={c.id} ref={(el) => { sections.current[c.id] = el; }}>
          <h2>{tr(c.name, lang)}</h2>
          {items.filter((i) => i.category === c.id).map((item) => {
            const q = qtyOf(item.id);
            const name = tr(item.name, lang);
            return (
              <article key={item.id} className="item">
                <div>
                  <h3>{name}</h3>
                  {tr(item.note, lang) && <p>{tr(item.note, lang)}</p>}
                  {item.soldOutAfter && <p className="warn">{t.soldOut(item.soldOutAfter)}</p>}
                </div>
                <div className="buy">
                  <span className="price">{item.price} {t.lei}</span>
                  {q === 0 || item.options ? (
                    <button className="add" onClick={() => add(item)} aria-label={`${t.add}: ${name}`}>{q ? t.inCart(q) : t.add}</button>
                  ) : (
                    <Stepper qty={q} onMinus={() => remove(item.id)} onPlus={() => add(item)} name={name} />
                  )}
                </div>
              </article>
            );
          })}
        </section>
      ))}

      {!tg.insideTelegram && label && <button className="fallback-main" onClick={onCart}>{label}</button>}
    </main>
  );
}

function Stepper({ qty, onMinus, onPlus, name }: { qty: number; onMinus: () => void; onPlus: () => void; name: string }) {
  const { t } = useLang();
  return (
    <span className="stepper">
      <button onClick={onMinus} aria-label={`${t.lessOne}: ${name}`}>−</button>
      <output>{qty}</output>
      <button onClick={onPlus} aria-label={`${t.oneMore}: ${name}`}>+</button>
    </span>
  );
}

function OptionSheet({ item, onPick, onClose }: { item: Item; onPick: (opt: string) => void; onClose: () => void }) {
  const { lang, t } = useLang();
  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label={tr(item.name, lang)} onClick={(e) => e.stopPropagation()}>
        <h3>{tr(item.name, lang)}</h3>
        {item.options!.map((o) => (
          <button key={o.id} className="opt" onClick={() => onPick(o.id)}>
            <span>{tr(o.name, lang)}</span><span>{item.price + o.extra} {t.lei}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Cart({ lines, dispatch, onBack, onDone }: {
  lines: Line[];
  dispatch: React.Dispatch<Parameters<typeof cartReducer>[1]>;
  onBack: () => void;
  onDone: (id: number, pickup: string, sum: number) => void;
}) {
  const { lang, t } = useLang();
  const slots = useMemo(() => pickupSlots(nowMinutes()), []);
  const [pickup, setPickup] = useState(slots[0] ?? "");
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const sum = total(lines);

  const submit = async () => {
    if (busy || !lines.length || !pickup) return;
    setBusy(true);
    try {
      if (STATIC) {
        // static web build (GitHub Pages): no server behind it, so the order is confirmed locally
        tg.haptic.ok();
        onDone(1000 + Math.floor(Math.random() * 9000), pickup, sum);
        return;
      }
      const r = await fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ initData: tg.initData(), lines, pickup, comment, lang }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error ?? r.status);
      tg.haptic.ok();
      onDone(data.id, data.pickup, data.total);
    } catch (e) {
      tg.haptic.fail();
      tg.alert(String(e).includes("pickup") ? t.slotGone : t.failed);
    } finally {
      setBusy(false);
    }
  };

  const label = lines.length && pickup ? t.order(sum) : null;
  useEffect(() => tg.mainButton(label, submit, busy));
  useEffect(() => tg.backButton(onBack), [onBack]);

  if (!lines.length) {
    return (
      <main className="cart empty">
        <h1>{t.emptyCart}</h1>
        <button className="link" onClick={onBack}>{t.backToMenu}</button>
      </main>
    );
  }

  return (
    <main className="cart">
      {!tg.insideTelegram && <button className="link back" onClick={onBack}>{t.menu}</button>}
      <h1>{t.yourOrder}</h1>
      <ul className="lines">
        {lines.map((l) => {
          const item = itemById(l.itemId)!;
          const opt = item.options?.find((o) => o.id === l.optionId);
          return (
            <li key={l.itemId + (l.optionId ?? "")}>
              <span className="ln">{tr(item.name, lang)}{opt && <small>{tr(opt.name, lang)}</small>}</span>
              <Stepper qty={l.qty} name={tr(item.name, lang)}
                onMinus={() => dispatch({ type: "remove", itemId: l.itemId, optionId: l.optionId })}
                onPlus={() => dispatch({ type: "add", itemId: l.itemId, optionId: l.optionId })} />
              <span className="lp">{linePrice(l)} {t.lei}</span>
            </li>
          );
        })}
      </ul>

      <h2>{t.when}</h2>
      {slots.length ? (
        <div className="slots" role="radiogroup" aria-label={t.pickupGroup}>
          {slots.slice(0, 16).map((s) => (
            <button key={s} role="radio" aria-checked={s === pickup} className={s === pickup ? "on" : ""} onClick={() => setPickup(s)}>{s}</button>
          ))}
        </div>
      ) : (
        <p className="warn">{t.closed(shop.opens)}</p>
      )}

      <label className="comment">{t.note}
        <textarea value={comment} maxLength={200} rows={2} placeholder={t.notePh} onChange={(e) => setComment(e.target.value)} />
      </label>

      <p className="sum"><span>{t.total}</span><b>{sum} {t.lei}</b></p>
      {!tg.insideTelegram && label && <button className="fallback-main" disabled={busy} onClick={submit}>{busy ? t.sending : label}</button>}
    </main>
  );
}

function Done({ id, pickup, total: sum }: { id: number; pickup: string; total: number }) {
  const { t } = useLang();
  useEffect(() => tg.mainButton(t.close, tg.close), [t]);
  useEffect(() => tg.backButton(null), []);
  return (
    <main className="done">
      <p className="num">#{id}</p>
      <h1>{t.waiting(pickup)}</h1>
      <p>{t.done(shop.address, sum)}</p>
      {!tg.insideTelegram && <button className="fallback-main" onClick={tg.close}>{t.again}</button>}
    </main>
  );
}
