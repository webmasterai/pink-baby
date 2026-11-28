import { parseProductDescription } from "../lib/product-content.ts";

const raw =
  'Air goes into baby\'s tummy into the bottle while your baby feeds. <img style="width:125px ! important margin-top:26px " src="';
const p = parseProductDescription(raw);
console.log(p.plain);
console.log("hasFrag", /img\s+style|margin-top|src\s*=/i.test(p.plain));
