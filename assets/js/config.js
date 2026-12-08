/* =====================================================================
   MOKSH STUDIO — STORE SETTINGS
   Everything the client may want to change lives in this one file.
   Values marked  // CONFIRM  are sensible defaults that the client
   must confirm before going live.
   ===================================================================== */
window.CONFIG = {
  brand: {
    name: "Moksh Studio",
    tagline: "Bespoke Fashion Studio · Bengaluru",
    instagram: "mokshstudio_blr",
    threads: "mokshstudio_blr",
    whatsapp: "919035027177",        // country code + number, digits only
    phoneDisplay: "+91 90350 27177",
    email: "",                       // CONFIRM: e.g. "hello@mokshstudio.in" (Razorpay needs a support email)
    wordmark: "ṃōkṣḥ",              // logo lettering, as on the studio's own posters
  },

  // Footer credit for the agency that built the site. Set text to "" to hide it.
  credit: { text: "Website by Unmade", url: "" },

  // Shows a slim "preview" notice while the catalogue is still sample data.
  // Set to false once real products, prices and photos are in products.js.
  demoMode: false,

  announcement: "Visit us at #4 Commercial Street, Bengaluru · Custom orders open · Pan-India shipping",

  // Latest posts, shown in the homepage strip (images/instagram/1-6.jpg in the same order)
  instagramPosts: [
    "https://www.instagram.com/p/DfmFufXKszS/",
    "https://www.instagram.com/p/Dejr0ZPH3bb/",
    "https://www.instagram.com/p/DehTLhFn18r/",
    "https://www.instagram.com/p/DeeetPen3wj/",
    "https://www.instagram.com/p/DeZVZSSH021/",
    "https://www.instagram.com/p/DeWyoyTn9r7/",
  ],

  store: {
    // CONFIRM: the client's studio address. The map and directions use it.
    address: "#4 Commercial Street, Bengaluru, Karnataka",   // from the studio's own Instagram poster. CONFIRM full address + PIN
    area: "Bengaluru, Karnataka",
    hours: "",                       // CONFIRM: e.g. "Mon–Sun · 11 am – 9 pm" (hidden while empty)
    mapQuery: "4 Commercial Street, Bengaluru",                    // optional: exact Google Maps search text / plus code; falls back to address
  },

  payments: {
    // Razorpay: paste the LIVE Key ID from Razorpay Dashboard → Settings → API Keys.
    // Leave empty and online payment shows as "coming soon"; COD still works.
    razorpayKeyId: "",               // e.g. "rzp_live_XXXXXXXXXXXXXX"
    cod: {
      enabled: true,
      fee: 49,                       // CONFIRM: COD handling charge in ₹ (0 for none)
      maxOrderValue: 10000,          // CONFIRM: COD not offered above this order total
      allowForCustomFit: false,      // made-to-measure pieces need online payment / advance
    },
  },

  shipping: {
    flatFee: 99,                     // CONFIRM
    freeAbove: 2999,                 // CONFIRM: free shipping threshold
    readyDispatch: "Dispatched in 3–5 working days",
    customDispatch: "Made to order in 10–15 working days",
    customFitFee: 500,               // CONFIRM: extra for made-to-measure on ready designs
  },

  orders: {
    // Optional: a Google Apps Script web-app URL that appends each order to a Google Sheet.
    // See SETUP.md → "Receive orders in Google Sheets". Leave empty to use WhatsApp only.
    webhookUrl: "",
    prefix: "MS",
  },

  // Marketplace storefronts. Any link left empty is hidden on the site.
  marketplaces: {
    amazon: "",
    flipkart: "",
    myntra: "",
    meesho: "",
    ajio: "",
  },
};
