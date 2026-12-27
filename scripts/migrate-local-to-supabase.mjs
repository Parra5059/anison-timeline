/**
 * One-time migration helper: copies all local accounts, passwords, Yen (¥),
 * lootboxes, unlocked arts, vinyl skins, and track mastery from server/.db-data.json
 * into your cloud Supabase Postgres database (after running supabase/schema.sql).
 *
 * Usage:
 *   $env:SUPABASE_URL="https://xxxx.supabase.co"
 *   $env:SUPABASE_SERVICE_KEY="eyJ..."
 *   node scripts/migrate-local-to-supabase.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_PATH = path.resolve(__dirname, '../server/.db-data.json');

const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY || '';

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('Defina SUPABASE_URL e SUPABASE_SERVICE_KEY antes de rodar a migração.');
  process.exit(1);
}

if (!fs.existsSync(DB_PATH)) {
  console.error('Arquivo local server/.db-data.json não encontrado.');
  process.exit(1);
}

const raw = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));

async function sbUpsert(table, onConflict, rows) {
  if (!rows.length) return;
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/${table}?on_conflict=${encodeURIComponent(onConflict)}`,
    {
      method: 'POST',
      headers: {
        apikey: SUPABASE_SERVICE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify(rows),
    }
  );
  if (!res.ok) {
    throw new Error(`Erro Supabase em ${table} (${res.status}): ${await res.text()}`);
  }
}

const accountRows = (raw.accounts || []).map((a) => ({
  id: a.id,
  username: a.username,
  username_lower: a.username_lower,
  password_hash: a.password_hash,
  favorite_color: a.favorite_color || '#E04F2E',
  matches_won: Number(a.matches_won || 0),
  matches_played: Number(a.matches_played || 0),
  lootboxes: Number(a.lootboxes || 0),
  yen: Number(a.yen || 0),
  unlocked_arts: Array.isArray(a.unlocked_arts) ? a.unlocked_arts : [],
  disabled_arts: Array.isArray(a.disabled_arts) ? a.disabled_arts : [],
  unlocked_vinyls: Array.isArray(a.unlocked_vinyls) ? a.unlocked_vinyls : [],
  equipped_vinyl_id: a.equipped_vinyl_id || null,
  created_at: a.created_at || new Date().toISOString(),
}));

await sbUpsert('accounts', 'id', accountRows);
console.log(`✓ ${accountRows.length} contas migradas!`);

const masteryRows = [];
for (const [accountId, cards] of Object.entries(raw.mastery || {})) {
  for (const [cardId, info] of Object.entries(cards || {})) {
    masteryRows.push({
      account_id: accountId,
      card_id: cardId,
      wins: Number(info.wins || 0),
      last_won_at: info.last_won_at || new Date().toISOString(),
    });
  }
}

await sbUpsert('track_mastery', 'account_id,card_id', masteryRows);
console.log(`✓ ${masteryRows.length} registros de maestria migrados!`);
console.log('Migração concluída com sucesso!');
