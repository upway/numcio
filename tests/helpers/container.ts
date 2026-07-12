import { experimental_AstroContainer, type experimental_AstroContainer as AstroContainer } from "astro/container";

const TEST_ORIGIN = "http://test.local";
const ASTRO_COOKIES_SYMBOL = Symbol.for("astro.cookies");

interface AstroCookiesStore {
  consume(): Iterable<string>;
}

export type EndpointModule = Record<string, unknown>;

let containerPromise: Promise<AstroContainer> | undefined;

/** Create (or reuse) an Astro Container for endpoint integration tests. */
export async function createContainer(): Promise<AstroContainer> {
  containerPromise ??= experimental_AstroContainer.create();
  return containerPromise;
}

/** POST multipart form data to an API endpoint via the Container API. */
export async function postForm(
  endpoint: EndpointModule,
  formData: FormData,
  cookies?: string,
  path = "/api/auth/signin",
): Promise<Response> {
  const container = await createContainer();
  const headers = new Headers();

  if (cookies) {
    headers.set("Cookie", cookies);
  }

  return container.renderToResponse(endpoint as never, {
    routeType: "endpoint",
    request: new Request(`${TEST_ORIGIN}${path}`, {
      method: "POST",
      headers,
      body: formData,
    }),
  });
}

/** POST JSON to an API endpoint via the Container API. */
export async function postJson(
  endpoint: EndpointModule,
  body: unknown,
  cookies?: string,
  path = "/api/practice/complete",
): Promise<Response> {
  const container = await createContainer();
  const headers = new Headers({ "Content-Type": "application/json" });

  if (cookies) {
    headers.set("Cookie", cookies);
  }

  return container.renderToResponse(endpoint as never, {
    routeType: "endpoint",
    request: new Request(`${TEST_ORIGIN}${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    }),
  });
}

/** Decode the `error` query param from a redirect `Location` header. */
export function parseRedirectError(response: Response): string | null {
  const location = response.headers.get("Location");
  if (!location) {
    return null;
  }

  const url = new URL(location, TEST_ORIGIN);
  return url.searchParams.get("error");
}

/** Extract `name=value` pairs from `Set-Cookie` headers for reuse on follow-up requests. */
export function extractCookies(response: Response): string {
  const astroCookies = Reflect.get(response, ASTRO_COOKIES_SYMBOL) as AstroCookiesStore | undefined;
  const setCookies =
    astroCookies != null
      ? [...astroCookies.consume()]
      : typeof response.headers.getSetCookie === "function"
        ? response.headers.getSetCookie()
        : [response.headers.get("set-cookie")].filter((value): value is string => Boolean(value));

  return setCookies
    .map((cookie) => cookie.split(";")[0]?.trim())
    .filter((pair): pair is string => Boolean(pair))
    .join("; ");
}
