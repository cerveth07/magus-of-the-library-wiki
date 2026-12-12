import { getProgress, reaches } from './spoilers';
import { normalizeName } from '../lib/wiki-name.mjs';

function searchable(text: string) {
  return text.split(/\s+/).map(word => normalizeName(word) || word).join(' ');
}

type FilterScope = {
  element: HTMLElement;
  counters: HTMLElement[];
  jump?: HTMLElement;
  visible: number;
};

const root = document.querySelector<HTMLElement>('[data-catalog-filter]');

if (root) {
  const input = root.querySelector<HTMLInputElement>('[data-filter-input]');
  const viewButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-view-toggle]')];
  const roster = root.querySelector<HTMLElement>('[data-roster-view]');
  const empty = root.querySelector<HTMLElement>('[data-filter-empty]')!;
  const search = root.querySelector<HTMLAnchorElement>('[data-filter-search]')!;
  const groupLinks = new Map([...root.querySelectorAll<HTMLElement>('[data-group-link]')].map((link) => [link.dataset.groupLink, link]));
  const bandLinks = new Map([...root.querySelectorAll<HTMLElement>('[data-band-link]')].map((link) => [link.dataset.bandLink, link]));

  const scopes = new Map<HTMLElement, FilterScope>();
  const addScopes = (selector: string, counterSelector: string, findJump?: (element: HTMLElement) => HTMLElement | undefined) => {
    for (const element of root.querySelectorAll<HTMLElement>(selector)) {
      const jump = findJump?.(element);
      const counters = [element.querySelector<HTMLElement>(counterSelector), jump?.querySelector('small')]
        .filter((counter) => counter != null);
      scopes.set(element, { element, counters, jump, visible: 0 });
    }
  };
  addScopes('[data-filter-group]', '[data-filter-count]', (group) => groupLinks.get(group.id));
  addScopes('[data-filter-band]', '[data-filter-band-count]', (band) => bandLinks.get(band.dataset.filterBand));
  addScopes('[data-filter-branch]', ':scope > header [data-filter-branch-count]');

  const checkpoints = new Set<string>();
  function catalogRange(element: HTMLElement) {
    const { catalogFrom, catalogUntil } = element.dataset;
    if (catalogFrom) checkpoints.add(catalogFrom);
    if (catalogUntil) checkpoints.add(catalogUntil);
    return { catalogFrom, catalogUntil };
  }
  const rows = Array.from(root.querySelectorAll<HTMLElement>('[data-filter-item]'), (element) => {
    const parents: FilterScope[] = [];
    for (let parent = element.parentElement; parent && parent !== root; parent = parent.parentElement) {
      const scope = scopes.get(parent);
      if (scope) parents.push(scope);
    }
    const roles = Array.from(element.querySelectorAll<HTMLElement>('[data-catalog-role]'), (role) => ({
      element: role,
      text: searchable(role.textContent ?? ''),
      ...catalogRange(role),
    }));
    return { element, parents, text: searchable(element.dataset.text ?? ''), roles, ...catalogRange(element) };
  });

  function applyFilter() {
    const query = input?.value.trim() ?? '';
    const words = searchable(query).split(' ').filter(Boolean);
    const progress = getProgress();
    const reached = new Set([...checkpoints].filter((chapter) => reaches(progress, chapter)));
    const isCurrent = ({ catalogFrom, catalogUntil }: ReturnType<typeof catalogRange>) =>
      (!catalogFrom || reached.has(catalogFrom)) && (!catalogUntil || !reached.has(catalogUntil));
    let hasMatches = false;

    for (const scope of scopes.values()) scope.visible = 0;
    for (const row of rows) {
      const { element, parents, text, roles } = row;
      const currentRole = roles.find(isCurrent);
      for (const role of roles) role.element.toggleAttribute('hidden', role !== currentRole);
      const matches = isCurrent(row)
        && words.every((word) => text.includes(word) || currentRole?.text.includes(word));
      element.toggleAttribute('hidden', !matches);
      if (!matches) continue;
      hasMatches = true;
      for (const scope of parents) scope.visible++;
    }

    for (const { element, counters, jump, visible } of scopes.values()) {
      element.toggleAttribute('hidden', visible === 0);
      jump?.toggleAttribute('hidden', visible === 0);
      const value = String(visible);
      for (const counter of counters) if (counter.textContent !== value) counter.textContent = value;
    }

    empty.hidden = hasMatches;
    if (!hasMatches) search.href = '/search/?' + new URLSearchParams({ q: query });
  }

  root.querySelector('[data-filter-clear]')?.addEventListener('click', () => {
    if (!input) return;
    input.value = '';
    applyFilter();
    input.focus();
  });
  input?.addEventListener('input', applyFilter);
  document.addEventListener('magus:progress-applied', applyFilter);
  applyFilter();

  if (roster) {
    const storageKey = 'magus:roster-view';
    const selectView = (view: string) => {
      roster.dataset.rosterView = view;
      viewButtons.forEach((button) => {
        const active = button.dataset.viewToggle === view;
        button.classList.toggle('is-on', active);
        button.setAttribute('aria-pressed', String(active));
      });
    };
    try {
      if (localStorage.getItem(storageKey) === 'cards') selectView('cards');
    } catch {}
    for (const button of viewButtons) {
      button.addEventListener('click', () => {
        const view = button.dataset.viewToggle === 'cards' ? 'cards' : 'roster';
        selectView(view);
        try { localStorage.setItem(storageKey, view); } catch {}
      });
    }
  }
}
