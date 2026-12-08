/* =====================================================================
   PRODUCT CATALOGUE: real pieces from instagram.com/mokshstudio_blr
   Descriptions only state what is visible in the photos.

   PRICES: `price: null` shows "Price on request" with a WhatsApp enquiry
   button. Enter a number (in ₹) to turn on Add to bag, Razorpay and COD
   for that piece. `mrp` is an optional strike-through price.

   Photos live in /images/products/<id>-1.jpg, <id>-2.jpg … and `photos` says
   how many there are. With 2 or more, photo 2 shows on hover and the
   product page gets thumbnails.

   Fields
     id        unique, url-safe (product.html?id=…)
     cat       gown | lehenga | saree
     sizes     ready sizes; customFit:true adds "Made to measure"
     tag       optional badge
     photos    number of photos in /images/products (default 1)
     ig        link to the Instagram post
   ===================================================================== */
window.CATEGORIES = [
  { id: "gown",    name: "Gowns",            short: "Gowns",    blurb: "Bridal, party & beauty pageant gowns" },
  { id: "lehenga", name: "Lehengas & Sets",  short: "Lehengas", blurb: "Lehengas, corset sets & coordinated looks" },
  { id: "saree",   name: "Sarees & Blouses", short: "Sarees",   blurb: "Pre-draped sarees & designer blouses" },
];

const SIZES = ["XS", "S", "M", "L", "XL", "XXL"];

window.PRODUCTS = [
  {
    id: "teal-off-shoulder-lace-gown", cat: "gown", tag: "New",
    name: "Teal Off-Shoulder Lace Gown", price: null,
    fabric: "Tulle with embroidered lace appliqué", tone: "#1f5a58",
    desc: "A teal gown with a crossover off-shoulder neckline and lace appliqué that trails from the bodice down the full tulle skirt.",
    details: ["Off-shoulder crossover neckline", "Lace appliqué bodice and skirt", "Full, floor-length tulle skirt"],
    sizes: SIZES, customFit: true, photos: 1, images: [], ig: "https://www.instagram.com/p/Dejr0ZPH3bb/",
  },
  {
    id: "royal-blue-floral-cape-gown", cat: "gown",
    name: "Royal Blue Floral Cape-Sleeve Gown", price: null,
    fabric: "Tulle with 3D floral appliqué", tone: "#1f4fa8",
    desc: "A royal blue tulle gown with sheer flutter cape sleeves, white 3D flowers across the bodice and a satin tie at the waist.",
    details: ["Sheer cape sleeves", "3D floral appliqué bodice", "Satin waist tie", "Full tulle skirt"],
    sizes: SIZES, customFit: true, photos: 1, images: [], ig: "https://www.instagram.com/p/DeeetPen3wj/",
  },
  {
    id: "teal-sequin-tiered-ball-gown", cat: "gown", tag: "Party",
    name: "Teal Sequin Tiered Ball Gown", price: null,
    fabric: "Sequin bodice with layered tulle", tone: "#1d4f63",
    desc: "A strapless teal ball gown with a sequinned bodice and peplum over three tiers of tulle. Made for receptions and pageant evenings.",
    details: ["Strapless sweetheart bodice", "Sequinned peplum", "Three-tier tulle skirt"],
    sizes: SIZES, customFit: true, photos: 1, images: [], ig: "https://www.instagram.com/p/DeTyObqHygH/",
  },
  {
    id: "ivory-ruffle-drape-lehenga", cat: "lehenga", tag: "Bridal",
    name: "Ivory Ruffle-Drape Lehenga Set", price: null,
    fabric: "Thread-embroidered lehenga with ruffled tulle drape", tone: "#ece6db",
    desc: "An ivory lehenga set with all-over tonal embroidery, a structured corset-style blouse and a cascading ruffled drape over one shoulder.",
    details: ["Corset-style embroidered blouse", "All-over embroidered lehenga", "Attached ruffle drape"],
    sizes: SIZES, customFit: true, photos: 1, images: [], ig: "https://www.instagram.com/p/DeZVZSSH021/",
  },
  {
    id: "haldi-yellow-corset-lehenga", cat: "lehenga", tag: "Festive",
    name: "Haldi Yellow Corset Lehenga", price: null,
    fabric: "Brocade corset & lehenga, embroidered dupatta", tone: "#d9a521",
    desc: "A mustard-yellow brocade corset top and lehenga paired with a hot-pink dupatta with zari motifs and a scalloped border. Perfect for haldi and mehendi.",
    details: ["Strappy brocade corset top", "Brocade lehenga", "Pink dupatta with zari motifs & scalloped edge"],
    sizes: SIZES, customFit: true, photos: 1, images: [], ig: "https://www.instagram.com/p/DehTLhFn18r/",
  },
  {
    id: "orange-lehenga-ivory-blouse", cat: "lehenga",
    name: "Orange Lehenga with Ivory Blouse", price: null,
    fabric: "Flowing lehenga, embroidered ivory blouse", tone: "#d9581f",
    desc: "A bright orange flared lehenga and matching dupatta with silver motifs, paired with a textured ivory square-neck blouse.",
    details: ["Square-neck embroidered ivory blouse", "Flared orange lehenga", "Dupatta with silver motifs and border"],
    sizes: SIZES, customFit: true, photos: 1, images: [], ig: "https://www.instagram.com/p/DeWyoyTn9r7/",
  },
  {
    id: "red-pre-draped-saree-set", cat: "saree", tag: "Bestseller",
    name: "Red Pre-Draped Saree & Embroidered Blouse", price: null,
    fabric: "Pre-draped saree with embroidered border; hand-embellished blouse", tone: "#a3141f",
    desc: "A red pre-draped saree with an embroidered scalloped border, paired with a heavily embellished sleeveless blouse with a tasselled hem.",
    details: ["Pre-draped: ready to wear in minutes", "Embroidered scalloped border", "Embellished blouse with tassel hem"],
    sizes: SIZES, customFit: true, photos: 1, images: [], ig: "https://www.instagram.com/p/Deb8NKKn-3Y/",
  },
];
