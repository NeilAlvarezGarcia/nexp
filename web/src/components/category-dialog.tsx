"use client";

import { useState } from "react";
import {
  CATEGORY_COLORS,
  COLOR_KEYS,
  store,
  type Category,
  type CategoryColor,
} from "@/lib/data";
import { Modal } from "./dialog";
import { useT } from "./i18n";
import { ErrorNote, MoneyInput, useAction } from "./ui";

/** Mounted each time the pop-up opens, so it always starts from the category. */
function CategoryForm({
  category,
  categories,
  onSaved,
  onCancel,
}: {
  category: Category | null;
  categories: Category[];
  onSaved: () => void;
  onCancel: () => void;
}) {
  const others = categories.filter((other) => other.id !== category?.id);
  const ownerOf = (color: CategoryColor) => others.find((other) => other.color === color);
  // Once every color is in use, sharing one is the only way to add more.
  const allUsed = COLOR_KEYS.every(ownerOf);

  const [name, setName] = useState(category?.name ?? "");
  const [color, setColor] = useState<CategoryColor>(
    () => category?.color ?? COLOR_KEYS.find((key) => !ownerOf(key)) ?? COLOR_KEYS[0],
  );
  const [budget, setBudget] = useState<number | null>(category?.budget ?? null);
  const { run, error, busy } = useAction();
  const t = useT();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const saved = await run(async () => {
      const target = category ?? (await store.createCategory(name));
      if (category && name.trim() !== category.name) {
        await store.renameCategory(category.id, name);
      }
      if (color !== target.color) await store.setCategoryColor(target.id, color);
      if (budget !== target.budget) await store.setCategoryBudget(target.id, budget);
    });
    if (saved) onSaved();
  }

  return (
    <form className="form" onSubmit={submit}>
      <div className="field">
        <label htmlFor="category-name">{t.categories.name}</label>
        <input
          id="category-name"
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          placeholder={t.categories.namePlaceholder}
          autoFocus
          required
        />
      </div>
      <div className="field">
        <span className="label" id="category-color-label">
          {t.categories.color}
        </span>
        <span className="swatches" role="radiogroup" aria-labelledby="category-color-label">
          {COLOR_KEYS.map((key) => {
            const owner = allUsed ? undefined : ownerOf(key);
            return (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={color === key}
                aria-label={
                  owner ? t.categories.colorTaken(t.colors[key], owner.name) : t.colors[key]
                }
                title={owner ? t.categories.colorUsedBy(owner.name) : undefined}
                disabled={owner !== undefined}
                className="swatch"
                style={{ background: CATEGORY_COLORS[key] }}
                onClick={() => setColor(key)}
              />
            );
          })}
        </span>
        {!allUsed && others.length > 0 && (
          <span className="hint">{t.categories.fadedColors}</span>
        )}
      </div>
      <div className="field">
        <label htmlFor="category-budget">{t.categories.budgetPerMonth}</label>
        <MoneyInput
          id="category-budget"
          value={budget}
          onChange={setBudget}
          placeholder={t.categories.noBudget}
        />
        <span className="hint">{t.categories.budgetOptional}</span>
      </div>
      <ErrorNote message={error} />
      <div className="modal-foot">
        <button type="button" className="btn ghost" onClick={onCancel}>
          {t.cancel}
        </button>
        <button className="btn primary" disabled={busy}>
          {category ? t.save : t.categories.add}
        </button>
      </div>
    </form>
  );
}

/**
 * The pop-up where a category is created or edited: its name, color and
 * optional budget. `category` is null to create one.
 */
export function CategoryDialog({
  open,
  category,
  categories,
  onClose,
  onSaved,
}: {
  open: boolean;
  category: Category | null;
  /** All of them: a color another one has can't be picked. */
  categories: Category[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useT();
  return (
    <Modal
      open={open}
      title={category ? t.editItem(category.name) : t.categories.new}
      onClose={onClose}
    >
      <CategoryForm
        category={category}
        categories={categories}
        onSaved={onSaved}
        onCancel={onClose}
      />
    </Modal>
  );
}
