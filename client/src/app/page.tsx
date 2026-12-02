"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  ArrowLeft,
  ArrowUpLeft,
  Gamepad2,
  Gift,
  Heart,
  House,
  MessageCircle,
  Menu,
  Minus,
  PartyPopper,
  PenLine,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  SprayCan,
  Tag,
  Trash2,
  X,
} from "lucide-react";

const apiBase =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";
const whatsappNumber = "972546932212";
const cartStorageKey = "my-stock-cart-v1";
const favoritesStorageKey = "my-stock-favorites-v1";
const storageChangeEvent = "my-stock-storage-change";
const whatsappIntro = "הגעתי מהאתר אני רוצה לברר על";
const heroSlides = [
  {
    eyebrow: "כל מה שצריך, במקום אחד",
    title: "כל מה שצריך.",
    accent: "במחיר שכיף.",
    text: "מוצרים לבית ולמשפחה, במחירים שעושים טוב.",
  },
  {
    eyebrow: "דברים חדשים נכנסים לסטוק",
    title: "גילוי קטן.",
    accent: "מחיר גדול.",
    text: "הסתכלו במה שהגיע עכשיו, לפני שזה נגמר.",
  },
  {
    eyebrow: "מוכן לאירוע הבא",
    title: "בלונים, מתנות",
    accent: "ורעיונות מיוחדים.",
    text: "הכל לאירוח שמרגיש אישי ומוציא את החיוך.",
  },
];

const categoryIcons: Record<string, typeof House> = {
  "כלי בית": House,
  "בלונים ואקססוריז": PartyPopper,
  "פארם וניקיון": SprayCan,
  "יצירה וכתיבה": PenLine,
  "צעצועים ומשחקים": Gamepad2,
  מתנות: Gift,
};

type StoreProduct = {
  id: string;
  name: string;
  description: string | null;
  sku: string | null;
  category: string;
  imageUrl: string | null;
  priceInAgorot: number;
  salePriceInAgorot: number | null;
  clubPriceInAgorot: number | null;
  stockQuantity: number;
};

type CartLine = {
  productId: string;
  name: string;
  category: string;
  imageUrl: string | null;
  unitPriceInAgorot: number;
  quantity: number;
};

function subscribeToStoredValue(key: string, onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === key || event.key === null) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(storageChangeEvent, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(storageChangeEvent, onChange);
  };
}

function getStoredSnapshot(key: string) {
  return window.localStorage.getItem(key);
}

function saveStoredValue(key: string, value: unknown) {
  window.localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new Event(storageChangeEvent));
}

function isCartLine(value: unknown): value is CartLine {
  if (!value || typeof value !== "object") return false;
  const line = value as Record<string, unknown>;
  return (
    typeof line.productId === "string" &&
    typeof line.name === "string" &&
    typeof line.category === "string" &&
    (typeof line.imageUrl === "string" || line.imageUrl === null) &&
    typeof line.unitPriceInAgorot === "number" &&
    Number.isFinite(line.unitPriceInAgorot) &&
    typeof line.quantity === "number" &&
    Number.isInteger(line.quantity) &&
    line.quantity > 0
  );
}

function parseCart(snapshot: string | null): CartLine[] {
  if (!snapshot) return [];
  try {
    const stored: unknown = JSON.parse(snapshot);
    if (!Array.isArray(stored)) throw new Error("Stored cart must be an array");
    return stored.filter(isCartLine);
  } catch (error) {
    console.error("Could not read the saved cart.", error);
    return [];
  }
}

function parseFavorites(snapshot: string | null): string[] {
  if (!snapshot) return [];
  try {
    const stored: unknown = JSON.parse(snapshot);
    if (!Array.isArray(stored) || !stored.every((id) => typeof id === "string")) {
      throw new Error("Stored favorites must be an array of product IDs");
    }
    return stored;
  } catch (error) {
    console.error("Could not read saved favorites.", error);
    return [];
  }
}

function formatPrice(agorot: number) {
  return new Intl.NumberFormat("he-IL", {
    style: "currency",
    currency: "ILS",
    minimumFractionDigits: 2,
  }).format(agorot / 100);
}

export default function Home() {
  const [activeCategory, setActiveCategory] = useState("כל הקטגוריות");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("newest");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [showFavorites, setShowFavorites] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutLoading, setIsCheckoutLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [quickViewProduct, setQuickViewProduct] =
    useState<StoreProduct | null>(null);
  const [heroSlide, setHeroSlide] = useState(0);
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [catalogError, setCatalogError] = useState("");
  const cartSnapshot = useSyncExternalStore(
    (onChange) => subscribeToStoredValue(cartStorageKey, onChange),
    () => getStoredSnapshot(cartStorageKey),
    () => null,
  );
  const favoritesSnapshot = useSyncExternalStore(
    (onChange) => subscribeToStoredValue(favoritesStorageKey, onChange),
    () => getStoredSnapshot(favoritesStorageKey),
    () => null,
  );
  const cart = useMemo(() => parseCart(cartSnapshot), [cartSnapshot]);
  const favorites = useMemo(
    () => parseFavorites(favoritesSnapshot),
    [favoritesSnapshot],
  );
  const favoriteIds = useMemo(() => new Set(favorites), [favorites]);
  const cartCount = cart.reduce((total, line) => total + line.quantity, 0);
  const cartTotal = cart.reduce(
    (total, line) => total + line.unitPriceInAgorot * line.quantity,
    0,
  );
  const whatsappHref = (message: string) =>
    `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      const productParams = new URLSearchParams();
      if (search.trim()) productParams.set("search", search.trim());
      if (activeCategory !== "כל הקטגוריות") {
        productParams.set("category", activeCategory);
      }
      if (minPrice) productParams.set("minPrice", minPrice);
      if (maxPrice) productParams.set("maxPrice", maxPrice);
      if (onlyInStock) productParams.set("inStock", "true");
      productParams.set("sort", sort);

      Promise.all([
        fetch(`${apiBase}/products?${productParams}`, {
          signal: controller.signal,
          cache: "no-store",
        }),
        fetch(`${apiBase}/categories`, {
          signal: controller.signal,
          cache: "no-store",
        }),
      ])
      .then(async ([productResponse, categoryResponse]) => {
        if (!productResponse.ok || !categoryResponse.ok) {
          throw new Error("לא ניתן לטעון את הקטלוג כרגע");
        }
        const [productResult, categoryResult] = await Promise.all([
          productResponse.json() as Promise<{ data: StoreProduct[] }>,
          categoryResponse.json() as Promise<{ data: { name: string }[] }>,
        ]);
        setProducts(productResult.data);
        setCategories(categoryResult.data.map((category) => category.name));
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setCatalogError("לא ניתן לטעון את המוצרים כרגע. נסו לרענן את העמוד.");
      })
      .finally(() => setIsLoadingProducts(false));
    }, search ? 250 : 0);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [activeCategory, maxPrice, minPrice, onlyInStock, search, sort]);

  useEffect(() => {
    const status = new URLSearchParams(window.location.search).get("payment");
    if (status === "success") {
      showToast("הועברנו חזרה מהספק. אישור התשלום יתקבל בwebhook.");
    } else if (status === "cancelled") {
      showToast("התשלום בוטל. הסל נשמר באתר.");
    }
    if (status) {
      const url = new URL(window.location.href);
      url.searchParams.delete("payment");
      url.searchParams.delete("session");
      window.history.replaceState({}, "", url);
    }
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const interval = window.setInterval(
      () => setHeroSlide((current) => (current + 1) % heroSlides.length),
      7000,
    );
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    function closeModals(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setQuickViewProduct(null);
      setIsCartOpen(false);
    }
    window.addEventListener("keydown", closeModals);
    return () => window.removeEventListener("keydown", closeModals);
  }, []);

  const visibleProducts = useMemo(() => {
    return showFavorites
      ? products.filter((product) => favoriteIds.has(product.id))
      : products;
  }, [favoriteIds, products, showFavorites]);
  const saleProducts = useMemo(
    () =>
      products.filter(
        (product): product is StoreProduct & { salePriceInAgorot: number } =>
          product.salePriceInAgorot !== null &&
          product.salePriceInAgorot < product.priceInAgorot,
      ),
    [products],
  );

  const categoryItems = useMemo(
    () => [
      { name: "כל הקטגוריות", icon: Sparkles },
      ...categories.map((name) => ({
        name,
        icon: categoryIcons[name] ?? Tag,
      })),
    ],
    [categories],
  );

  function showToast(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2400);
  }

  function addToCart(product: StoreProduct) {
    const unitPriceInAgorot =
      product.salePriceInAgorot ?? product.priceInAgorot;
    const nextCart = [...cart];
    const existingLine = nextCart.find(
      (line) => line.productId === product.id,
    );
    if (existingLine) {
      existingLine.quantity += 1;
      existingLine.name = product.name;
      existingLine.category = product.category;
      existingLine.imageUrl = product.imageUrl;
      existingLine.unitPriceInAgorot = unitPriceInAgorot;
    } else {
      nextCart.push({
        productId: product.id,
        name: product.name,
        category: product.category,
        imageUrl: product.imageUrl,
        unitPriceInAgorot,
        quantity: 1,
      });
    }

    try {
      saveStoredValue(cartStorageKey, nextCart);
      showToast(`${product.name} נוסף לסל`);
    } catch (error) {
      console.error("Could not save the cart.", error);
      showToast("לא הצלחנו לשמור את הסל בדפדפן הזה.");
    }
  }

  function updateCartQuantity(productId: string, change: number) {
    const nextCart = cart
      .map((line) =>
        line.productId === productId
          ? { ...line, quantity: line.quantity + change }
          : line,
      )
      .filter((line) => line.quantity > 0);
    try {
      saveStoredValue(cartStorageKey, nextCart);
    } catch (error) {
      console.error("Could not update the saved cart.", error);
      showToast("לא הצלחנו לעדכן את הסל.");
    }
  }

  function removeFromCart(productId: string) {
    try {
      saveStoredValue(
        cartStorageKey,
        cart.filter((line) => line.productId !== productId),
      );
    } catch (error) {
      console.error("Could not remove the item from the cart.", error);
      showToast("לא הצלחנו לעדכן את הסל.");
    }
  }

  function toggleFavorite(product: StoreProduct) {
    const isFavorite = favoriteIds.has(product.id);
    const nextFavorites = isFavorite
      ? favorites.filter((id) => id !== product.id)
      : [...favorites, product.id];
    try {
      saveStoredValue(favoritesStorageKey, nextFavorites);
      showToast(
        isFavorite
          ? `${product.name} הוסר מהמועדפים`
          : `${product.name} נוסף למועדפים`,
      );
    } catch (error) {
      console.error("Could not save favorites.", error);
      showToast("לא הצלחנו לשמור את המועדפים בדפדפן הזה.");
    }
  }

  function productInquiryUrl(product: StoreProduct) {
    return whatsappHref(`${whatsappIntro} ${product.name}`);
  }

  async function startCheckout() {
    if (!cart.length || isCheckoutLoading) return;
    setIsCheckoutLoading(true);
    try {
      const response = await fetch(`${apiBase}/payments/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lines: cart.map((line) => ({
            productId: line.productId,
            quantity: line.quantity,
          })),
        }),
      });
      const result = await response.json() as {
        data?: { redirectUrl?: string };
        error?: string;
        code?: string;
      };
      if (!response.ok || !result.data?.redirectUrl) {
        throw new Error(
          result.code === "PAYMENTS_DISABLED"
            ? "תשלום אונליין יופעל לאחר בחירת ספק וקבלת מפתחות ההגדרה."
            : result.error ?? "לא הצלחנו לפתוח את תהליך התשלום.",
        );
      }
      window.location.assign(result.data.redirectUrl);
    } catch (error) {
      showToast(
        error instanceof Error
          ? error.message
          : "לא הצלחנו לפתוח את תהליך התשלום.",
      );
    } finally {
      setIsCheckoutLoading(false);
    }
  }

  const cartWhatsappMessage = [
    whatsappIntro,
    "הסל שבחרתי:",
    ...cart.map(
      (line) =>
        `• ${line.name} × ${line.quantity} — ${formatPrice(line.unitPriceInAgorot * line.quantity)}`,
    ),
    "",
    `סה"כ משוער: ${formatPrice(cartTotal)}`,
    "אשמח לוודא זמינות ואפשרויות משלוח.",
  ].join("\n");

  return (
    <main>
      <div className="announcement-bar">
        <span>משלוחים באשדוד והסביבה</span>
        <span className="announcement-divider" aria-hidden="true">
          ✦
        </span>
        <span>איסוף עצמי ללא עלות</span>
        <span className="announcement-divider" aria-hidden="true">
          ✦
        </span>
        <span>כאן בשבילך, גם בוואטסאפ</span>
      </div>

      <header className="site-header">
        <a className="brand" href="#top" aria-label="הסטוק שלי - לדף הבית">
          <span className="brand-mark">
            <ShoppingBag size={23} strokeWidth={2.2} />
          </span>
          <span className="brand-type">
            <strong>הסטוק שלי</strong>
            <small>הדברים הקטנים. המחירים הגדולים.</small>
          </span>
        </a>
        <label className="search-box">
          <Search size={19} aria-hidden="true" />
          <span className="sr-only">חיפוש מוצרים</span>
          <input
            type="search"
            placeholder="מה מחפשים היום?"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <kbd>חיפוש</kbd>
        </label>
        <div className="header-actions">
          <a
            className="contact-link"
            href={whatsappHref(whatsappIntro)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="יצירת קשר בוואטסאפ"
          >
            <span className="online-dot" />
            <span>אנחנו כאן</span>
          </a>
          <button
            className={
              showFavorites ? "favorites-button is-active" : "favorites-button"
            }
            type="button"
            aria-label={`מועדפים, ${favorites.length} פריטים`}
            aria-pressed={showFavorites}
            onClick={() => {
              setShowFavorites((current) => !current);
              document
                .getElementById("products")
                ?.scrollIntoView({ behavior: "smooth" });
            }}
          >
            <Heart size={19} fill={showFavorites ? "currentColor" : "none"} />
            <span>מועדפים</span>
            <b>{favorites.length}</b>
          </button>
          <button
            className="cart-button"
            type="button"
            aria-label={`סל קניות, ${cartCount} פריטים`}
            onClick={() => setIsCartOpen(true)}
          >
            <ShoppingBag size={20} />
            <span>הסל שלי</span>
            <b>{cartCount}</b>
          </button>
          <button
            className="mobile-menu"
            type="button"
            aria-label="פתיחת תפריט"
          >
            <Menu size={23} />
          </button>
        </div>
      </header>

      <nav className="category-nav" aria-label="קטגוריות מוצרים">
        <div className="category-nav-inner">
          {categoryItems.slice(1).map(({ name }) => (
            <button
              className={
                activeCategory === name
                  ? "nav-category is-active"
                  : "nav-category"
              }
              key={name}
              onClick={() => {
                setActiveCategory(name);
                document
                  .getElementById("products")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
              type="button"
            >
              {name}
            </button>
          ))}
          <a className="nav-sale" href="#products">
            כל המבצעים <ArrowLeft size={15} />
          </a>
        </div>
      </nav>

      <section className="hero" id="top" aria-labelledby="hero-title">
        <div className="hero-copy">
          <div className="hero-eyebrow">
            <span /> {heroSlides[heroSlide].eyebrow}
          </div>
          <h1 id="hero-title">
            {heroSlides[heroSlide].title}{" "}
            <em>{heroSlides[heroSlide].accent}</em>
          </h1>
          <p>{heroSlides[heroSlide].text}</p>
        </div>
        <div className="hero-highlight">
          <span>משלוחים באשדוד והסביבה</span>
          <span className="hero-highlight-divider" aria-hidden="true" />
          <span>איסוף עצמי ללא עלות</span>
        </div>
        <div className="hero-dots" aria-label="בחירת באנר">
          {heroSlides.map((slide, index) => (
            <button
              key={slide.title}
              type="button"
              className={heroSlide === index ? "active" : ""}
              aria-label={`הצגת באנר ${index + 1}`}
              aria-pressed={heroSlide === index}
              onClick={() => setHeroSlide(index)}
            />
          ))}
        </div>
      </section>

      {saleProducts.length > 0 && (
        <section className="deals-strip" aria-label="מבצעים בחנות">
          <div className="deals-heading">
            <Sparkles size={16} aria-hidden="true" />
            <span>תפסנו לכם מחיר</span>
          </div>
          <div className="deals-window">
            <div className="deals-track" aria-hidden="true">
              {[0, 1].map((copy) => (
                <div className="deals-group" key={copy}>
                  {saleProducts.map((product) => (
                    <span className="deal-item" key={`${copy}-${product.id}`}>
                      <span className="deal-sparkle">✦</span>
                      <strong>{product.name}</strong>
                      <span className="deal-price">
                        {formatPrice(product.salePriceInAgorot)}
                      </span>
                      <del>{formatPrice(product.priceInAgorot)}</del>
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
          <ul className="sr-only">
            {saleProducts.map((product) => (
              <li key={product.id}>
                {product.name}: עכשיו{" "}
                {formatPrice(product.salePriceInAgorot)} במקום{" "}
                {formatPrice(product.priceInAgorot)}
              </li>
            ))}
          </ul>
        </section>
      )}

      {products.length > 0 && (
        <section className="recommendations" aria-labelledby="recommendations-title">
          <div className="section-heading">
            <div>
              <span className="eyebrow">נבחרו במיוחד בשבילכם</span>
              <h2 id="recommendations-title">כדאי להתפנק</h2>
            </div>
          </div>
          <div className="recommendation-grid">
            {products.slice(0, 4).map((product) => (
              <button
                className="recommendation-card"
                key={product.id}
                type="button"
                onClick={() => setQuickViewProduct(product)}
              >
                <span
                  className={
                    product.imageUrl
                      ? "recommendation-image"
                      : "recommendation-image recommendation-placeholder"
                  }
                  style={
                    product.imageUrl
                      ? { backgroundImage: `url("${product.imageUrl}")` }
                      : undefined
                  }
                />
                <span className="recommendation-copy">
                  <small>{product.category}</small>
                  <strong>{product.name}</strong>
                  <b>
                    {formatPrice(
                      product.salePriceInAgorot ?? product.priceInAgorot,
                    )}
                  </b>
                </span>
                <ArrowUpLeft size={18} />
              </button>
            ))}
          </div>
        </section>
      )}

      <section
        className="products-section"
        id="products"
        aria-labelledby="products-title"
      >
        <div className="section-heading products-heading">
          <div>
            <span className="eyebrow">שווה לתפוס לפני שנגמר</span>
            <h2 id="products-title">
              {showFavorites ? "המוצרים שאהבתם" : "החמים של הסטוק"}
            </h2>
          </div>
          <div className="product-filters" aria-label="סינון לפי קטגוריה">
            {showFavorites && (
              <button
                className="filter-chip active"
                onClick={() => setShowFavorites(false)}
                type="button"
              >
                מועדפים
              </button>
            )}
            {[
              { label: "הכל", value: "כל הקטגוריות" },
              ...categories.map((name) => ({ label: name, value: name })),
            ].map(({ label, value }) => (
              <button
                className={
                  activeCategory === value
                    ? "filter-chip active"
                    : "filter-chip"
                }
                key={value}
                onClick={() => setActiveCategory(value)}
                type="button"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="catalog-controls" aria-label="כלי חיפוש ומיון">
          <label>
            <span>מיון</span>
            <select value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="newest">חדש ביותר</option>
              <option value="oldest">ישן ביותר</option>
              <option value="name-asc">שם: א׳ עד ת׳</option>
              <option value="name-desc">שם: ת׳ עד א׳</option>
              <option value="price-asc">מחיר: נמוך לגבוה</option>
              <option value="price-desc">מחיר: גבוה לנמוך</option>
            </select>
          </label>
          <label>
            <span>מחיר מינימלי</span>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="1"
              placeholder="₪"
              value={minPrice}
              onChange={(event) => setMinPrice(event.target.value)}
            />
          </label>
          <label>
            <span>מחיר מקסימלי</span>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="1"
              placeholder="₪"
              value={maxPrice}
              onChange={(event) => setMaxPrice(event.target.value)}
            />
          </label>
          <label className="stock-filter">
            <input
              type="checkbox"
              checked={onlyInStock}
              onChange={(event) => setOnlyInStock(event.target.checked)}
            />
            <span>מוצרים במלאי בלבד</span>
          </label>
          {(search || minPrice || maxPrice || onlyInStock || activeCategory !== "כל הקטגוריות") && (
            <button
              className="clear-filters"
              type="button"
              onClick={() => {
                setSearch("");
                setMinPrice("");
                setMaxPrice("");
                setOnlyInStock(false);
                setActiveCategory("כל הקטגוריות");
                setSort("newest");
              }}
            >
              ניקוי סינון
            </button>
          )}
        </div>
        {isLoadingProducts ? (
          <div className="empty-results">
            <PackageOpenIcon /> <p>טוענים את המוצרים...</p>
          </div>
        ) : catalogError ? (
          <div className="empty-results">
            <Search size={25} />
            <p>{catalogError}</p>
          </div>
        ) : visibleProducts.length ? (
          <div className="product-grid">
            {visibleProducts.map((product) => {
              const displayPrice =
                product.salePriceInAgorot ?? product.priceInAgorot;
              const badge =
                product.salePriceInAgorot !== null
                  ? "מחיר מבצע"
                  : product.clubPriceInAgorot !== null
                    ? "מחיר מועדון"
                    : "מחיר משתלם";
              const ProductIcon =
                categoryIcons[product.category] ?? ShoppingBag;

              return (
                <article className="product-card" key={product.id}>
                  <div
                    className={
                      product.imageUrl
                        ? "product-image"
                        : "product-image has-no-image"
                    }
                    role="img"
                    aria-label={product.name}
                    style={
                      product.imageUrl
                        ? { backgroundImage: `url("${product.imageUrl}")` }
                        : undefined
                    }
                  >
                    {!product.imageUrl && (
                      <span className="product-placeholder-icon">
                        <ProductIcon size={30} strokeWidth={1.7} />
                      </span>
                    )}
                    <span className="product-badge">{badge}</span>
                    <button
                      className="quick-view"
                      type="button"
                      aria-label={`פרטים על ${product.name}`}
                      onClick={() => setQuickViewProduct(product)}
                    >
                      <ArrowUpLeft size={17} />
                    </button>
                    <button
                      className={
                        favoriteIds.has(product.id)
                          ? "favorite-toggle is-active"
                          : "favorite-toggle"
                      }
                      type="button"
                      aria-label={
                        favoriteIds.has(product.id)
                          ? `הסרה מהמועדפים: ${product.name}`
                          : `הוספה למועדפים: ${product.name}`
                      }
                      aria-pressed={favoriteIds.has(product.id)}
                      onClick={() => toggleFavorite(product)}
                    >
                      <Heart
                        size={18}
                        fill={
                          favoriteIds.has(product.id)
                            ? "currentColor"
                            : "none"
                        }
                      />
                    </button>
                  </div>
                  <div className="product-info">
                    <span className="product-category">{product.category}</span>
                    <h3>{product.name}</h3>
                    <div className="product-bottom">
                      <div className="product-price">
                        <strong>{formatPrice(displayPrice)}</strong>
                        {product.salePriceInAgorot !== null && (
                          <span className="original-price">
                            במקום {formatPrice(product.priceInAgorot)}
                          </span>
                        )}
                        {product.clubPriceInAgorot !== null && (
                          <span>
                            מועדון {formatPrice(product.clubPriceInAgorot)}
                          </span>
                        )}
                      </div>
                      <button
                        className="add-button"
                        type="button"
                        onClick={() => addToCart(product)}
                        aria-label={`הוספת ${product.name} לסל`}
                      >
                        <ShoppingBag size={17} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="empty-results">
            <Search size={25} />
            <p>
              {showFavorites && !favorites.length
                ? "עוד לא שמרתם מוצרים במועדפים."
                : showFavorites
                  ? "אין מוצרים מועדפים שמתאימים לסינון הזה."
                  : products.length
                ? "לא מצאנו מוצרים בחיפוש הזה."
                : "המוצרים החדשים בדרך לחנות."}
            </p>
            {(products.length > 0 || showFavorites) && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setActiveCategory("כל הקטגוריות");
                  setShowFavorites(false);
                }}
              >
                ניקוי החיפוש
              </button>
            )}
          </div>
        )}
        <div className="catalog-note">
          המחירים והזמינות מתעדכנים בהתאם למלאי החנות.
        </div>
      </section>

      <section className="category-section" aria-labelledby="category-title">
        <div className="section-heading">
          <div>
            <span className="eyebrow">קצת מכל דבר, הרבה מכל טוב</span>
            <h2 id="category-title">מה בא לכם למצוא?</h2>
          </div>
          <a className="text-link" href="#products">
            לכל המוצרים <ArrowLeft size={16} />
          </a>
        </div>
        <div className="category-list">
          {categoryItems.slice(1).map(({ name, icon: Icon }, index) => (
            <button
              className={`category-tile category-tone-${index + 1}${activeCategory === name ? " selected" : ""}`}
              key={name}
              onClick={() => {
                setActiveCategory(
                  activeCategory === name ? "כל הקטגוריות" : name,
                );
                document
                  .getElementById("products")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
              type="button"
            >
              <span className="category-icon">
                <Icon size={23} strokeWidth={1.8} />
              </span>
              <span>{name}</span>
              <ArrowLeft className="category-arrow" size={15} />
            </button>
          ))}
        </div>
      </section>

      <section className="club-band" aria-labelledby="club-title">
        <div className="club-sparkle" aria-hidden="true">
          ✳
        </div>
        <div className="club-copy">
          <span>הסוד של הקונים הקבועים</span>
          <h2 id="club-title">חברי מועדון קונים חכם יותר.</h2>
          <p>מחירים מיוחדים, הפתעות קטנות ועדכונים על דברים ששווה לתפוס.</p>
        </div>
        <a href="mailto:hello@mystock.co.il" className="club-cta">
          ספרו לי עוד <ArrowLeft size={17} />
        </a>
        <div className="club-mark" aria-hidden="true">
          ₪
        </div>
      </section>

      <footer className="site-footer">
        <a className="footer-brand" href="#top">
          הסטוק שלי<span>כאן בשבילך.</span>
        </a>
        <p>קונים קרוב. חוסכים בגדול. נתראה באשדוד.</p>
        <div className="footer-links">
          <a
            href={whatsappHref(whatsappIntro)}
            target="_blank"
            rel="noopener noreferrer"
          >
            וואטסאפ
          </a>
          <a href="mailto:hello@mystock.co.il">דברו איתנו</a>
          <span>א׳–ה׳ | 09:00–19:00</span>
        </div>
        <small>© 2026 הסטוק שלי</small>
      </footer>

      {quickViewProduct && (
        <div className="quick-view-modal" role="dialog" aria-modal="true">
          <button
            className="quick-view-backdrop"
            type="button"
            aria-label="סגירת פרטי המוצר"
            onClick={() => setQuickViewProduct(null)}
          />
          <section className="quick-view-panel">
            <button
              className="quick-view-close"
              type="button"
              aria-label="סגירה"
              onClick={() => setQuickViewProduct(null)}
            >
              <X size={20} />
            </button>
            <div
              className={
                quickViewProduct.imageUrl
                  ? "quick-view-image"
                  : "quick-view-image quick-view-placeholder"
              }
              style={
                quickViewProduct.imageUrl
                  ? { backgroundImage: `url("${quickViewProduct.imageUrl}")` }
                  : undefined
              }
            >
              {!quickViewProduct.imageUrl && (
                <ShoppingBag size={56} strokeWidth={1.4} />
              )}
            </div>
            <div className="quick-view-copy">
              <span className="quick-view-category">
                {quickViewProduct.category}
              </span>
              <h2>{quickViewProduct.name}</h2>
              {quickViewProduct.description && (
                <p>{quickViewProduct.description}</p>
              )}
              <div className="quick-view-meta">
                {quickViewProduct.sku && <span>מק״ט: {quickViewProduct.sku}</span>}
                <span>
                  {quickViewProduct.stockQuantity > 0
                    ? `במלאי • ${quickViewProduct.stockQuantity} יחידות`
                    : "אזל מהמלאי"}
                </span>
              </div>
              <div className="quick-view-price">
                <strong>
                  {formatPrice(
                    quickViewProduct.salePriceInAgorot ??
                      quickViewProduct.priceInAgorot,
                  )}
                </strong>
                {quickViewProduct.salePriceInAgorot !== null && (
                  <del>{formatPrice(quickViewProduct.priceInAgorot)}</del>
                )}
              </div>
              <button
                className="quick-view-add"
                type="button"
                disabled={quickViewProduct.stockQuantity <= 0}
                onClick={() => {
                  addToCart(quickViewProduct);
                  setQuickViewProduct(null);
                }}
              >
                <ShoppingBag size={18} />
                הוספה לסל
              </button>
            </div>
          </section>
        </div>
      )}

      {isCartOpen && (
        <div className="cart-modal">
          <button
            className="cart-backdrop"
            type="button"
            aria-label="סגירת הסל"
            onClick={() => setIsCartOpen(false)}
          />
          <section
            className="cart-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-title"
          >
            <div className="cart-panel-header">
              <div>
                <span className="eyebrow">הבחירות שלכם</span>
                <h2 id="cart-title">סל הקניות</h2>
              </div>
              <button
                className="cart-close"
                type="button"
                aria-label="סגירת הסל"
                onClick={() => setIsCartOpen(false)}
              >
                <X size={21} />
              </button>
            </div>
            {cart.length ? (
              <>
                <div className="cart-items">
                  {cart.map((line) => {
                    const ProductIcon =
                      categoryIcons[line.category] ?? ShoppingBag;
                    return (
                      <article className="cart-line" key={line.productId}>
                        <div
                          className={
                            line.imageUrl
                              ? "cart-line-image"
                              : "cart-line-image is-placeholder"
                          }
                          role={line.imageUrl ? "img" : undefined}
                          aria-label={line.imageUrl ? line.name : undefined}
                          style={
                            line.imageUrl
                              ? {
                                  backgroundImage: `url("${line.imageUrl}")`,
                                }
                              : undefined
                          }
                        >
                          {!line.imageUrl && <ProductIcon size={22} />}
                        </div>
                        <div className="cart-line-details">
                          <span>{line.category}</span>
                          <h3>{line.name}</h3>
                          <strong>
                            {formatPrice(
                              line.unitPriceInAgorot * line.quantity,
                            )}
                          </strong>
                          <div className="quantity-control">
                            <button
                              type="button"
                              aria-label={`הפחתת כמות ${line.name}`}
                              onClick={() =>
                                updateCartQuantity(line.productId, -1)
                              }
                            >
                              <Minus size={14} />
                            </button>
                            <span>{line.quantity}</span>
                            <button
                              type="button"
                              aria-label={`הגדלת כמות ${line.name}`}
                              onClick={() =>
                                updateCartQuantity(line.productId, 1)
                              }
                            >
                              <Plus size={14} />
                            </button>
                          </div>
                        </div>
                        <button
                          className="remove-cart-line"
                          type="button"
                          aria-label={`הסרת ${line.name} מהסל`}
                          onClick={() => removeFromCart(line.productId)}
                        >
                          <Trash2 size={17} />
                        </button>
                      </article>
                    );
                  })}
                </div>
                <div className="cart-summary">
                  <div>
                    <span>סה״כ משוער</span>
                    <strong>{formatPrice(cartTotal)}</strong>
                  </div>
                  <p>התשלום מאומת מול מלאי החנות לפני הפניית הלקוח לספק.</p>
                  <button
                    className="cart-checkout"
                    type="button"
                    disabled={isCheckoutLoading}
                    onClick={startCheckout}
                  >
                    {isCheckoutLoading ? "פותחים תשלום..." : "לתשלום מאובטח"}
                  </button>
                  <a
                    className="cart-whatsapp"
                    href={whatsappHref(cartWhatsappMessage)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle size={18} aria-hidden="true" />
                    שליחת רשימת הסל בוואטסאפ
                  </a>
                </div>
              </>
            ) : (
              <div className="cart-empty">
                <ShoppingBag size={34} />
                <h3>הסל עדיין מחכה למוצרים</h3>
                <p>הוסיפו מוצרים, והם יישמרו כאן גם בפעם הבאה.</p>
                <button type="button" onClick={() => setIsCartOpen(false)}>
                  ממשיכים לקנות
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      {notice && (
        <div className="toast" role="status" aria-live="polite">
          {notice}
        </div>
      )}
    </main>
  );
}

function PackageOpenIcon() {
  return <ShoppingBag size={25} aria-hidden="true" />;
}
