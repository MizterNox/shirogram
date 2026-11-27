import {loadEnv} from 'vite';
const env=loadEnv('production',process.cwd(),'VITE_');
const url=env.VITE_SUPABASE_URL;const key=env.VITE_SUPABASE_ANON_KEY;
if(!url||!key)throw new Error('Configura VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY antes de compilar.');
const parsed=new URL(url);if(parsed.protocol!=='https:'||!parsed.hostname.endsWith('.supabase.co'))throw new Error('VITE_SUPABASE_URL debe ser la URL HTTPS del proyecto Supabase.');
if(!key.startsWith('sb_publishable_')){let role;try{role=JSON.parse(Buffer.from(key.split('.')[1]||'','base64url').toString()).role}catch{}if(role!=='anon')throw new Error('Usa una clave pública publishable/anon. No se permiten secretos de servidor en el frontend.');}
console.log('Variables públicas de Supabase verificadas.');
