import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Menu, Search, ShoppingBag, UserRound } from "lucide-react";
import { getCart } from "@/lib/cart/service";
import { getStoreIdentity } from "@/lib/settings/public";
import { getStorefrontConfig } from "@/lib/cms/storefront-settings";
import { WishlistLink } from "./wishlist";
import { HeaderShell } from "./header-shell";


const MORE = [
  { href: "/wishlist", label: "Wishlist" },
  { href: "/try-on", label: "AI try-on" },
  { href: "/stores", label: "Our store" },
  { href: "/orders/track", label: "Track an order" },
  { href: "/faq", label: "Help & FAQ" },
];

/**
 * Store header: departments on the left, the logo centred, search / bag /
 * wishlist / account icons and a solid "Outlets" button on the right.
 * On the home page it floats transparent over the hero banner (see HeaderShell).
 */
export async function SiteHeader() {
  const [cart, identity, { header }] = await Promise.all([getCart(), getStoreIdentity(), getStorefrontConfig()]);
  // Menu links and the solid button come from Admin → Frontend Editor → Header.
  const NAV = header.links;
  return (
    <HeaderShell>
      <div className="mx-auto grid h-16 max-w-7xl lg:h-20 grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-1">
          <details className="relative lg:hidden">
            <summary className="-ml-2 flex h-10 w-10 cursor-pointer list-none items-center justify-center [&::-webkit-details-marker]:hidden" aria-label="Open menu">
              <Menu aria-hidden className="h-5 w-5" strokeWidth={1.6} />
            </summary>
            <nav aria-label="Mobile" className="absolute left-0 top-12 w-64 rounded-[6px] border border-neutral-200 bg-white p-2 text-[14px] text-ink shadow-lg">
              {header.show_search ? (
              <form action="/search" role="search" className="mb-2 sm:hidden">
                <label htmlFor="mobile-search" className="sr-only">
                  Search products
                </label>
                <div className="flex items-center rounded-[4px] border border-neutral-300 px-3">
                  <Search aria-hidden className="h-4 w-4 text-neutral-500" />
                  <input id="mobile-search" name="q" type="search" placeholder="Search products" maxLength={80} className="w-full bg-transparent px-2 py-2 text-[14px] focus:outline-none" />
                </div>
              </form>
              ) : null}
              {NAV.map((n, i) => (
                <Link key={`${i}-${n.href}`} href={n.href} className="block rounded-[4px] px-3 py-2 hover:bg-mist">
                  {n.label}
                </Link>
              ))}
              <div className="my-2 border-t border-neutral-200" />
              {MORE.map((n) => (
                <Link key={n.href} href={n.href} className="block rounded-[4px] px-3 py-2 text-neutral-600 hover:bg-mist hover:text-ink">
                  {n.label}
                </Link>
              ))}
            </nav>
          </details>
          <nav aria-label="Primary" className="hidden items-center gap-6 text-[13px] font-semibold lg:flex">
            {NAV.map((n, i) => (
              <Link key={`${i}-${n.href}`} href={n.href} className="whitespace-nowrap decoration-bronze decoration-2 underline-offset-[8px] hover:underline">
                {n.label}
              </Link>
            ))}
          </nav>
        </div>

        <Link href="/" className="flex items-center justify-self-center" data-testid="brand-name">
          <Logo variant="horizontal" height={48} fluid priority className="h-9 w-auto group-data-[overlay]/header:hidden sm:h-12" />
          <Logo variant="horizontal" tone="light" height={48} fluid className="hidden h-9 w-auto group-data-[overlay]/header:block sm:h-12" />
          <span className="sr-only">{identity.name}</span>
        </Link>

        <div className="flex items-center justify-end gap-0.5 sm:gap-1 lg:gap-2">
          {header.show_search ? (
            <Link href="/search" className="flex h-10 w-10 items-center justify-center" aria-label="Search">
              <Search aria-hidden className="h-5 w-5" strokeWidth={1.6} />
            </Link>
          ) : null}
          <Link href="/cart" className="relative flex h-10 w-10 items-center justify-center" aria-label={`Cart, ${cart.item_count} items`}>
            <ShoppingBag aria-hidden className="h-5 w-5" strokeWidth={1.6} />
            {cart.item_count > 0 ? (
              <span data-testid="cart-count" className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-bronze px-1 text-[10px] font-semibold text-white">
                {cart.item_count}
              </span>
            ) : null}
          </Link>
          <WishlistLink className="hidden sm:flex" />
          <Link href="/account" className="flex h-10 w-10 items-center justify-center" aria-label="My account">
            <UserRound aria-hidden className="h-5 w-5" strokeWidth={1.6} />
          </Link>
          {header.outlets.show ? (
            <Link href={header.outlets.href} className="ml-2 hidden h-11 items-center rounded-[2px] bg-bronze-hot px-5 text-[13px] font-semibold uppercase tracking-[0.04em] text-white transition hover:bg-bronze-strong lg:flex" data-testid="header-outlets">
              {header.outlets.label}
            </Link>
          ) : null}
        </div>
      </div>
    </HeaderShell>
  );
}
