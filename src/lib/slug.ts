/**
 * Builds a clean token route path:
 * /token/<tokenname>/<address>
 * Example: /token/jupiter/JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN
 */
export function buildTokenPath(nameOrSymbol: string, contractAddress: string): string {
  const cleanAddr = encodeURIComponent(contractAddress.trim());
  const cleanName = (nameOrSymbol || "token")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 42) || "token";

  return `/token/${cleanName}/${cleanAddr}`;
}
