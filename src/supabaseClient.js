import { createClient } from '@supabase/supabase-js';

// ⚠️ IMPORTANTE: Reemplaza estos dos valores con los de TU proyecto Supabase
// Los encuentras en: Supabase > Tu proyecto > Settings (engranaje) > API
//
// 1. "Project URL"  → pégalo en SUPABASE_URL
// 2. "anon public"  → pégalo en SUPABASE_ANON_KEY
//
// Nota: la clave "anon" está diseñada para ser pública. La seguridad
// real está en las políticas RLS de la base de datos (solo usuarios
// autenticados pueden leer/escribir).

import { SUPABASE_URL, SUPABASE_ANON_KEY } from './supabaseConfig.js';
export { SUPABASE_URL, SUPABASE_ANON_KEY };

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
