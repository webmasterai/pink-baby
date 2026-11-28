import { getDb } from "../lib/db.ts";

const rows = getDb()
  .prepare(
    `SELECT id, product_id AS productId, author_name AS authorName, status,
            substr(body, 1, 60) AS bodyPreview, created_at AS createdAt
     FROM reviews
     ORDER BY created_at DESC
     LIMIT 15`,
  )
  .all();

console.log(JSON.stringify(rows, null, 2));
console.log("count", rows.length);
