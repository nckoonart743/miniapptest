/* DragonCash, Telegram Mini App */
(function () {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  /* ---------- Telegram bridge ---------- */
  const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
  if (tg) {
    try {
      tg.ready();
      tg.expand();
      tg.setHeaderColor && tg.setHeaderColor("#08070A");
      tg.setBackgroundColor && tg.setBackgroundColor("#08070A");
    } catch (e) {}
  }

  /* ---------- Where customers go next ---------- */
  const VERDANT_URL = "https://verdantrisk.com";
  const SUPPORT_URL = "https://t.me/dragoncash_support";

  /* ---------- Data ---------- */
  const COUNTRIES = [
    { code: "PH", name: "Philippines", cities: ["Manila", "Cebu City", "Davao", "Bacolod", "Baguio"] },
    { code: "ID", name: "Indonesia", cities: ["Jakarta", "Bali (Denpasar)", "Surabaya", "Bandung", "Medan"] },
    { code: "VN", name: "Vietnam", cities: ["Ho Chi Minh City", "Hanoi", "Da Nang", "Nha Trang", "Hue"] },
    { code: "TH", name: "Thailand", cities: ["Bangkok", "Chiang Mai", "Phuket", "Pattaya", "Khon Kaen"] },
    { code: "MY", name: "Malaysia", cities: ["Kuala Lumpur", "Penang", "Johor Bahru", "Kota Kinabalu", "Kuching"] },
    { code: "IN", name: "India", cities: ["Mumbai", "Delhi", "Bengaluru", "Hyderabad", "Pune"] },
    { code: "PK", name: "Pakistan", cities: ["Karachi", "Lahore", "Islamabad", "Faisalabad", "Peshawar"] },
    { code: "BD", name: "Bangladesh", cities: ["Dhaka", "Chattogram", "Sylhet", "Khulna", "Rajshahi"] },
    { code: "LK", name: "Sri Lanka", cities: ["Colombo", "Kandy", "Galle", "Negombo", "Jaffna"] },
    { code: "KH", name: "Cambodia", cities: ["Phnom Penh", "Siem Reap", "Sihanoukville", "Battambang"] },
    { code: "NP", name: "Nepal", cities: ["Kathmandu", "Pokhara", "Lalitpur", "Biratnagar"] },
    { code: "SG", name: "Singapore", cities: ["Singapore"] },
    { code: "HK", name: "Hong Kong", cities: ["Hong Kong"] },
    { code: "JP", name: "Japan", cities: ["Tokyo", "Osaka", "Fukuoka", "Nagoya"] },
    { code: "KR", name: "South Korea", cities: ["Seoul", "Busan", "Incheon", "Daegu"] },
    { code: "CN", name: "China", cities: ["Shenzhen", "Shanghai", "Beijing", "Hangzhou"] },
    { code: "KZ", name: "Kazakhstan", cities: ["Almaty", "Astana", "Shymkent"] },
    { code: "AE", name: "United Arab Emirates", cities: ["Dubai", "Abu Dhabi", "Sharjah"] },
    { code: "TR", name: "Turkey", cities: ["Istanbul", "Antalya", "Izmir", "Ankara"] },
    { code: "GE", name: "Georgia", cities: ["Tbilisi", "Batumi", "Kutaisi"] }
  ];

  /* Only two payout options. Cash pickup pays +10%, bank transfer pays +5%. */
  const PAYOUTS = [
    { id: "cash", name: "Cash pickup", desc: "Collect at a local pickup point", icon: "C", bonus: 0.10 },
    { id: "bank", name: "Bank transfer", desc: "Straight to your bank account", icon: "B", bonus: 0.05 }
  ];

  const ASSET_FEE = { USDT: 0.008, USDC: 0.008, BTC: 0.012, ETH: 0.012 };

  /* Fallback prices in USD, used if the live price feed is unreachable. */
  const FALLBACK_PRICE = { BTC: 49900, ETH: 1594, USDT: 1, USDC: 1 };
  const COINGECKO_ID = { BTC: "bitcoin", ETH: "ethereum", USDT: "tether", USDC: "usd-coin" };
  const prices = Object.assign({}, FALLBACK_PRICE);

  const loadPrices = () => {
    const ids = Object.values(COINGECKO_ID).join(",");
    const url = "https://api.coingecko.com/api/v3/simple/price?ids=" + ids + "&vs_currencies=usd";
    fetch(url)
      .then((r) => r.json())
      .then((data) => {
        Object.keys(COINGECKO_ID).forEach((sym) => {
          const p = data[COINGECKO_ID[sym]];
          if (p && p.usd > 0) prices[sym] = p.usd;
        });
        renderCryptoAmount();
        if (state.step === 2) renderQuote();
        if (state.step === 3) renderFinal();
        if (state.step === 4) renderAml();
      })
      .catch(() => {});
  };

  /* ---------- State ---------- */
  const state = { step: 1, country: "PH", city: "Manila", asset: "USDT", amount: 1500, payout: "cash" };

  const countrySel = $("#country");
  const citySel = $("#city");

  COUNTRIES.forEach((c) => {
    const o = document.createElement("option");
    o.value = c.code; o.textContent = c.name;
    countrySel.appendChild(o);
  });

  const fillCities = (code) => {
    const c = COUNTRIES.find((x) => x.code === code);
    citySel.innerHTML = "";
    c.cities.forEach((city) => {
      const o = document.createElement("option");
      o.value = city; o.textContent = city;
      citySel.appendChild(o);
    });
    state.city = c.cities[0];
  };
  fillCities(state.country);
  countrySel.value = state.country;

  countrySel.addEventListener("change", () => { state.country = countrySel.value; fillCities(state.country); });
  citySel.addEventListener("change", () => { state.city = citySel.value; });

  $$("#assets .asset").forEach((b) => {
    b.addEventListener("click", () => {
      $$("#assets .asset").forEach((x) => x.classList.remove("on"));
      b.classList.add("on");
      state.asset = b.dataset.asset;
      renderCryptoAmount();
    });
  });

  /* ---------- Amount helpers ---------- */
  const fmt = (n) => "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtCrypto = (n) => {
    if (n >= 1) return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
    if (n >= 0.01) return n.toFixed(4);
    return n.toFixed(6);
  };
  const cryptoAmount = (usd, asset) => {
    if (asset === "USDT" || asset === "USDC") return usd; /* stablecoins are quoted 1:1 */
    return usd / (prices[asset] || 1);
  };

  const renderCryptoAmount = () => {
    const usd = Math.max(50, Number($("#amount").value) || 0);
    const el = $("#cryptoAmount");
    if (!el) return;
    el.textContent = "You send " + fmtCrypto(cryptoAmount(usd, state.asset)) + " " + state.asset;
  };

  /* ---------- Quote ---------- */
  const payoutBonusRate = () => {
    const p = PAYOUTS.find((x) => x.id === state.payout) || PAYOUTS[0];
    return p.bonus;
  };

  const computeQuote = () => {
    const amount = Math.max(50, Number(state.amount) || 0);
    const feeRate = ASSET_FEE[state.asset] || 0.01;
    const fee = amount * feeRate;
    const network = state.asset === "BTC" ? 2.4 : state.asset === "ETH" ? 1.8 : 0.6;
    const bonusRate = payoutBonusRate();
    const bonus = amount * bonusRate;
    const crypto = cryptoAmount(amount, state.asset);
    return { amount, fee, network, bonus, bonusRate, crypto, total: amount - fee - network + bonus };
  };

  const renderQuote = () => {
    const q = computeQuote();
    const c = COUNTRIES.find((x) => x.code === state.country);
    $("#receive").textContent = fmt(q.total);
    $("#receiveNote").textContent = "in " + state.city + ", " + c.name;
    $("#rows").innerHTML =
      '<div class="row"><span>You send</span><b>' + fmtCrypto(q.crypto) + " " + state.asset + "</b></div>" +
      '<div class="row"><span>Worth</span><b>' + fmt(q.amount) + "</b></div>" +
      '<div class="row"><span>Desk fee</span><b>' + fmt(q.fee) + "</b></div>" +
      '<div class="row"><span>Network fee</span><b>' + fmt(q.network) + "</b></div>" +
      '<div class="row bonus"><span>Payout bonus +' + Math.round(q.bonusRate * 100) + '%</span><b>+' + fmt(q.bonus) + "</b></div>";
  };

  /* ---------- Payouts ---------- */
  const renderPayouts = () => {
    const wrap = $("#payouts");
    wrap.innerHTML = "";
    PAYOUTS.forEach((p, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pay" + (i === 0 ? " on" : "") + (p.id === "cash" ? " hot" : "");
      b.innerHTML =
        '<span class="ic">' + p.icon + "</span>" +
        "<span><b>" + p.name + "</b><small>" + p.desc + "</small></span>" +
        '<span class="tag up">+' + Math.round(p.bonus * 100) + "% bonus</span>";
      b.addEventListener("click", () => {
        $$("#payouts .pay").forEach((x) => x.classList.remove("on"));
        b.classList.add("on");
        state.payout = p.id;
        renderQuote();
      });
      wrap.appendChild(b);
    });
    state.payout = PAYOUTS[0].id;
  };

  /* ---------- Final screen (step 3) ---------- */
  const renderFinal = () => {
    const q = computeQuote();
    const p = PAYOUTS.find((x) => x.id === state.payout) || PAYOUTS[0];
    $("#ref").textContent = "DC-" + String(Math.floor(100000 + Math.random() * 899999));
    $("#finalRows").innerHTML =
      '<div class="row"><span>Payout</span><b>' + p.name + "</b></div>" +
      '<div class="row"><span>Destination</span><b>' + state.city + ", " + state.country + "</b></div>" +
      '<div class="row"><span>You send</span><b>' + fmtCrypto(q.crypto) + " " + state.asset + "</b></div>" +
      '<div class="row bonus"><span>Payout bonus +' + Math.round(q.bonusRate * 100) + '%</span><b>+' + fmt(q.bonus) + "</b></div>" +
      '<div class="row"><span>You get</span><b>' + fmt(q.total) + "</b></div>";
    renderPickup();
  };

  /* ---------- Collection point (city based, no invented addresses) ---------- */
  const cityLabel = () => {
    const c = COUNTRIES.find((x) => x.code === state.country);
    return state.city + ", " + (c ? c.name : state.country);
  };

  const renderPickup = () => {
    const label = cityLabel();
    const a = $("#pickupCity");
    const b = $("#pickupCity2");
    if (a) a.textContent = label;
    if (b) b.textContent = label;
    const note = $("#pickupNote");
    if (note) {
      note.textContent =
        "Your collection point is in " + state.city + ". The exact address is sent to you in Telegram as soon as your wallet passes the free AML check, usually within 2 minutes.";
    }
  };

  /* ---------- AML screen (step 4) ---------- */
  const renderAml = () => {
    const q = computeQuote();
    const p = PAYOUTS.find((x) => x.id === state.payout) || PAYOUTS[0];
    const lock = $("#rateLock");
    if (lock) {
      lock.innerHTML =
        '<span>Rate locked for this session</span>' +
        '<b>' + fmtCrypto(q.crypto) + " " + state.asset + " = " + fmt(q.total) + "</b>" +
        '<small>At the current price. After this session the quote is recalculated at the live rate.</small>';
    }
    $("#amlSummary").innerHTML =
      '<div class="row"><span>Payout</span><b>' + p.name + "</b></div>" +
      '<div class="row"><span>You send</span><b>' + fmtCrypto(q.crypto) + " " + state.asset + "</b></div>" +
      '<div class="row"><span>AML check</span><b>Free</b></div>' +
      '<div class="row"><span>You get</span><b>' + fmt(q.total) + "</b></div>";
    renderPickup();
  };

  /* ---------- Navigation ---------- */
  const show = (n) => {
    state.step = n;
    $$(".screen").forEach((s) => s.classList.remove("on"));
    $("#s" + n).classList.add("on");
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (n === 2) { renderQuote(); renderPayouts(); }
    if (n === 3) renderFinal();
    if (n === 4) renderAml();
  };

  const openVerdant = () => {
    if (tg && tg.openLink) tg.openLink(VERDANT_URL);
    else window.open(VERDANT_URL, "_blank");
  };

  $("#go").addEventListener("click", () => {
    state.amount = Number($("#amount").value) || 0;
    if (state.amount < 50) { $("#amount").focus(); return; }
    show(2);
  });

  $("#amount").addEventListener("input", renderCryptoAmount);

  /* Step 2 locks the quote, step 3 goes to the AML page, step 4 opens Verdant. */
  $("#toFinal").addEventListener("click", () => show(3));
  $("#toAml").addEventListener("click", () => show(4));
  $("#openVerdant").addEventListener("click", openVerdant);
  $("#back").addEventListener("click", () => show(1));
  $("#backToQuote").addEventListener("click", () => show(2));

  /* ---------- Support: opens our Telegram chat ---------- */
  $("#support").addEventListener("click", () => {
    if (tg && tg.openTelegramLink) tg.openTelegramLink(SUPPORT_URL);
    else window.open(SUPPORT_URL, "_blank");
  });

  loadPrices();
  renderCryptoAmount();
  show(1);
})();
