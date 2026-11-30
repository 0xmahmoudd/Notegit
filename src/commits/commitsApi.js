import { assertSupabase } from '../lib/supabase.js';

const COMMIT_COLUMNS = 'id, note_id, user_id, content, message, created_at';

export async function listCommits(noteId) {
  const client = assertSupabase();
  const { data, error } = await client
    .from('note_commits')
    .select(COMMIT_COLUMNS)
    .eq('note_id', noteId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function createCommit({ noteId, content, message }) {
  const client = assertSupabase();
  const trimmed = message?.trim() || null;
  const { data, error } = await client
    .from('note_commits')
    .insert({
      note_id: noteId,
      content,
      message: trimmed,
    })
    .select(COMMIT_COLUMNS)
    .single();

  if (error) throw error;
  return data;
}

export async function deleteCommit(commitId) {
  const client = assertSupabase();
  const { error } = await client.from('note_commits').delete().eq('id', commitId);
  if (error) throw error;
}
