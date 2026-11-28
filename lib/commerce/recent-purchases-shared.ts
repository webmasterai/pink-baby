export type RecentPurchasePublic = {
  productSlug: string;
  productName: string;
  image: string;
};

export function pathsExcludedFromSalesNotification(pathname: string): boolean {
  const path = pathname.split("?")[0] || "/";
  if (path.startsWith("/admin")) return true;
  if (path === "/cart" || path.startsWith("/cart/")) return true;
  if (path === "/checkout" || path.startsWith("/checkout/")) return true;
  if (path === "/account" || path.startsWith("/account/")) return true;
  if (path === "/forgot-password" || path === "/reset-password") return true;
  if (path === "/login" || path === "/register") return true;
  return false;
}
