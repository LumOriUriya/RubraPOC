// RUBRA: a fictional cold-press juice brand built around the pomegranate (Lumou sector demo). No address, no phone number.
// "LumOU DB" (Supabase). The anon key is public by design; RLS lets anon read available products and insert orders only.
window.DB = {
  url: "https://hjlxuihsfsmnypzvrpwr.supabase.co",
  key: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhqbHh1aWhzZnNtbnlwenZycHdyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzMTUwMjMsImV4cCI6MjExMTg5MTAyM30.Y1mDdNGX3MtqXDED7kO2zLrP9juIHU2zxB2YaG1a4V4",
  schema: "rubra",
};

// Contact for the accessibility statement and privacy page. A placeholder is never shown.
window.SITE = { email: "hello@example.com", a11yChecked: "2026-12-18" };
window.isPlaceholder = (s) => !s || /example|sample|placeholder|test@|הדוגמה|примерн|المثال/i.test(String(s));

// Fallback for rubra.products (the site works before setup.sql is run). colour = the card's field, ink = its text (AA checked).
const L = (en, he, ru, ar) => ({ en, he, ru, ar });
window.PRODUCTS = [
  { slug: "pomegranate", sort: 1, price: 24, volume: 330, colour: "#9E1B32", ink: "#F4ECE6", image: "img/g3-1920.webp", available: true,
    name: L("Pomegranate", "רימון", "Гранат", "رمّان"), notes: L("Pomegranate, nothing else", "רימון, ותו לא", "Только гранат", "رمّان، ولا شيء غيره") },
  { slug: "beet-ginger", sort: 2, price: 24, volume: 330, colour: "#5A0F2E", ink: "#F4ECE6", available: true,
    name: L("Beet & ginger", "סלק וג׳ינג׳ר", "Свёкла и имбирь", "شمندر وزنجبيل"), notes: L("Beetroot, apple, ginger, lemon", "סלק, תפוח, ג׳ינג׳ר, לימון", "Свёкла, яблоко, имбирь, лимон", "شمندر، تفاح، زنجبيل، ليمون") },
  { slug: "blood-orange", sort: 3, price: 24, volume: 330, colour: "#E0602F", ink: "#0A0607", available: true,
    name: L("Blood orange", "תפוז דם", "Красный апельсин", "برتقال دموي"), notes: L("Blood orange, a little lime", "תפוז דם, מעט ליים", "Красный апельсин, немного лайма", "برتقال دموي وقليل من الليم") },
  { slug: "watermelon-mint", sort: 4, price: 24, volume: 330, colour: "#E8667A", ink: "#0A0607", available: true,
    name: L("Watermelon mint", "אבטיח ונענע", "Арбуз и мята", "بطيخ ونعناع"), notes: L("Watermelon, mint leaves, lime", "אבטיח, עלי נענע, ליים", "Арбуз, листья мяты, лайм", "بطيخ، أوراق نعناع، ليم") },
  { slug: "green", sort: 5, price: 24, volume: 330, colour: "#2F4A1E", ink: "#F4ECE6", available: true,
    name: L("Green", "ירוק", "Зелёный", "أخضر"), notes: L("Cucumber, celery, spinach, apple, lemon", "מלפפון, סלרי, תרד, תפוח, לימון", "Огурец, сельдерей, шпинат, яблоко, лимон", "خيار، كرفس، سبانخ، تفاح، ليمون") },
];

// Cleanse plans. The same six bottles each day, in this order (a real sequence).
window.PLANS = [
  { id: "day1", days: 1, bottles: 6, price: 130 },
  { id: "day3", days: 3, bottles: 18, price: 360 },
];
window.DAY = [
  { time: "08:00", slug: "green" },
  { time: "10:30", slug: "blood-orange" },
  { time: "13:00", slug: "pomegranate" },
  { time: "15:30", slug: "beet-ginger" },
  { time: "18:00", slug: "watermelon-mint" },
  { time: "20:00", slug: "pomegranate" },
];

// Scroll film. Clips: 121 frames each (24 fps), in sprite atlases of 8 (film/d 1920x1080, film/m 608x1080 with the phone framing baked in).
// Section 420vh desktop / 360vh phone. Timeline: hold1, k1, hold2, k2, hold3; the holds are fixed, the clips share the rest.
// subj: the subject box of each still (share of the frame: x0, y0, x1, y1), measured from its matte by tools/assets.py.
// The desktop camera fits each subject beside the headline column (never behind it), and its frame edges melt into black.
window.FILM = {
  frames: 121,
  hold: { d: 30, m: 28 },  // short holds: most of the scroll is moving footage; the holds themselves loop live video
  subj: { 1: [0.30, 0.10, 0.70, 0.84], 2: [0.15, 0.04, 0.82, 0.95], 3: [0.24, 0.06, 0.78, 0.92] },
  // phone: where the outline word sits in the 9:16 picture box (x, y): high, so the crown, the burst or the bottle neck cuts through it
  mword: { 1: [0.5, 0.2], 2: [0.5, 0.21], 3: [0.5, 0.22] },
};
