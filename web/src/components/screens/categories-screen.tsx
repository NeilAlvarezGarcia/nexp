"use client";

import { useState } from "react";
import { CATEGORY_COLORS, store, type Category } from "@/lib/data";
import { formatMoney } from "@/lib/format";
import { useLoad } from "@/lib/use-load";
import { CategoryDialog } from "../category-dialog";
import { useConfirm } from "../dialog";
import { PencilIcon, PlusIcon, TrashIcon } from "../icons";
import { ErrorNote, Loading, Screen, useAction } from "../ui";

/** A one-field form used to add and to rename subcategories. */
function NameForm({
  label,
  initial = "",
  submitLabel,
  onSubmit,
  onCancel,
}: {
  label: string;
  initial?: string;
  submitLabel: string;
  /** Resolves to whether it was saved. The field clears after a save. */
  onSubmit: (name: string) => Promise<boolean>;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(initial);
  return (
    <form
      className="inline-form"
      onSubmit={async (event) => {
        event.preventDefault();
        if (await onSubmit(name)) setName("");
      }}
    >
      <input
        className="input sm"
        aria-label={label}
        placeholder={label}
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={60}
        autoFocus={onCancel !== undefined}
        required
      />
      <button className="btn sm">{submitLabel}</button>
      {onCancel && (
        <button type="button" className="btn ghost sm" onClick={onCancel}>
          Cancel
        </button>
      )}
    </form>
  );
}

/** A subcategory: its name, with rename and delete. */
function SubcategoryRow({
  name,
  onRename,
  onDelete,
}: {
  name: string;
  onRename: (name: string) => Promise<boolean>;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <NameForm
        label="Rename subcategory"
        initial={name}
        submitLabel="Save"
        onCancel={() => setEditing(false)}
        onSubmit={async (next) => {
          const saved = await onRename(next);
          if (saved) setEditing(false);
          return saved;
        }}
      />
    );
  }
  return (
    <>
      <span className="grow title" style={{ fontWeight: 500 }}>
        {name}
      </span>
      <button
        type="button"
        className="btn ghost sm icon-only"
        aria-label={`Rename ${name}`}
        onClick={() => setEditing(true)}
      >
        <PencilIcon size={20} />
      </button>
      <button
        type="button"
        className="btn ghost sm icon-only"
        aria-label={`Delete ${name}`}
        onClick={onDelete}
      >
        <TrashIcon size={20} />
      </button>
    </>
  );
}

export function CategoriesScreen() {
  const { data: categories, error, reload } = useLoad("categories", () => store.listCategories());
  // The category pop-up: closed, creating one, or editing this one.
  const [dialog, setDialog] = useState<{ category: Category | null } | null>(null);
  const action = useAction();
  const confirm = useConfirm();

  if (error) {
    return (
      <Screen title="Categories">
        <ErrorNote message={error} />
      </Screen>
    );
  }
  if (!categories) return <Loading />;

  /** Runs a change, then reloads the list. */
  async function change(run: () => Promise<unknown>): Promise<boolean> {
    const done = await action.run(run);
    if (done) reload();
    return done;
  }

  async function removeCategory(category: Category) {
    const count = category.subcategories.length;
    const confirmed = await confirm({
      title: `Delete ${category.name}?`,
      message: count
        ? `Its ${count} ${count === 1 ? "subcategory goes" : "subcategories go"} with it.`
        : undefined,
      confirmLabel: "Delete",
    });
    if (confirmed) await change(() => store.deleteCategory(category.id));
  }

  async function removeSubcategory(subcategory: { id: number; name: string }) {
    const confirmed = await confirm({
      title: `Delete ${subcategory.name}?`,
      confirmLabel: "Delete",
    });
    if (confirmed) await change(() => store.deleteSubcategory(subcategory.id));
  }

  return (
    <Screen
      title="Categories"
      subtitle="Expenses are filed under a subcategory, inside a category."
      action={
        <button type="button" className="btn primary" onClick={() => setDialog({ category: null })}>
          <PlusIcon size={18} />
          Add category
        </button>
      }
    >
      <ErrorNote message={action.error} />

      {categories.length === 0 && (
        <section className="card">
          <div className="empty" style={{ borderTop: 0 }}>
            <h2>No categories yet</h2>
            <p>Start with one like Home or Food.</p>
          </div>
        </section>
      )}

      {categories.map((category) => (
        <section key={category.id} className="card">
          <div className="card-head">
            <span className="dot" style={{ background: CATEGORY_COLORS[category.color] }} />
            <span className="grow" style={{ minWidth: 0 }}>
              <h2>{category.name}</h2>
              <p className="num">
                {category.budget === null
                  ? "No budget"
                  : `${formatMoney(category.budget)} budget per month`}
              </p>
            </span>
            <button
              type="button"
              className="btn ghost sm icon-only"
              aria-label={`Edit ${category.name}`}
              onClick={() => setDialog({ category })}
            >
              <PencilIcon size={20} />
            </button>
            <button
              type="button"
              className="btn ghost sm icon-only"
              aria-label={`Delete ${category.name}`}
              onClick={() => removeCategory(category)}
            >
              <TrashIcon size={20} />
            </button>
          </div>
          <ul>
            {category.subcategories.map((subcategory) => (
              <li key={subcategory.id} className="row" style={{ minHeight: 52 }}>
                <SubcategoryRow
                  name={subcategory.name}
                  onRename={(name) => change(() => store.renameSubcategory(subcategory.id, name))}
                  onDelete={() => removeSubcategory(subcategory)}
                />
              </li>
            ))}
          </ul>
          <div className="card-foot">
            <NameForm
              label={`New subcategory in ${category.name}`}
              submitLabel="Add"
              onSubmit={(name) => change(() => store.createSubcategory(category.id, name))}
            />
          </div>
        </section>
      ))}

      <CategoryDialog
        open={dialog !== null}
        category={dialog?.category ?? null}
        categories={categories}
        onClose={() => setDialog(null)}
        onSaved={() => {
          setDialog(null);
          reload();
        }}
      />
    </Screen>
  );
}
