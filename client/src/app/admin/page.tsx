"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowDownUp,
  ArrowRight,
  BadgePercent,
  Check,
  ChevronDown,
  CircleAlert,
  ImagePlus,
  LoaderCircle,
  LogOut,
  Package,
  Plus,
  Search,
  ShieldCheck,
  Tag,
  Tags,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import "./admin.css";
import { apiRequest, type Category } from "./api";
import { CategoriesPanel } from "./categories-panel";

type Product = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sku: string | null;
  imageUrl: string | null;
  priceInAgorot: number;
  salePriceInAgorot: number | null;
  clubPriceInAgorot: number | null;
  stockQuantity: number;
  isActive: boolean;
  category: string;
  createdAt: string;
  updatedAt: string;
};

type ProductDraft = {
  name: string;
  category: string;
  sku: string;
  description: string;
  price: string;
  salePrice: string;
  clubPrice: string;
  stock: string;
  imageUrl: string;
  isActive: boolean;
};

const emptyDraft: ProductDraft = {
  name: "",
  category: "",
  sku: "",
  description: "",
  price: "",
  salePrice: "",
  clubPrice: "",
  stock: "0",
  imageUrl: "",
  isActive: true,
};

function fromAgorot(value: number | null) {
  return value == null ? "" : (value / 100).toFixed(2);
}

function toAgorot(value: string) {
  return value.trim() === "" ? null : Math.round(Number(value) * 100);
}

function formatPrice(value: number) {
  return new Intl.NumberFormat("he-IL", {
    style: "currency",
    currency: "ILS",
    minimumFractionDigits: 2,
  }).format(value / 100);
}

export default function AdminPage() {
  const [mode, setMode] = useState<"checking" | "login" | "admin">("checking");
  const [username, setUsername] = useState("");
  const [loginName, setLoginName] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [activeView, setActiveView] = useState<"products" | "categories">(
    "products",
  );
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [draft, setDraft] = useState<ProductDraft>(emptyDraft);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState("");

  useEffect(() => {
    let active = true;

    async function checkSession() {
      try {
        const session = await apiRequest<{ username: string }>(
          "/admin/session",
        );
        if (!active) return;
        setUsername(session.username);
        setMode("admin");
        const [list, categoryList] = await Promise.all([
          apiRequest<Product[]>("/admin/products"),
          apiRequest<Category[]>("/admin/categories"),
        ]);
        if (active) {
          setProducts(list);
          setCategories(categoryList);
        }
      } catch {
        if (active) setMode("login");
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void checkSession();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!imagePreview.startsWith("blob:")) return;
    return () => URL.revokeObjectURL(imagePreview);
  }, [imagePreview]);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("he");
    return products.filter((product) => {
      const matchesSearch =
        !query ||
        `${product.name} ${product.category} ${product.sku ?? ""}`
          .toLocaleLowerCase("he")
          .includes(query);
      const matchesFilter =
        filter === "all" ||
        (filter === "active" && product.isActive) ||
        (filter === "hidden" && !product.isActive) ||
        (filter === "discount" &&
          (product.salePriceInAgorot !== null ||
            product.clubPriceInAgorot !== null));
      return matchesSearch && matchesFilter;
    });
  }, [filter, products, search]);

  const activeCount = products.filter((product) => product.isActive).length;
  const discountCount = products.filter(
    (product) =>
      product.salePriceInAgorot !== null || product.clubPriceInAgorot !== null,
  ).length;
  const lowStockCount = products.filter(
    (product) => product.isActive && product.stockQuantity < 5,
  ).length;

  async function loadProducts() {
    const list = await apiRequest<Product[]>("/admin/products");
    setProducts(list);
  }

  async function loadCategories() {
    const list = await apiRequest<Category[]>("/admin/categories");
    setCategories(list);
  }

  async function refreshCatalog() {
    await Promise.all([loadProducts(), loadCategories()]);
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setError("");
    try {
      const session = await apiRequest<{ username: string }>("/admin/login", {
        method: "POST",
        body: JSON.stringify({ username: loginName, password: loginPassword }),
      });
      setUsername(session.username);
      setMode("admin");
      setLoginPassword("");
      await refreshCatalog();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "לא ניתן להתחבר כרגע",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleLogout() {
    await apiRequest<void>("/admin/session", { method: "DELETE" }).catch(
      () => undefined,
    );
    setProducts([]);
    setCategories([]);
    setMode("login");
  }

  function startCreate() {
    if (categories.length === 0) {
      setActiveView("categories");
      return;
    }
    setEditingProduct(null);
    setDraft({ ...emptyDraft, category: categories[0].name });
    setImageFile(null);
    setImagePreview("");
    setError("");
    setEditorOpen(true);
  }

  function startEdit(product: Product) {
    setEditingProduct(product);
    setDraft({
      name: product.name,
      category: product.category,
      sku: product.sku ?? "",
      description: product.description ?? "",
      price: fromAgorot(product.priceInAgorot),
      salePrice: fromAgorot(product.salePriceInAgorot),
      clubPrice: fromAgorot(product.clubPriceInAgorot),
      stock: String(product.stockQuantity),
      imageUrl: product.imageUrl ?? "",
      isActive: product.isActive,
    });
    setImageFile(null);
    setImagePreview(product.imageUrl ?? "");
    setError("");
    setEditorOpen(true);
  }

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setError("");

    try {
      let imageUrl = draft.imageUrl;
      if (imageFile) {
        const upload = new FormData();
        upload.append("image", imageFile);
        const result = await apiRequest<{ imageUrl: string }>(
          "/admin/uploads",
          {
            method: "POST",
            body: upload,
          },
        );
        imageUrl = result.imageUrl;
      }

      const body = {
        name: draft.name,
        category: draft.category,
        sku: draft.sku,
        description: draft.description,
        imageUrl,
        priceInAgorot: toAgorot(draft.price),
        salePriceInAgorot: toAgorot(draft.salePrice),
        clubPriceInAgorot: toAgorot(draft.clubPrice),
        stockQuantity: Number(draft.stock),
        isActive: draft.isActive,
      };
      const path = editingProduct
        ? `/admin/products/${editingProduct.id}`
        : "/admin/products";
      await apiRequest<Product>(path, {
        method: editingProduct ? "PATCH" : "POST",
        body: JSON.stringify(body),
      });
      await loadProducts();
      setEditorOpen(false);
      setImageFile(null);
      setImagePreview(imageUrl);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "שמירת המוצר נכשלה");
    } finally {
      setIsSaving(false);
    }
  }

  async function removeProduct(product: Product) {
    const confirmed = window.confirm(`להסיר את "${product.name}" מהחנות?`);
    if (!confirmed) return;
    setError("");
    try {
      await apiRequest<Product>(`/admin/products/${product.id}`, {
        method: "DELETE",
      });
      setProducts((current) =>
        current.filter((item) => item.id !== product.id),
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "הסרת המוצר נכשלה");
    }
  }

  if (isLoading || mode === "checking") {
    return (
      <main className="admin-loading" dir="rtl">
        <LoaderCircle className="admin-spinner" size={27} />
        <span>מתחברים למערכת הניהול...</span>
      </main>
    );
  }

  if (mode === "login") {
    return (
      <main className="admin-login" dir="rtl">
        <Link className="login-back" href="/">
          <ArrowRight size={17} /> חזרה לחנות
        </Link>
        <section className="login-panel" aria-labelledby="login-title">
          <div className="login-mark">
            <Package size={23} />
          </div>
          <span className="admin-kicker">הסטוק שלי · ניהול</span>
          <h1 id="login-title">טוב שחזרת.</h1>
          <p>מתחברים כדי לנהל את המוצרים בחנות.</p>
          <form onSubmit={handleLogin} className="login-form">
            <label>
              שם משתמש
              <input
                autoComplete="username"
                value={loginName}
                onChange={(event) => setLoginName(event.target.value)}
                required
              />
            </label>
            <label>
              סיסמה
              <input
                type="password"
                autoComplete="current-password"
                value={loginPassword}
                onChange={(event) => setLoginPassword(event.target.value)}
                required
              />
            </label>
            {error && (
              <p className="form-error" role="alert">
                <CircleAlert size={16} />
                {error}
              </p>
            )}
            <button
              className="primary-button login-submit"
              disabled={isSaving}
              type="submit"
            >
              {isSaving ? (
                <LoaderCircle className="admin-spinner" size={18} />
              ) : (
                <ShieldCheck size={18} />
              )}
              כניסה לניהול
            </button>
          </form>
          <span className="login-footnote">
            הגישה לאזור הזה מיועדת לצוות החנות בלבד.
          </span>
        </section>
      </main>
    );
  }

  return (
    <main className="admin-shell" dir="rtl">
      <aside className="admin-sidebar">
        <Link className="admin-brand" href="/">
          <span className="admin-brand-icon">
            <Package size={20} />
          </span>
          <span>
            <strong>הסטוק שלי</strong>
            <small>מרכז ניהול</small>
          </span>
        </Link>
        <div className="sidebar-label">ניהול החנות</div>
        <nav className="sidebar-nav" aria-label="ניווט במנהל">
          <button
            className={
              activeView === "products"
                ? "admin-nav-item selected"
                : "admin-nav-item"
            }
            type="button"
            onClick={() => setActiveView("products")}
          >
            <Package size={18} />
            <span>מוצרים</span>
            <b>{products.length}</b>
          </button>
          <button
            className={
              activeView === "categories"
                ? "admin-nav-item selected"
                : "admin-nav-item"
            }
            type="button"
            onClick={() => setActiveView("categories")}
          >
            <Tags size={18} />
            <span>קטגוריות</span>
            <b>{categories.length}</b>
          </button>
        </nav>
        <Link
          className="sidebar-store-link"
          href="/"
          target="_blank"
          rel="noreferrer"
        >
          פתיחת החנות <ArrowRight size={15} />
        </Link>
        <div className="sidebar-bottom">
          <span className="admin-avatar">
            {username.slice(0, 1).toLocaleUpperCase("he")}
          </span>
          <span className="admin-identity">
            <strong>{username}</strong>
            <small>מנהל החנות</small>
          </span>
          <button
            type="button"
            className="icon-button logout-button"
            aria-label="התנתקות"
            title="התנתקות"
            onClick={handleLogout}
          >
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      <section className="admin-main">
        <header className="admin-topbar">
          <div>
            <span className="admin-breadcrumb">
              ניהול החנות <span>/</span>{" "}
              {activeView === "products" ? "מוצרים" : "קטגוריות"}
            </span>
            <h1>
              {activeView === "products" ? "המוצרים שלך" : "הקטגוריות שלך"}
            </h1>
          </div>
          {activeView === "products" && (
            <button
              className="primary-button add-product-top"
              type="button"
              onClick={startCreate}
            >
              <Plus size={18} /> מוצר חדש
            </button>
          )}
        </header>

        <div className="admin-content">
          {error && (
            <div className="admin-alert" role="alert">
              <CircleAlert size={17} />
              {error}
              <button
                type="button"
                aria-label="סגירת הודעה"
                onClick={() => setError("")}
              >
                <X size={16} />
              </button>
            </div>
          )}
          {activeView === "products" ? (
            <>
              <div className="stats-row">
                <div className="stat-item">
                  <span className="stat-icon stat-teal">
                    <Package size={18} />
                  </span>
                  <span className="stat-copy">
                    <small>סה״כ מוצרים</small>
                    <strong>{products.length}</strong>
                  </span>
                </div>
                <div className="stat-item">
                  <span className="stat-icon stat-green">
                    <Check size={18} />
                  </span>
                  <span className="stat-copy">
                    <small>מוצגים בחנות</small>
                    <strong>{activeCount}</strong>
                  </span>
                </div>
                <div className="stat-item">
                  <span className="stat-icon stat-pink">
                    <BadgePercent size={18} />
                  </span>
                  <span className="stat-copy">
                    <small>עם הנחה</small>
                    <strong>{discountCount}</strong>
                  </span>
                </div>
                <div className="stat-item">
                  <span className="stat-icon stat-yellow">
                    <CircleAlert size={18} />
                  </span>
                  <span className="stat-copy">
                    <small>מלאי נמוך</small>
                    <strong>{lowStockCount}</strong>
                  </span>
                </div>
              </div>

              <section
                className="product-workspace"
                aria-labelledby="product-list-title"
              >
                <div className="workspace-heading">
                  <div>
                    <h2 id="product-list-title">רשימת מוצרים</h2>
                    <span>{filteredProducts.length} מוצרים מוצגים</span>
                  </div>
                  <button
                    className="primary-button add-product-mobile"
                    type="button"
                    onClick={startCreate}
                  >
                    <Plus size={17} /> הוספת מוצר
                  </button>
                </div>
                <div className="table-toolbar">
                  <label className="admin-search">
                    <Search size={17} />
                    <span className="sr-only">חיפוש ברשימת מוצרים</span>
                    <input
                      placeholder="חיפוש לפי שם, קטגוריה או מק״ט"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                    />
                  </label>
                  <label className="filter-select">
                    <span className="sr-only">סינון מוצרים</span>
                    <select
                      value={filter}
                      onChange={(event) => setFilter(event.target.value)}
                    >
                      <option value="all">כל המוצרים</option>
                      <option value="active">מוצגים בחנות</option>
                      <option value="hidden">מוסתרים</option>
                      <option value="discount">עם הנחה</option>
                    </select>
                    <ChevronDown size={16} />
                  </label>
                </div>

                {filteredProducts.length ? (
                  <>
                    <div className="product-table-wrap">
                      <table className="product-table">
                        <thead>
                          <tr>
                            <th>מוצר</th>
                            <th>מחיר</th>
                            <th>מלאי</th>
                            <th>סטטוס</th>
                            <th>
                              <span className="sr-only">פעולות</span>
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredProducts.map((product) => (
                            <tr key={product.id}>
                              <td>
                                <div className="table-product">
                                  <ProductImage product={product} />
                                  <span>
                                    <strong>{product.name}</strong>
                                    <small>
                                      {product.category}
                                      {product.sku ? ` · ${product.sku}` : ""}
                                    </small>
                                  </span>
                                </div>
                              </td>
                              <td>
                                <div className="table-prices">
                                  <strong>
                                    {formatPrice(product.priceInAgorot)}
                                  </strong>
                                  {product.salePriceInAgorot !== null && (
                                    <span className="sale-price">
                                      מבצע{" "}
                                      {formatPrice(product.salePriceInAgorot)}
                                    </span>
                                  )}
                                  {product.clubPriceInAgorot !== null && (
                                    <span className="club-price">
                                      <Tag size={12} /> מועדון{" "}
                                      {formatPrice(product.clubPriceInAgorot)}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td>
                                <span
                                  className={
                                    product.stockQuantity < 5
                                      ? "stock-value low"
                                      : "stock-value"
                                  }
                                >
                                  {product.stockQuantity} יח׳
                                </span>
                              </td>
                              <td>
                                <span
                                  className={
                                    product.isActive
                                      ? "status-pill is-live"
                                      : "status-pill is-hidden"
                                  }
                                >
                                  <span />
                                  {product.isActive ? "מוצג" : "מוסתר"}
                                </span>
                              </td>
                              <td>
                                <div className="row-actions">
                                  <button
                                    className="icon-button"
                                    type="button"
                                    aria-label={`עריכת ${product.name}`}
                                    title="עריכה"
                                    onClick={() => startEdit(product)}
                                  >
                                    <ArrowDownUp size={16} />
                                  </button>
                                  <button
                                    className="icon-button danger-icon"
                                    type="button"
                                    aria-label={`הסרת ${product.name}`}
                                    title="הסרה"
                                    onClick={() => void removeProduct(product)}
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="mobile-product-list">
                      {filteredProducts.map((product) => (
                        <article
                          className="mobile-product-row"
                          key={product.id}
                        >
                          <ProductImage product={product} />
                          <div className="mobile-product-info">
                            <div className="mobile-product-title">
                              <strong>{product.name}</strong>
                              <span
                                className={
                                  product.isActive
                                    ? "status-pill is-live"
                                    : "status-pill is-hidden"
                                }
                              >
                                <span />
                                {product.isActive ? "מוצג" : "מוסתר"}
                              </span>
                            </div>
                            <small>
                              {product.category} · {product.stockQuantity} יח׳
                            </small>
                            <div className="mobile-prices">
                              <strong>
                                {formatPrice(product.priceInAgorot)}
                              </strong>
                              {product.salePriceInAgorot !== null && (
                                <span className="sale-price">
                                  מבצע {formatPrice(product.salePriceInAgorot)}
                                </span>
                              )}
                              {product.clubPriceInAgorot !== null && (
                                <span className="club-price">
                                  מועדון{" "}
                                  {formatPrice(product.clubPriceInAgorot)}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="mobile-row-actions">
                            <button
                              className="icon-button"
                              type="button"
                              aria-label={`עריכת ${product.name}`}
                              onClick={() => startEdit(product)}
                            >
                              <ArrowDownUp size={16} />
                            </button>
                            <button
                              className="icon-button danger-icon"
                              type="button"
                              aria-label={`הסרת ${product.name}`}
                              onClick={() => void removeProduct(product)}
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="empty-products">
                    <span>
                      <Package size={23} />
                    </span>
                    <strong>
                      {search || filter !== "all"
                        ? "לא נמצאו מוצרים"
                        : "עוד אין מוצרים ברשימה"}
                    </strong>
                    <p>
                      {search || filter !== "all"
                        ? "נסו לשנות את החיפוש או את הסינון."
                        : "הוסיפו את המוצר הראשון, והגדירו מחיר, מלאי והנחות."}
                    </p>
                    {!search && filter === "all" && (
                      <button
                        className="primary-button"
                        type="button"
                        onClick={startCreate}
                      >
                        <Plus size={17} /> הוספת מוצר ראשון
                      </button>
                    )}
                  </div>
                )}
              </section>
            </>
          ) : (
            <CategoriesPanel
              categories={categories}
              products={products}
              onUpdated={refreshCatalog}
            />
          )}
          <footer className="admin-footer">
            <span>
              <ShieldCheck size={15} /> אזור ניהול מאובטח
            </span>
            <Link href="/">חזרה לחנות</Link>
          </footer>
        </div>
      </section>

      {editorOpen && (
        <div
          className="editor-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setEditorOpen(false);
          }}
        >
          <section
            className="product-editor"
            role="dialog"
            aria-modal="true"
            aria-labelledby="editor-title"
            dir="rtl"
          >
            <header className="editor-header">
              <div>
                <span className="admin-kicker">קטלוג החנות</span>
                <h2 id="editor-title">
                  {editingProduct ? "עריכת מוצר" : "הוספת מוצר"}
                </h2>
              </div>
              <button
                className="icon-button"
                type="button"
                aria-label="סגירה"
                onClick={() => setEditorOpen(false)}
              >
                <X size={19} />
              </button>
            </header>
            <form className="product-form" onSubmit={saveProduct}>
              <div className="form-section-title">
                <span>01</span> פרטי המוצר
              </div>
              <label className="form-field">
                שם המוצר
                <input
                  autoFocus
                  maxLength={160}
                  value={draft.name}
                  onChange={(event) =>
                    setDraft({ ...draft, name: event.target.value })
                  }
                  placeholder="לדוגמה: קופסת אחסון שקופה"
                  required
                />
              </label>
              <div className="form-grid-two">
                <label className="form-field">
                  קטגוריה
                  <select
                    value={draft.category}
                    onChange={(event) =>
                      setDraft({ ...draft, category: event.target.value })
                    }
                    required
                  >
                    {categories.map((category) => (
                      <option key={category.id} value={category.name}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="form-field">
                  מק״ט <span className="optional-label">אופציונלי</span>
                  <input
                    maxLength={80}
                    value={draft.sku}
                    onChange={(event) =>
                      setDraft({ ...draft, sku: event.target.value })
                    }
                    placeholder="למשל 100245"
                  />
                </label>
              </div>
              <label className="form-field">
                תיאור <span className="optional-label">אופציונלי</span>
                <textarea
                  rows={3}
                  value={draft.description}
                  onChange={(event) =>
                    setDraft({ ...draft, description: event.target.value })
                  }
                  placeholder="פרטים שיעזרו ללקוחות לבחור"
                />
              </label>

              <div className="form-section-title">
                <span>02</span> תמונה ומלאי
              </div>
              <label className="image-upload" htmlFor="product-image-input">
                {imagePreview ? (
                  <img src={imagePreview} alt="תצוגה מקדימה של המוצר" />
                ) : (
                  <span className="upload-placeholder">
                    <ImagePlus size={23} />
                    <strong>העלאת תמונת מוצר</strong>
                    <small>JPG, PNG או WebP · עד 5MB</small>
                  </span>
                )}
                <span className="upload-action">
                  <Upload size={15} /> בחירת תמונה
                </span>
                <input
                  id="product-image-input"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => {
                    const file = event.target.files?.[0] ?? null;
                    setImageFile(file);
                    setImagePreview(
                      file ? URL.createObjectURL(file) : draft.imageUrl,
                    );
                  }}
                />
              </label>
              <div className="form-grid-two">
                <label className="form-field">
                  כמות במלאי
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={draft.stock}
                    onChange={(event) =>
                      setDraft({ ...draft, stock: event.target.value })
                    }
                    required
                  />
                </label>
                <label className="active-toggle">
                  <input
                    type="checkbox"
                    checked={draft.isActive}
                    onChange={(event) =>
                      setDraft({ ...draft, isActive: event.target.checked })
                    }
                  />
                  <span className="toggle-track" />
                  <span>
                    <strong>להציג בחנות</strong>
                    <small>המוצר יהיה זמין ללקוחות</small>
                  </span>
                </label>
              </div>

              <div className="form-section-title">
                <span>03</span> מחירים והטבות
              </div>
              <label className="form-field price-field">
                מחיר רגיל <span className="required-label">חובה</span>
                <span className="money-input">
                  <b>₪</b>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={draft.price}
                    onChange={(event) =>
                      setDraft({ ...draft, price: event.target.value })
                    }
                    placeholder="0.00"
                    required
                  />
                </span>
              </label>
              <div className="form-grid-two">
                <label className="form-field">
                  מחיר מבצע <span className="optional-label">אופציונלי</span>
                  <span className="money-input sale-money">
                    <b>₪</b>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={draft.salePrice}
                      onChange={(event) =>
                        setDraft({ ...draft, salePrice: event.target.value })
                      }
                      placeholder="ללא מבצע"
                    />
                  </span>
                </label>
                <label className="form-field">
                  מחיר מועדון <span className="optional-label">אופציונלי</span>
                  <span className="money-input club-money">
                    <b>₪</b>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={draft.clubPrice}
                      onChange={(event) =>
                        setDraft({ ...draft, clubPrice: event.target.value })
                      }
                      placeholder="ללא הטבה"
                    />
                  </span>
                </label>
              </div>
              {(draft.salePrice || draft.clubPrice) && (
                <div className="discount-hint">
                  <BadgePercent size={16} />
                  <span>המחירים המיוחדים יוצגו לצד המחיר הרגיל בחנות.</span>
                </div>
              )}

              {error && (
                <p className="form-error" role="alert">
                  <CircleAlert size={16} />
                  {error}
                </p>
              )}
              <footer className="editor-actions">
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => setEditorOpen(false)}
                >
                  ביטול
                </button>
                <button
                  className="primary-button"
                  type="submit"
                  disabled={isSaving}
                >
                  {isSaving ? (
                    <LoaderCircle className="admin-spinner" size={17} />
                  ) : (
                    <Check size={17} />
                  )}
                  {editingProduct ? "שמירת שינויים" : "שמירת מוצר"}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

function ProductImage({ product }: { product: Product }) {
  return product.imageUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="product-thumb" src={product.imageUrl} alt="" />
  ) : (
    <span className="product-thumb product-thumb-empty">
      <Package size={19} />
    </span>
  );
}
