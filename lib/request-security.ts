export function isTrustedMySpaceRequest(request: Request) {
  try {
    const expectedOrigin = new URL(
      process.env.BETTER_AUTH_URL ?? "",
    ).origin;

    return (
      request.headers.get("origin") === expectedOrigin &&
      request.headers.get("x-my-space-request") === "1"
    );
  } catch {
    return false;
  }
}
