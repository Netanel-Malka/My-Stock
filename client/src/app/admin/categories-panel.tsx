"use client";

import { useMemo, useState, type FormEvent } from "react";
import { FolderOpen, Pencil, Plus, Tags, Trash2, X } from "lucide-react";
import type { Category } from "./api";
import { apiRequest } from "./api";

type CategoryProduct = { category: string };

export function CategoriesPanel({
  categories,
  products,
  onUpdated,
}: {
  categories: Category[];
  products: CategoryProduct[];
  onUpdated: () => Promise<void>;
}) {
  const [editing, setEditing] = useState<Category | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [categoryName, setCategoryName] = useState("");
  const [deleting, setDeleting] = useState<Category | null>(null);
  const [replacementId, setReplacementId] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  const productCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const product of products) {
      counts.set(product.category, (counts.get(product.category) ?? 0) + 1);
    }
    return counts;
  }, [products]);

  const replacementOptions = deleting
    ? categories.filter((category) => category.id !== deleting.id)
    : [];
  const linkedProducts = deleting ? (productCounts.get(deleting.name) ?? 0) : 0;

  function startCreate() {
    setEditing(null);
    setCategoryName("");
    setError("");
    setEditorOpen(true);
  }

  function startEdit(category: Category) {
    setEditing(category);
    setCategoryName(category.name);
    setError("");
    setEditorOpen(true);
  }

  async function saveCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setError("");
    try {
      await apiRequest<Category>(
        editing ? `/admin/categories/${editing.id}` : "/admin/categories",
        {
          method: editing ? "PATCH" : "POST",
          body: JSON.stringify({ name: categoryName }),
        },
      );
      setEditing(null);
      setEditorOpen(false);
      await onUpdated();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "שמירת הקטגוריה נכשלה",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function removeCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!deleting) return;
    setIsSaving(true);
    setError("");
    try {
      await apiRequest<Category>(`/admin/categories/${deleting.id}`, {
        method: "DELETE",
        body: JSON.stringify({
          replacementId: linkedProducts > 0 ? replacementId : undefined,
        }),
      });
      setDeleting(null);
      await onUpdated();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "מחיקת הקטגוריה נכשלה",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section
      className="category-management"
      aria-labelledby="category-management-title"
    >
      <header className="category-management-heading">
        <div>
          <span className="admin-kicker">סידור הקטלוג</span>
          <h2 id="category-management-title">הקטגוריות שלך</h2>
          <p>שינוי שם יעדכן גם את כל המוצרים שמשויכים לקטגוריה.</p>
        </div>
        <button className="primary-button" type="button" onClick={startCreate}>
          <Plus size={17} /> קטגוריה חדשה
        </button>
      </header>

      {error && !editing && !deleting && (
        <div className="admin-alert" role="alert">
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

      {categories.length ? (
        <div className="category-management-list">
          {categories.map((category, index) => {
            const count = productCounts.get(category.name) ?? 0;
            return (
              <article className="category-management-row" key={category.id}>
                <span
                  className={`category-row-icon category-row-tone-${(index % 6) + 1}`}
                >
                  <FolderOpen size={19} />
                </span>
                <span className="category-row-copy">
                  <strong>{category.name}</strong>
                  <small>
                    {count} {count === 1 ? "מוצר" : "מוצרים"}
                  </small>
                </span>
                <span className="category-row-count">{count}</span>
                <div className="row-actions">
                  <button
                    className="icon-button"
                    type="button"
                    title="שינוי שם"
                    aria-label={`שינוי שם לקטגוריה ${category.name}`}
                    onClick={() => startEdit(category)}
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    className="icon-button danger-icon"
                    type="button"
                    title="מחיקת קטגוריה"
                    aria-label={`מחיקת קטגוריה ${category.name}`}
                    onClick={() => {
                      setDeleting(category);
                      setReplacementId(
                        categories.find((item) => item.id !== category.id)
                          ?.id ?? "",
                      );
                      setError("");
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="empty-products category-empty">
          <span>
            <Tags size={23} />
          </span>
          <strong>עדיין אין קטגוריות</strong>
          <p>צרו קטגוריה כדי שאפשר יהיה לשייך אליה מוצרים.</p>
          <button
            className="primary-button"
            type="button"
            onClick={startCreate}
          >
            <Plus size={17} /> יצירת קטגוריה
          </button>
        </div>
      )}

      {editorOpen && (
        <CategoryDialog
          title={editing ? "עריכת קטגוריה" : "יצירת קטגוריה"}
          name={categoryName}
          error={error}
          isSaving={isSaving}
          onNameChange={setCategoryName}
          onClose={() => {
            setEditorOpen(false);
            setEditing(null);
            setError("");
          }}
          onSubmit={saveCategory}
        />
      )}

      {deleting && (
        <div
          className="editor-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDeleting(null);
          }}
        >
          <section
            className="category-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-category-title"
            dir="rtl"
          >
            <header className="editor-header">
              <div>
                <span className="admin-kicker">ניהול הקטלוג</span>
                <h2 id="delete-category-title">מחיקת קטגוריה</h2>
              </div>
              <button
                className="icon-button"
                type="button"
                aria-label="סגירה"
                onClick={() => setDeleting(null)}
              >
                <X size={19} />
              </button>
            </header>
            <form className="category-dialog-form" onSubmit={removeCategory}>
              <p>
                למחוק את <strong>{deleting.name}</strong>?
              </p>
              {linkedProducts > 0 ? (
                <label className="form-field">
                  יש {linkedProducts} מוצרים בקטגוריה. לאיזו קטגוריה להעביר
                  אותם?
                  <select
                    value={replacementId}
                    onChange={(event) => setReplacementId(event.target.value)}
                    required
                  >
                    {replacementOptions.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <p className="category-delete-note">
                  אין מוצרים משויכים לקטגוריה הזאת.
                </p>
              )}
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
              <footer className="editor-actions">
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => setDeleting(null)}
                >
                  ביטול
                </button>
                <button
                  className="danger-button"
                  type="submit"
                  disabled={isSaving || (linkedProducts > 0 && !replacementId)}
                >
                  <Trash2 size={16} /> מחיקת קטגוריה
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}

function CategoryDialog({
  title,
  name,
  error,
  isSaving,
  onNameChange,
  onClose,
  onSubmit,
}: {
  title: string;
  name: string;
  error: string;
  isSaving: boolean;
  onNameChange: (name: string) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <div
      className="editor-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="category-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="category-dialog-title"
        dir="rtl"
      >
        <header className="editor-header">
          <div>
            <span className="admin-kicker">ניהול הקטלוג</span>
            <h2 id="category-dialog-title">{title}</h2>
          </div>
          <button
            className="icon-button"
            type="button"
            aria-label="סגירה"
            onClick={onClose}
          >
            <X size={19} />
          </button>
        </header>
        <form className="category-dialog-form" onSubmit={onSubmit}>
          <label className="form-field">
            שם הקטגוריה
            <input
              autoFocus
              maxLength={80}
              value={name}
              onChange={(event) => onNameChange(event.target.value)}
              placeholder="לדוגמה: אביזרי מטבח"
              required
            />
          </label>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <footer className="editor-actions">
            <button
              className="secondary-button"
              type="button"
              onClick={onClose}
            >
              ביטול
            </button>
            <button
              className="primary-button"
              type="submit"
              disabled={isSaving}
            >
              <Plus size={16} /> שמירה
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
