import { assertSupabase } from '../lib/supabase.js';

const BASE_COLUMNS = 'id, user_id, title, content, direction, updated_at';
const FULL_COLUMNS = 'id, user_id, title, content, direction, category, updated_at';
const FALLBACK_CATEGORIES_KEY = 'notes_categories_fallback_v1';

let categoryColumnSupported = true;

export function isCategoryColumnSupported() {
  return categoryColumnSupported;
}

function isMissingCategoryColumnError(error) {
  const msg = `${error?.message || ''} ${error?.details || ''} ${error?.hint || ''}`;
  return error?.code === '42703' || error?.code === 'PGRST204' || /category/i.test(msg);
}

function readFallbackCategories() {
  try {
    const raw = localStorage.getItem(FALLBACK_CATEGORIES_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeFallbackCategory(noteId, category) {
  if (!noteId) return;
  try {
    const map = readFallbackCategories();
    if (category) {
      map[noteId] = category;
    } else {
      delete map[noteId];
    }
    localStorage.setItem(FALLBACK_CATEGORIES_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

function attachFallbackCategory(note, fallbackMap) {
  if (!note) return note;
  const map = fallbackMap || readFallbackCategories();
  return {
    ...note,
    category: note.category ?? map[note.id] ?? '',
  };
}

export async function listNotes() {
  const client = assertSupabase();
  const columns = categoryColumnSupported ? FULL_COLUMNS : BASE_COLUMNS;

  const { data, error } = await client
    .from('notes')
    .select(columns)
    .order('updated_at', { ascending: false });

  if (error && categoryColumnSupported && isMissingCategoryColumnError(error)) {
    categoryColumnSupported = false;
    const retry = await client
      .from('notes')
      .select(BASE_COLUMNS)
      .order('updated_at', { ascending: false });
    if (retry.error) throw retry.error;
    const fallbackMap = readFallbackCategories();
    return (retry.data ?? []).map((n) => attachFallbackCategory(n, fallbackMap));
  }

  if (error) throw error;
  if (!categoryColumnSupported) {
    const fallbackMap = readFallbackCategories();
    return (data ?? []).map((n) => attachFallbackCategory(n, fallbackMap));
  }
  return (data ?? []).map((n) => ({ ...n, category: n.category ?? '' }));
}

export async function createNote({
  title = '',
  content = '',
  direction = 'auto',
  category = '',
} = {}) {
  const client = assertSupabase();
  const cleanCategory = (category || '').trim();

  if (categoryColumnSupported) {
    const { data, error } = await client
      .from('notes')
      .insert({ title, content, direction, category: cleanCategory })
      .select(FULL_COLUMNS)
      .single();

    if (error && isMissingCategoryColumnError(error)) {
      categoryColumnSupported = false;
    } else {
      if (error) throw error;
      return { ...data, category: data.category ?? '' };
    }
  }

  const { data, error } = await client
    .from('notes')
    .insert({ title, content, direction })
    .select(BASE_COLUMNS)
    .single();

  if (error) throw error;
  writeFallbackCategory(data.id, cleanCategory);
  return { ...data, category: cleanCategory };
}

export async function updateNote(id, patch) {
  const client = assertSupabase();
  const payload = {};
  if (patch.title !== undefined) payload.title = patch.title;
  if (patch.content !== undefined) payload.content = patch.content;
  if (patch.direction !== undefined) payload.direction = patch.direction;

  const hasCategory = patch.category !== undefined;
  const cleanCategory = hasCategory ? (patch.category || '').trim() : undefined;
  if (hasCategory && categoryColumnSupported) {
    payload.category = cleanCategory;
  }

  if (Object.keys(payload).length === 0 && !categoryColumnSupported && hasCategory) {
    writeFallbackCategory(id, cleanCategory);
    return { id, category: cleanCategory };
  }

  const columns = categoryColumnSupported ? FULL_COLUMNS : BASE_COLUMNS;
  const { data, error } = await client
    .from('notes')
    .update(payload)
    .eq('id', id)
    .select(columns)
    .single();

  if (error && categoryColumnSupported && isMissingCategoryColumnError(error)) {
    categoryColumnSupported = false;
    delete payload.category;

    if (Object.keys(payload).length === 0) {
      writeFallbackCategory(id, cleanCategory);
      return { id, category: cleanCategory };
    }

    const retry = await client
      .from('notes')
      .update(payload)
      .eq('id', id)
      .select(BASE_COLUMNS)
      .single();

    if (retry.error) throw retry.error;
    if (hasCategory) writeFallbackCategory(id, cleanCategory);
    return attachFallbackCategory(retry.data);
  }

  if (error) throw error;
  if (!categoryColumnSupported && hasCategory) {
    writeFallbackCategory(id, cleanCategory);
  }
  return categoryColumnSupported
    ? { ...data, category: data.category ?? '' }
    : attachFallbackCategory(data);
}

export async function deleteNote(id) {
  const client = assertSupabase();
  const { error } = await client.from('notes').delete().eq('id', id);
  if (error) throw error;
  writeFallbackCategory(id, '');
}
