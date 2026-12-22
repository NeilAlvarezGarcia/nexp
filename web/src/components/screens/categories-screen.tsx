"use client";

import { useState } from "react";
import { CATEGORY_COLORS, store, type Category } from "@/lib/data";
import { useLoad } from "@/lib/use-load";
import { CategoryDialog } from "../category-dialog";
import { Modal, useConfirm } from "../dialog";
import { useT } from "../i18n";
import { PencilIcon, PlusIcon, TrashIcon } from "../icons";
import { ActionsMenu } from "../menu";
import { ErrorNote, Loading, Screen, useAction } from "../ui";

type Subcategory = Category["subcategories"][number];

/** Mounted each time the pop-up opens, so it always starts from the subcategory. */
function SubcategoryForm({
  category,
  subcategory,
  onSaved,
  onCancel,
}: {
  category: Category;
  subcategory: Subcategory | null;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(subcategory?.name ?? "");
  const { run, error, busy } = useAction();
  const t = useT();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const saved = await run(async () => {
      if (!subcategory) await store.createSubcategory(category.id, name);
      else if (name.trim() !== subcategory.name) {
        await store.renameSubcategory(subcategory.id, name);
      }
    });
    if (saved) onSaved();
  }

  return (
    <form className="form" onSubmit={submit}>
      <div className="field">
        <label htmlFor="subcategory-name">{t.categories.name}</label>
        <input
          id="subcategory-name"
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          autoFocus
          required
        />
      </div>
      <ErrorNote message={error} />
      <div className="modal-foot">
        <button type="button" className="btn ghost" onClick={onCancel}>
          {t.cancel}
        </button>
        <button className="btn primary" disabled={busy}>
          {subcategory ? t.save : t.add}
        </button>
      </div>
    </form>
  );
}

export function CategoriesScreen() {
  const { data: categories, error, reload } = useLoad("categories", () => store.listCategories());
  // The category pop-up: closed, creating one, or editing this one.
  const [dialog, setDialog] = useState<{ category: Category | null } | null>(null);
  // The subcategory pop-up: closed, adding one to the category, or renaming this one.
  const [subDialog, setSubDialog] = useState<{
    category: Category;
    subcategory: Subcategory | null;
  } | null>(null);
  const action = useAction();
  const confirm = useConfirm();
  const t = useT();

  if (error) {
    return (
      <Screen title={t.nav.categories}>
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
      title: t.deleteItemQuestion(category.name),
      message: count ? t.categories.subcategoriesGo(count) : undefined,
      confirmLabel: t.delete,
    });
    if (confirmed) await change(() => store.deleteCategory(category.id));
  }

  async function removeSubcategory(subcategory: Subcategory) {
    const confirmed = await confirm({
      title: t.deleteItemQuestion(subcategory.name),
      confirmLabel: t.delete,
    });
    if (confirmed) await change(() => store.deleteSubcategory(subcategory.id));
  }

  return (
    <Screen
      title={t.nav.categories}
      subtitle={t.categories.subtitle}
      action={
        <button type="button" className="btn primary" onClick={() => setDialog({ category: null })}>
          <PlusIcon size={18} />
          {t.categories.add}
        </button>
      }
    >
      <ErrorNote message={action.error} />

      {categories.length === 0 && (
        <section className="card">
          <div className="empty" style={{ borderTop: 0 }}>
            <h2>{t.categories.none}</h2>
            <p>{t.categories.noneHint}</p>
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
                  ? t.categories.noBudget
                  : t.categories.budgetOf(t.money(category.budget))}
              </p>
            </span>
            <ActionsMenu
              label={t.actionsFor(category.name)}
              actions={[
                {
                  label: t.categories.addSubcategory,
                  icon: <PlusIcon size={18} />,
                  onSelect: () => setSubDialog({ category, subcategory: null }),
                },
                {
                  label: t.edit,
                  icon: <PencilIcon size={18} />,
                  onSelect: () => setDialog({ category }),
                },
                {
                  label: t.delete,
                  icon: <TrashIcon size={18} />,
                  danger: true,
                  onSelect: () => removeCategory(category),
                },
              ]}
            />
          </div>
          <ul>
            {category.subcategories.map((subcategory) => (
              <li key={subcategory.id} className="row" style={{ minHeight: 52 }}>
                <span className="grow title" style={{ fontWeight: 500 }}>
                  {subcategory.name}
                </span>
                <ActionsMenu
                  label={t.actionsFor(subcategory.name)}
                  actions={[
                    {
                      label: t.rename,
                      icon: <PencilIcon size={18} />,
                      onSelect: () => setSubDialog({ category, subcategory }),
                    },
                    {
                      label: t.delete,
                      icon: <TrashIcon size={18} />,
                      danger: true,
                      onSelect: () => removeSubcategory(subcategory),
                    },
                  ]}
                />
              </li>
            ))}
          </ul>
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

      <Modal
        open={subDialog !== null}
        title={
          subDialog?.subcategory
            ? t.renameItem(subDialog.subcategory.name)
            : t.categories.newSubcategoryIn(subDialog?.category.name ?? "")
        }
        onClose={() => setSubDialog(null)}
      >
        {subDialog && (
          <SubcategoryForm
            category={subDialog.category}
            subcategory={subDialog.subcategory}
            onCancel={() => setSubDialog(null)}
            onSaved={() => {
              setSubDialog(null);
              reload();
            }}
          />
        )}
      </Modal>
    </Screen>
  );
}
