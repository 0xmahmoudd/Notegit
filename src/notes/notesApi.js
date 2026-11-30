import { assertSupabase } from '../lib/supabase.js';

const NOTE_COLUMNS = 'id, user_id, title, content, direction, updated_at';

export async function listNotes() {
  const client = assertSupabase();
  const { data, error } = await client
    .from('notes')
    .select(NOTE_COLUMNS)
    .order('updated_at', { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function createNote({ title = '', content = '', direction = 'auto' } = {}) {
  const client = assertSupabase();
  const { data, error } = await client
    .from('notes')
    .insert({ title, content, direction })
    .select(NOTE_COLUMNS)
    .single();

  if (error) throw error;
  return data;
}

export async function updateNote(id, patch) {
  const client = assertSupabase();
  const payload = {};
  if (patch.title !== undefined) payload.title = patch.title;
  if (patch.content !== undefined) payload.content = patch.content;
  if (patch.direction !== undefined) payload.direction = patch.direction;

  const { data, error } = await client
    .from('notes')
    .update(payload)
    .eq('id', id)
    .select(NOTE_COLUMNS)
    .single();

  if (error) throw error;
  return data;
}

export async function deleteNote(id) {
  const client = assertSupabase();
  const { error } = await client.from('notes').delete().eq('id', id);
  if (error) throw error;
}
