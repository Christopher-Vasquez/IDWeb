import { createClient } from "npm:@supabase/supabase-js@2";
import bcrypt from "npm:bcryptjs@3.0.3";

const supabaseUrl = Deno.env.get("SUPABASE_URL");
const supabaseSecretKey = Deno.env.get("APP_SUPABASE_SECRET_KEY");
const sessionSecret = Deno.env.get("APP_SESSION_SECRET");

if (!supabaseUrl || !supabaseSecretKey || !sessionSecret) {
  throw new Error("Missing required Supabase function secrets");
}

const db = createClient(supabaseUrl, supabaseSecretKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});
const hashRelleno = await bcrypt.hash("relleno-anti-timing", 10);
const columnasProducto =
  'id,nombre,descripcion,categoria,precio,artesanoId:artesano_id,creadoEn:creado_en';
const columnasUsuario = "id,email,rol,creadoEn:creado_en";
const categorias = [
  "alfareria",
  "ceramica",
  "ebanisteria",
  "hilados-tejidos",
  "muebleria-rustica"
];
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Content-Type": "application/json; charset=utf-8"
};
type Usuario = {
  id: number;
  email: string;
  rol: "cliente" | "artesano";
  creado_en: string;
};

type ProductoInput = {
  nombre?: unknown;
  descripcion?: unknown;
  categoria?: unknown;
  precio?: unknown;
};

type SessionClaims = {
  sub: number;
  exp: number;
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });

const fail = (message: string, status: number) =>
  json({ status: "fail", message }, status);

const base64UrlEncode = (value: Uint8Array) =>
  btoa(String.fromCharCode(...value))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");

const base64UrlDecode = (value: string) => {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "="));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
};

const sessionKey = crypto.subtle.importKey(
  "raw",
  new TextEncoder().encode(sessionSecret),
  { name: "HMAC", hash: "SHA-256" },
  false,
  ["sign", "verify"]
);

const createToken = async (usuario: Usuario) => {
  const header = base64UrlEncode(new TextEncoder().encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const payload = base64UrlEncode(
    new TextEncoder().encode(JSON.stringify({
      sub: usuario.id,
      exp: Math.floor(Date.now() / 1000) + 60 * 60 * 12
    }))
  );
  const message = `${header}.${payload}`;
  const signature = new Uint8Array(
    await crypto.subtle.sign("HMAC", await sessionKey, new TextEncoder().encode(message))
  );
  return `${message}.${base64UrlEncode(signature)}`;
};

const readToken = async (request: Request): Promise<SessionClaims | null> => {
  const authorization = request.headers.get("authorization") || "";
  const match = authorization.match(/^Bearer ([A-Za-z0-9._-]+)$/);
  if (!match) return null;

  const [header, payload, signature] = match[1].split(".");
  if (!header || !payload || !signature) return null;

  try {
    const parsedHeader = JSON.parse(new TextDecoder().decode(base64UrlDecode(header)));
    if (parsedHeader.alg !== "HS256") return null;

    const valid = await crypto.subtle.verify(
      "HMAC",
      await sessionKey,
      base64UrlDecode(signature),
      new TextEncoder().encode(`${header}.${payload}`)
    );
    if (!valid) return null;

    const claims = JSON.parse(new TextDecoder().decode(base64UrlDecode(payload))) as SessionClaims;
    if (
      !Number.isInteger(claims.sub) ||
      !Number.isInteger(claims.exp) ||
      claims.exp <= Math.floor(Date.now() / 1000)
    ) return null;

    return claims;
  } catch {
    return null;
  }
};

const getAuthenticatedUser = async (request: Request): Promise<Usuario | null> => {
  const claims = await readToken(request);
  if (!claims) return null;

  const { data, error } = await db
    .from("usuarios")
    .select("id,email,rol,creado_en")
    .eq("id", claims.sub)
    .maybeSingle();
  if (error) throw error;
  return data as Usuario | null;
};

const getJsonBody = async (request: Request): Promise<Record<string, unknown> | null> => {
  try {
    const value: unknown = await request.json();
    return value !== null && typeof value === "object" && !Array.isArray(value)
      ? value as Record<string, unknown>
      : null;
  } catch {
    return null;
  }
};

const publicUser = (usuario: Usuario) => ({
  id: usuario.id,
  email: usuario.email,
  rol: usuario.rol,
  creadoEn: usuario.creado_en
});

const validateProduct = (body: ProductoInput) => {
  const { nombre, descripcion, categoria, precio } = body;

  if (typeof nombre !== "string" || nombre.trim() === "") {
    return { error: "El nombre es obligatorio" };
  }
  if (nombre.trim().length > 80) {
    return { error: "El nombre no puede superar 80 caracteres" };
  }
  if (descripcion !== undefined && descripcion !== null && typeof descripcion !== "string") {
    return { error: "La descripción debe ser texto" };
  }
  if (typeof descripcion === "string" && descripcion.trim().length > 255) {
    return { error: "La descripción no puede superar 255 caracteres" };
  }
  if (typeof categoria !== "string" || !categorias.includes(categoria)) {
    return { error: `La categoría debe ser una de: ${categorias.join(", ")}` };
  }

  const precioNumero = Number(precio);
  if (
    precio === undefined ||
    precio === null ||
    precio === "" ||
    !Number.isFinite(precioNumero) ||
    precioNumero <= 0 ||
    precioNumero > 99999999.99
  ) {
    return { error: "El precio debe ser un número mayor que 0" };
  }

  return {
    data: {
      nombre: nombre.trim(),
      descripcion: typeof descripcion === "string" && descripcion.trim() ? descripcion.trim() : null,
      categoria,
      precio: precioNumero
    }
  };
};

const parseId = (value: string) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const login = async (request: Request) => {
  const body = await getJsonBody(request);
  const email = body?.email;
  const password = body?.password;

  if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
    return fail("Email y password son obligatorios", 400);
  }

  const { data: usuario, error } = await db
    .from("usuarios")
    .select("id,email,password_hash,rol,creado_en")
    .eq("email", email.trim().toLowerCase())
    .maybeSingle();
  if (error) throw error;

  const validPassword = await bcrypt.compare(password, usuario?.password_hash ?? await hashRelleno);
  if (!usuario || !validPassword) return fail("Credenciales inválidas", 401);

  const authenticatedUser = usuario as Usuario;
  return json({
    status: "success",
    message: "Inicio de sesión exitoso",
    data: {
      ...publicUser(authenticatedUser),
      accessToken: await createToken(authenticatedUser)
    }
  });
};

const register = async (request: Request) => {
  const body = await getJsonBody(request);
  const email = body?.email;
  const password = body?.password;
  const rol = body?.rol ?? "cliente";

  if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return fail("El email no es válido", 400);
  }
  if (typeof password !== "string" || password.length < 8 || password.length > 72) {
    return fail("La contraseña debe tener entre 8 y 72 caracteres", 400);
  }
  if (rol !== "cliente" && rol !== "artesano") {
    return fail("El rol debe ser uno de: cliente, artesano", 400);
  }

  const { data: usuario, error } = await db
    .from("usuarios")
    .insert({
      email: email.trim().toLowerCase(),
      password_hash: await bcrypt.hash(password, 10),
      rol
    })
    .select("id,email,rol,creado_en")
    .single();

  if (error?.code === "23505") {
    return fail("Ya existe un usuario con ese email", 409);
  }
  if (error) throw error;

  return json({
    status: "success",
    message: "Usuario registrado correctamente",
    data: publicUser(usuario as Usuario)
  }, 201);
};

const handleRequest = async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  const url = new URL(request.url);
  const apiIndex = url.pathname.indexOf("/api/");
  const route = apiIndex !== -1
    ? url.pathname.slice(apiIndex)
    : url.pathname;

  if (request.method === "POST" && route === "/api/auth/register") return register(request);
  if (request.method === "POST" && route === "/api/auth/login") return login(request);
  if (request.method === "POST" && route === "/api/auth/logout") {
    return json({ status: "success", message: "Sesión cerrada correctamente" });
  }

  if (request.method === "GET" && route === "/api/productos") {
    const categoria = url.searchParams.get("categoria");
    if (categoria !== null && !categorias.includes(categoria)) {
      return fail(`La categoría debe ser una de: ${categorias.join(", ")}`, 400);
    }

    let query = db.from("productos").select(columnasProducto).order("id");
    if (categoria !== null) query = query.eq("categoria", categoria);
    const { data, error } = await query;
    if (error) throw error;
    return json({ status: "success", results: data.length, data });
  }

  if (request.method === "GET" && route === "/api/productos/mios") {
    const usuario = await getAuthenticatedUser(request);
    if (!usuario) return fail("Acceso no autorizado: inicia sesión primero", 401);
    if (usuario.rol !== "artesano") return fail("Acción permitida solo para: artesano", 403);

    const { data, error } = await db
      .from("productos")
      .select(columnasProducto)
      .eq("artesano_id", usuario.id)
      .order("creado_en", { ascending: false });
    if (error) throw error;
    return json({ status: "success", data });
  }

  if (route.startsWith("/api/productos/")) {
    const id = parseId(route.slice("/api/productos/".length));
    if (id === null) return fail("El id debe ser un entero positivo", 400);

    if (request.method === "GET") {
      const { data, error } = await db
        .from("productos")
        .select(columnasProducto)
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      if (!data) return fail("Producto no encontrado", 404);
      return json({ status: "success", data });
    }

    if (request.method === "PUT" || request.method === "DELETE") {
      const usuario = await getAuthenticatedUser(request);
      if (!usuario) return fail("Acceso no autorizado: inicia sesión primero", 401);
      if (usuario.rol !== "artesano") return fail("Acción permitida solo para: artesano", 403);

      const { data: existing, error: existingError } = await db
        .from("productos")
        .select("id,artesano_id")
        .eq("id", id)
        .maybeSingle();
      if (existingError) throw existingError;
      if (!existing) return fail("Producto no encontrado", 404);
      if (existing.artesano_id !== usuario.id) {
        return fail("Solo puedes modificar tus propias artesanías", 403);
      }

      if (request.method === "DELETE") {
        const { error } = await db
          .from("productos")
          .delete()
          .eq("id", id)
          .eq("artesano_id", usuario.id);
        if (error) throw error;
        return json({ status: "success", message: "Artesanía eliminada correctamente" });
      }

      const body = await getJsonBody(request);
      if (!body) return fail("El cuerpo de la solicitud no es válido", 400);
      const validated = validateProduct(body);
      if ("error" in validated) return fail(validated.error, 400);

      const { data, error } = await db
        .from("productos")
        .update(validated.data)
        .eq("id", id)
        .eq("artesano_id", usuario.id)
        .select(columnasProducto)
        .single();
      if (error) throw error;
      return json({ status: "success", data });
    }
  }

  if (request.method === "POST" && route === "/api/productos") {
    const usuario = await getAuthenticatedUser(request);
    if (!usuario) return fail("Acceso no autorizado: inicia sesión primero", 401);
    if (usuario.rol !== "artesano") return fail("Acción permitida solo para: artesano", 403);

    const body = await getJsonBody(request);
    if (!body) return fail("El cuerpo de la solicitud no es válido", 400);
    const validated = validateProduct(body);
    if ("error" in validated) return fail(validated.error, 400);

    const { data, error } = await db
      .from("productos")
      .insert({ ...validated.data, artesano_id: usuario.id })
      .select(columnasProducto)
      .single();
    if (error) throw error;
    return json({ status: "success", data }, 201);
  }

  if (request.method === "GET" && route === "/api/perfil") {
    const usuario = await getAuthenticatedUser(request);
    if (!usuario) return fail("Acceso no autorizado: inicia sesión primero", 401);
    return json({ status: "success", data: publicUser(usuario) });
  }

  if (route.startsWith("/api/")) return fail(`La ruta ${route} no existe`, 404);
  return fail("No encontrado", 404);
};

Deno.serve(async (request: Request) => {
  try {
    return await handleRequest(request);
  } catch (error) {
    console.error("[artesanias-api]", error instanceof Error ? error.message : "Unknown error");
    return fail("Ocurrió un error interno. Inténtalo de nuevo.", 500);
  }
});
