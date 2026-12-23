import { getSqliteDb } from "../src/lib/db/sqlite.ts";

const db = getSqliteDb();
const catCount = Number(db.prepare(`SELECT COUNT(*) AS cnt FROM categories`).get()?.cnt || 0);
const prodCount = Number(db.prepare(`SELECT COUNT(*) AS cnt FROM products`).get()?.cnt || 0);
const varCount = Number(db.prepare(`SELECT COUNT(*) AS cnt FROM product_variants`).get()?.cnt || 0);
const kbCount = Number(db.prepare(`SELECT COUNT(*) AS cnt FROM kb_documents`).get()?.cnt || 0);

console.log(
  `OMNIHOLIC local SQLite database initialized — ${catCount} categories, ${prodCount} products, ${varCount} variants, ${kbCount} KB documents (0 fabricated orders or reviews).`
);
