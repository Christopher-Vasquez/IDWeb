require('dotenv').config({ quiet: true });

async function main() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;

  if (!url || !key) {
    console.error('Faltan SUPABASE_URL o SUPABASE_SECRET_KEY en el archivo .env');
    process.exit(1);
  }

  const response = await fetch(`${url}/rest/v1/productos?select=id,nombre&limit=3`, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`
    }
  });

  const body = await response.text();

  if (!response.ok) {
    console.error(`Supabase REST respondió ${response.status}: ${body}`);
    process.exit(1);
  }

  console.log(`Supabase REST conectado. Respuesta HTTP ${response.status}`);
  console.log(body);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
