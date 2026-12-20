import { normalizeCategoryText, spendingCategories } from './card-categories.js';

const $ = id => document.getElementById(id);
const help = { health: 'categoryHelpHealth', entertainment: 'categoryHelpEntertainment', education: 'categoryHelpEducation' };

export function installCardCategoryPicker({ t, apply }) {
  const dialog = $('category-picker');
  const form = $('category-picker-form');
  const search = $('category-picker-search');
  const options = $('category-picker-options');
  const submit = $('category-picker-apply');
  const close = $('category-picker-close');
  let ids;
  let selected;
  let opener;
  let saving = false;

  function render() {
    const terms = normalizeCategoryText(search.value).split(' ').filter(Boolean);
    const matches = spendingCategories.map(category => ({
      category, title: t(category), detail: help[category] ? t(help[category]) : ''
    })).filter(({ category, title, detail }) => {
      const text = normalizeCategoryText(`${category} ${title} ${detail}`);
      return terms.every(term => text.includes(term));
    }).sort((a, b) => a.title.localeCompare(b.title));
    if (!matches.some(row => row.category === selected)) selected = '';
    options.replaceChildren(...matches.map(({ category, title, detail }) => {
      const label = document.createElement('label');
      const radio = document.createElement('input');
      const copy = document.createElement('span');
      radio.type = 'radio';
      radio.name = 'chosen-card-category';
      radio.value = category;
      radio.checked = category === selected;
      radio.disabled = saving;
      radio.addEventListener('change', () => {
        selected = radio.value;
        submit.disabled = saving;
      });
      copy.textContent = title;
      if (detail) {
        const note = document.createElement('small');
        note.textContent = detail;
        copy.append(note);
      }
      label.append(radio, copy);
      return label;
    }));
    $('category-picker-empty').hidden = Boolean(matches.length);
    submit.disabled = saving || !selected;
    search.disabled = saving;
    close.disabled = saving;
  }

  search.addEventListener('input', render);
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', event => { if (saving) event.preventDefault(); });
  dialog.addEventListener('close', () => {
    const target = $(opener);
    (target && !target.disabled ? target : $('card-transaction-search')).focus();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (saving || !selected) return;
    saving = true;
    $('category-picker-error').textContent = '';
    render();
    try {
      await apply(ids, selected);
      dialog.close();
    } catch {
      $('category-picker-error').textContent = t('storageError');
    } finally {
      saving = false;
      render();
    }
  });

  return (rows, trigger, current = '') => {
    ids = new Set(rows.map(row => row.id));
    if (!ids.size) return;
    opener = trigger;
    selected = current;
    $('category-picker-scope').textContent = t(ids.size === 1 ? 'categoryScopeOne' : 'categoryScopeMany').replaceAll('{count}', ids.size);
    $('category-picker-error').textContent = '';
    search.value = '';
    render();
    dialog.showModal();
    search.focus();
  };
}
