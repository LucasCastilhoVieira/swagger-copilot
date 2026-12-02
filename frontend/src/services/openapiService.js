/** Loads the target API's OpenAPI spec and pins `servers` so Swagger UI calls the right URL. */
export async function loadOpenApiSpec(apiUrl) {
  const res = await fetch(`${apiUrl}/openapi.json`);
  if (!res.ok) throw new Error(`Failed to load OpenAPI (HTTP ${res.status})`);
  const spec = await res.json();
  return { ...spec, servers: [{ url: apiUrl }] };
}
